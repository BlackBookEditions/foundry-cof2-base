import { MODULE_ID } from "../config/creation.mjs"

/**
 * Demandes de création de personnage. Un joueur sans le droit de créer des acteurs envoie sa saisie
 * au MJ : elle est gardée dans un flag de son propre utilisateur, qu'il a toujours le droit d'écrire,
 * et survit donc à un rechargement comme à l'absence du MJ. Elle n'est effacée qu'une fois le
 * personnage créé.
 *
 * Tant que rien n'est envoyé, le brouillon est gardé dans le navigateur, et la saisie d'un joueur est
 * recopiée dans un second flag de son utilisateur : le MJ la suit en direct, pour chaque joueur.
 */

const FLAG = "creationRequest"
const PROGRESS_FLAG = "creationProgress"

/** Délai, en millisecondes, avant de partager une modification : une frappe continue ne fait qu'un envoi. */
const SHARE_DELAY = 800

export const REQUEST_STATUS = { pending: "pending", returned: "returned" }

/** Lit du JSON sans jamais lever d'erreur. */
function parse(json) {
  try {
    return JSON.parse(json)
  } catch {
    return null
  }
}

/**
 * La demande d'un utilisateur.
 * @param {User} user
 * @returns {{status: string, sentAt: number, message: string, name: string, draft: Object}|null}
 */
export function getRequest(user) {
  const request = user?.getFlag(MODULE_ID, FLAG)
  if (!request || !(request.status in REQUEST_STATUS)) return null
  const draft = parse(request.draft)
  return draft ? { ...request, draft, name: String(draft.name ?? "") } : null
}

/** Le brouillon est enregistré en JSON : un flag objet serait fusionné avec l'envoi précédent. */
export function sendRequest(draft) {
  return game.user.setFlag(MODULE_ID, FLAG, { status: REQUEST_STATUS.pending, sentAt: Date.now(), message: "", draft: JSON.stringify(draft) })
}

/** Renvoie la demande au joueur, avec un mot du MJ. */
export function returnRequest(user, message) {
  return user.setFlag(MODULE_ID, FLAG, { status: REQUEST_STATUS.returned, message })
}

/** Efface une demande validée ou retirée. */
export async function clearRequest(user) {
  if (user.getFlag(MODULE_ID, FLAG)) await user.unsetFlag(MODULE_ID, FLAG)
}

/* -------------------------------------------- */
/*  Saisie en cours, suivie par le MJ           */
/* -------------------------------------------- */

/**
 * La saisie en cours d'un joueur.
 * @param {User} user
 * @returns {{draft: Object, step: number, maxStep: number, savedAt: number, name: string}|null}
 */
export function getProgress(user) {
  const progress = user?.getFlag(MODULE_ID, PROGRESS_FLAG)
  const draft = progress && parse(progress.draft)
  return draft ? { ...progress, draft, name: String(draft.name ?? "") } : null
}

let shareTimer = null
let waiting = null

/**
 * Partage la saisie du joueur avec le MJ, après un court délai. Un MJ n'a personne à prévenir.
 * @param {{draft: Object, step: number, maxStep: number}} saved
 */
export function shareProgress({ draft, step, maxStep }) {
  if (game.user.isGM) return
  const json = JSON.stringify(draft)
  const current = game.user.getFlag(MODULE_ID, PROGRESS_FLAG)
  clearTimeout(shareTimer)
  waiting = current?.draft === json && current.step === step ? null : { draft: json, step, maxStep, savedAt: Date.now() }
  if (waiting) shareTimer = setTimeout(flushProgress, SHARE_DELAY)
}

/** Envoie sans attendre la dernière modification. Un échec n'interrompt pas la saisie, gardée dans le navigateur. */
export async function flushProgress() {
  clearTimeout(shareTimer)
  const progress = waiting
  waiting = null
  if (!progress) return
  try {
    await game.user.setFlag(MODULE_ID, PROGRESS_FLAG, progress)
  } catch (error) {
    console.warn("COF Livre des règles | Saisie en cours non partagée avec le MJ", error)
  }
}

/** La saisie est envoyée, terminée ou effacée : le MJ n'a plus rien à suivre. */
export async function clearProgress() {
  clearTimeout(shareTimer)
  waiting = null
  if (game.user.getFlag(MODULE_ID, PROGRESS_FLAG)) await game.user.unsetFlag(MODULE_ID, PROGRESS_FLAG)
}

/**
 * Ce que le MJ peut ouvrir : les demandes en attente d'abord, puis les saisies en cours.
 * @returns {{userId: string, userName: string, name: string, pending: boolean}[]}
 */
export function visibleCreations() {
  const pending = pendingRequests().map(({ user, request }) => ({ userId: user.id, userName: user.name, name: request.name, pending: true }))
  const ids = new Set(pending.map(({ userId }) => userId))
  const progress = game.users
    .filter((user) => !user.isSelf && !ids.has(user.id) && getProgress(user))
    .map((user) => ({ userId: user.id, userName: user.name, name: getProgress(user).name.trim() || game.i18n.localize("COFBASE.creation.request.unnamed"), pending: false }))
  return [...pending, ...progress]
}

/** Les demandes en attente, de la plus ancienne à la plus récente. */
export function pendingRequests() {
  return game.users
    .filter((user) => !user.isSelf)
    .map((user) => ({ user, request: getRequest(user) }))
    .filter(({ request }) => request?.status === REQUEST_STATUS.pending)
    .sort((a, b) => a.request.sentAt - b.request.sentAt)
}

/* -------------------------------------------- */
/*  Brouillon du navigateur                     */
/* -------------------------------------------- */

const localKey = () => `${MODULE_ID}.creationDraft.${game.world.id}.${game.user.id}`

/** @returns {{draft: Object, step: number, maxStep: number}|null} */
export function getLocalDraft() {
  try {
    const saved = parse(localStorage.getItem(localKey()))
    return saved?.draft ? saved : null
  } catch {
    return null
  }
}

/** Garde la saisie en cours, ou l'efface (`null`). Un stockage plein ou interdit n'empêche pas de continuer. */
export function setLocalDraft(saved) {
  try {
    if (saved) localStorage.setItem(localKey(), JSON.stringify(saved))
    else localStorage.removeItem(localKey())
  } catch (error) {
    console.warn("COF Livre des règles | Brouillon de création non enregistré", error)
  }
}

/* -------------------------------------------- */
/*  Suivi                                       */
/* -------------------------------------------- */

/**
 * Branche les notifications et la mise à jour des fenêtres ouvertes.
 * @param {typeof import("../applications/character-creation.mjs").default} Wizard
 */
export function registerCreationRequests(Wizard) {
  // Dernier état connu de chaque demande : la suppression d'un flag ne se lit pas dans les changements reçus.
  const known = new Map()
  const snapshot = (user) => {
    const request = getRequest(user)
    return request ? { status: request.status, sentAt: request.sentAt, name: request.name } : null
  }
  // Même chose pour la saisie en cours.
  const knownProgress = new Map()
  const progressSnapshot = (user) => {
    const progress = getProgress(user)
    return progress ? { savedAt: progress.savedAt, name: progress.name } : null
  }

  Hooks.once("ready", () => {
    for (const user of game.users) {
      known.set(user.id, snapshot(user))
      knownProgress.set(user.id, progressSnapshot(user))
    }
    const own = getRequest(game.user)
    if (own?.status === REQUEST_STATUS.returned) ui.notifications.warn(game.i18n.format("COFBASE.creation.request.notifyReturned", { name: own.name }))
    if (!Wizard.canReview) return
    const count = pendingRequests().length
    if (count) ui.notifications.info(game.i18n.format("COFBASE.creation.request.notifyPending", { count }), { permanent: true })
  })

  Hooks.on("updateUser", (user, changes, options, userId) => {
    const before = known.get(user.id) ?? null
    const after = snapshot(user)
    const progressBefore = knownProgress.get(user.id) ?? null
    const progressAfter = progressSnapshot(user)
    if (progressBefore?.savedAt !== progressAfter?.savedAt) {
      knownProgress.set(user.id, progressAfter)
      if (!user.isSelf && Wizard.canReview) {
        if (!progressBefore && !before && !after) ui.notifications.info(game.i18n.format("COFBASE.creation.request.notifyStarted", { user: user.name }))
        // Le menu n'affiche que le nom : inutile de le redessiner à chaque modification.
        const listed = !progressBefore !== !progressAfter || progressBefore?.name !== progressAfter?.name
        if (listed && ui.co?.rendered) ui.co.render()
        Wizard.onProgressChange(user)
      }
    }
    if (before?.status === after?.status && before?.sentAt === after?.sentAt) return
    known.set(user.id, after)
    const byOwner = userId === user.id

    if (user.isSelf) {
      if (after?.status === REQUEST_STATUS.returned) ui.notifications.warn(game.i18n.format("COFBASE.creation.request.notifyReturned", { name: after.name }))
      else if (!after && !byOwner) ui.notifications.info(game.i18n.format("COFBASE.creation.request.notifyApproved", { name: before.name }))
    } else if (Wizard.canReview) {
      if (after?.status === REQUEST_STATUS.pending) ui.notifications.info(game.i18n.format("COFBASE.creation.request.notifyReceived", { user: user.name, name: after.name }), { permanent: true })
      if (ui.co?.rendered) ui.co.render()
    }
    Wizard.onRequestChange(user, { approved: !after && !byOwner })
  })
}

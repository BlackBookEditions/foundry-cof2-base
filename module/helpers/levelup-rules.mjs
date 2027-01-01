/**
 * Règles du passage de niveau, en fonctions pures (aucun appel à Foundry).
 *
 * La situation (`situation`) décrit le personnage :
 * - `level` : le niveau visé ;
 * - `available` : points de capacité déjà disponibles sur la fiche ;
 * - `int` : valeur d'INT ;
 * - `minimumLevel` : niveau requis par rang ;
 * - `start` : clés des capacités de départ, ou `null` si elles ne sont pas connues ;
 * - `paths` : les voies, `{ id, group, mage, capacities }`, où `group` vaut `people`, `main` (profil
 *   principal), `second` (second profil), `prestige` ou `other`, et où chaque capacité est
 *   `{ key, rank, cost, learned }`, par rang croissant.
 *
 * Le brouillon (`draft`) porte `picks` et `forgets` (clés de capacités, dans l'ordre des choix) et `orphan`.
 */
import { FORGET_TWO_INT, MAX_PATHS, PATHS_PER_PROFILE, POINTS_PER_LEVEL } from "../config/levelup.mjs"

/** Nombre de capacités qu'on peut oublier à un passage de niveau (p. 43). */
export function forgetQuota(int) {
  return int >= FORGET_TWO_INT ? 2 : 1
}

/** Le dé évolutif (d4°) à un niveau donné (p. 43). */
export function evolvingDie(level) {
  if (level < 6) return "d4"
  if (level < 9) return "d6"
  if (level < 12) return "d8"
  if (level < 15) return "d10"
  return "d12"
}

/** Coût d'une capacité selon son rang (p. 39). */
export function rankCost(rank) {
  return rank <= 2 ? 1 : 2
}

/** Retrouve une capacité et sa voie. */
function locate(situation, key) {
  for (const path of situation.paths) {
    const index = path.capacities.findIndex((capacity) => capacity.key === key)
    if (index >= 0) return { path, index, capacity: path.capacities[index] }
  }
  return null
}

/** La capacité est-elle acquise, compte tenu du brouillon ? */
function isHeld(capacity, draft) {
  return (capacity.learned && !draft.forgets.includes(capacity.key)) || draft.picks.includes(capacity.key)
}

const isOpen = (path, draft) => path.capacities.some((capacity) => isHeld(capacity, draft))

/**
 * Le budget de points de capacité.
 * @returns {{total: number, spent: number, remaining: number}} L'échange du point orphelin est compté dans `spent`.
 */
export function pointBudget(situation, draft) {
  const sum = (keys) => keys.reduce((total, key) => total + (locate(situation, key)?.capacity.cost ?? 0), 0)
  const total = POINTS_PER_LEVEL + Math.max(0, situation.available) + sum(draft.forgets)
  const spent = sum(draft.picks) + (draft.orphan ? 1 : 0)
  return { total, spent, remaining: total - spent }
}

/**
 * Peut-on acquérir cette capacité ? Les rangs inférieurs manquants sont acquis avec elle.
 * @returns {{allowed: boolean, keys: string[], cost: number, reason?: string, data?: Object}}
 */
export function checkPick(situation, draft, key) {
  const found = locate(situation, key)
  if (!found) return { allowed: false, keys: [], cost: 0, reason: "unknown" }
  const { path, index, capacity } = found
  const missing = path.capacities.slice(0, index + 1).filter((entry) => !isHeld(entry, draft))
  const keys = missing.map((entry) => entry.key)
  const cost = missing.reduce((total, entry) => total + entry.cost, 0)
  const refuse = (reason, data = {}) => ({ allowed: false, keys, cost, reason, data })

  if (!missing.length) return refuse("held")
  // Une voie remplacée par la Voie du mage ne progresse plus (p. 29).
  if (path.group === "people" && !path.mage && situation.paths.some((other) => other.mage && isOpen(other, draft))) return refuse("magePath")
  const required = situation.minimumLevel[capacity.rank] ?? Infinity
  if (situation.level < required) return refuse("level", { level: required })
  if (missing.some((entry) => draft.forgets.includes(entry.key))) return refuse("forgotten")

  if (!isOpen(path, draft) && path.group !== "people") {
    const open = situation.paths.filter((other) => other.group !== "people" && isOpen(other, draft))
    if (open.length >= MAX_PATHS) return refuse("maxPaths", { max: MAX_PATHS })
    if (path.group === "second" && open.filter((other) => other.group === "main").length >= PATHS_PER_PROFILE) return refuse("mainProfileFull")
  }

  // Un point échangé revient au budget si on choisit une capacité.
  const remaining = pointBudget(situation, { ...draft, orphan: null }).remaining
  if (cost > remaining) return missing.length > 1 && missing.at(-1).cost <= remaining ? refuse("previous", { rank: missing.at(-2).rank }) : refuse("points", { points: cost - remaining })
  return { allowed: true, keys, cost }
}

/**
 * Peut-on oublier cette capacité (p. 43) ?
 * @returns {{allowed: boolean, reason?: string, data?: Object}}
 */
export function checkForget(situation, draft, key) {
  const found = locate(situation, key)
  const refuse = (reason, data = {}) => ({ allowed: false, reason, data })
  if (!found?.capacity.learned || draft.forgets.includes(key)) return refuse("notHeld")
  const { path, index, capacity } = found
  if (path.group === "people" && index === 0) return refuse("automatic")
  if (path.group === "main" && index === 0) {
    if (situation.start === null) return refuse("startUnknown")
    if (situation.start.includes(key)) return refuse("start")
  }
  const above = path.capacities.slice(index + 1).filter((entry) => isHeld(entry, draft))
  if (above.length) return refuse("above", { rank: above.at(-1).rank })
  const quota = forgetQuota(situation.int)
  if (draft.forgets.length >= quota) return refuse("quota", { quota })
  return { allowed: true }
}

/**
 * Le point restant peut-il être échangé ? Seulement quand plus aucune capacité n'est achetable (p. 40).
 */
export function canTradeOrphan(situation, draft) {
  const bare = { ...draft, orphan: null }
  if (pointBudget(situation, bare).remaining < 1) return false
  return !situation.paths.some((path) => path.capacities.some((capacity) => !isHeld(capacity, bare) && checkPick(situation, bare, capacity.key).allowed))
}

/**
 * Rejoue les choix un à un et ne garde que ceux qui restent permis.
 * @returns {{picks: string[], forgets: string[], orphan: string|null}}
 */
export function sanitizeDraft(situation, draft) {
  const clean = { picks: [], forgets: [], orphan: null }
  for (const key of draft.forgets) if (checkForget(situation, clean, key).allowed) clean.forgets.push(key)
  for (const key of draft.picks) {
    if (clean.picks.includes(key)) continue
    const check = checkPick(situation, clean, key)
    // Un rang dont le précédent a été retiré tombe avec lui : on ne rachète rien à la place du joueur.
    if (check.allowed && check.keys.length === 1) clean.picks.push(key)
  }
  if (draft.orphan && canTradeOrphan(situation, clean)) clean.orphan = draft.orphan
  return clean
}

/** Choisit une capacité (et les rangs qui lui manquent), ou la retire avec les rangs suivants. */
export function togglePick(situation, draft, key) {
  if (draft.picks.includes(key)) {
    const { path, index } = locate(situation, key)
    const dropped = path.capacities.slice(index).map((capacity) => capacity.key)
    return sanitizeDraft(situation, { ...draft, picks: draft.picks.filter((entry) => !dropped.includes(entry)) })
  }
  const check = checkPick(situation, draft, key)
  if (!check.allowed) return draft
  return sanitizeDraft(situation, { ...draft, orphan: null, picks: [...draft.picks, ...check.keys] })
}

/** Oublie une capacité, ou revient sur son oubli. Les choix que le budget ne permet plus tombent. */
export function toggleForget(situation, draft, key) {
  if (draft.forgets.includes(key)) return sanitizeDraft(situation, { ...draft, forgets: draft.forgets.filter((entry) => entry !== key) })
  if (!checkForget(situation, draft, key).allowed) return draft
  return sanitizeDraft(situation, { ...draft, orphan: null, forgets: [...draft.forgets, key] })
}

/**
 * PV gagnés à ce niveau par un personnage à profil unique, hors CON. Chaque capacité de prestige
 * apprise donne la vigueur de la voie à la place de celle de la famille, comme le calcule le système.
 * @param {{family: number, prestige?: number, prestigeCount?: number}} params `prestigeCount` : capacités de prestige gagnées moins oubliées.
 */
export function singleProfileHp({ family, prestige = 0, prestigeCount = 0 }) {
  return family + (prestige > 0 ? prestigeCount * (prestige - family) : 0)
}

/**
 * PV gagnés à ce niveau par un profil hybride, hors CON (p. 177) : la moyenne des familles des
 * capacités choisies, pondérée par leurs points. Le demi-PV perdu une fois est rendu la suivante.
 * @param {{points: number, hp: number}[]} shares
 * @param {number} mainHp PV de la famille principale, si aucune capacité n'est choisie.
 * @param {boolean} half Un demi-PV a été mis de côté à un niveau précédent.
 * @returns {{gain: number, half: boolean}}
 */
export function hybridHp(shares, mainHp, half) {
  const points = shares.reduce((total, share) => total + share.points, 0)
  const average = points > 0 ? shares.reduce((total, share) => total + share.points * share.hp, 0) / points : mainHp
  const halves = Math.round(average * 2) + (half ? 1 : 0)
  return { gain: Math.floor(halves / 2), half: halves % 2 === 1 }
}

/**
 * Le maximum de PM après les changements : VOL + nombre de sorts, ou rien sans aucun sort (p. 42).
 * @param {{max: number, vol: number, spells: number, delta: number}} params `delta` : sorts appris moins sorts oubliés.
 */
export function manaAfter({ max, vol, spells, delta }) {
  const after = spells + delta
  if (spells > 0 && after <= 0) return max - vol - spells
  if (spells === 0 && after > 0) return max + vol + after
  return max + (spells > 0 ? delta : 0)
}

/** Range une entrée dans l'historique : une seule par niveau, la plus récente, par niveau croissant. */
export function recordLevel(history, entry) {
  return [...history.filter((other) => other.level !== entry.level), entry].sort((a, b) => a.level - b.level)
}

/** L'historique complet jusqu'au niveau actuel ; un niveau gagné sans l'assistant n'a pas d'entrée. */
export function fullHistory(history, level) {
  const last = Math.max(level, ...history.map((entry) => entry.level))
  return Array.from({ length: last }, (_, index) => ({ level: index + 1, entry: history.find((entry) => entry.level === index + 1) ?? null }))
}

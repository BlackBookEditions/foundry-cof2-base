import { CREATION, MODULE_ID, MODULE_PATH } from "../config/creation.mjs"
import { FLAGS, MAGE_PATH_SLUG, MAX_ATTACK_LEVEL, ORPHAN_CHOICES, PRESTIGE_FOLDERS, PRESTIGE_LEVEL, STARTING_CAPACITIES } from "../config/levelup.mjs"
import { getStartingCapacities, snapshotCapacity, snapshotItem, withLevelEntry } from "../helpers/level-history.mjs"
import * as Rules from "../helpers/levelup-rules.mjs"

const { ApplicationV2, DialogV2, HandlebarsApplicationMixin } = foundry.applications.api
const { DragDrop, TextEditor } = foundry.applications.ux
const { parseUuid } = foundry.utils

const STEPS = [
  { id: "capacites", label: "COFBASE.levelup.steps.capacites" },
  { id: "recapitulatif", label: "COFBASE.levelup.steps.recapitulatif" },
]

/** Pictogramme posé sur le bloc d'une capacité, selon son état. */
const STATE_ICONS = { learned: "fa-check", picked: "fa-check", forgotten: "fa-xmark", forgettable: "fa-shuffle", locked: "fa-lock" }

/**
 * Passage de niveau de COF2, d'après le chapitre 2 du Livre de base. Un niveau à la fois.
 *
 * Rien n'est écrit sur le personnage avant le dernier bouton : les choix vivent dans un brouillon,
 * gardé jusqu'au rechargement si la fenêtre est fermée. À la validation, tout passe par les méthodes
 * de l'acteur qu'emploie la fiche (`addProfile`, `addPath`, `toggleCapacityLearned`), puis les choix
 * sont rangés dans l'historique du personnage.
 */
export default class CofLevelUp extends HandlebarsApplicationMixin(ApplicationV2) {
  /** @override */
  static DEFAULT_OPTIONS = {
    id: "cof2-base-level-up-{id}",
    classes: ["cof-base", "cof-creation", "cof-levelup"],
    tag: "form",
    position: { width: 1180, height: 820 },
    window: { icon: "fa-solid fa-arrow-up-right-dots", resizable: true, contentClasses: ["creation-content"] },
    form: { handler: CofLevelUp.#onChangeForm, submitOnChange: true, closeOnSubmit: false },
    actions: {
      goToStep: CofLevelUp.#onGoToStep,
      capacity: CofLevelUp.#onCapacity,
      toggleOrientation: CofLevelUp.#onToggleOrientation,
      removeCompared: CofLevelUp.#onRemoveCompared,
      toggleStart: CofLevelUp.#onToggleStart,
      tradeOrphan: CofLevelUp.#onTradeOrphan,
      openItem: CofLevelUp.#onOpenItem,
      reset: CofLevelUp.#onReset,
      confirm: CofLevelUp.#onConfirm,
    },
  }

  /** @override */
  static PARTS = {
    steps: { template: `${MODULE_PATH}/templates/levelup/rail.hbs` },
    body: { template: `${MODULE_PATH}/templates/levelup/step-capacites.hbs`, scrollable: ["", ".tracks", ".detail"] },
    footer: { template: `${MODULE_PATH}/templates/levelup/footer.hbs` },
  }

  /** Gabarit du détail d'une capacité, rendu seul au survol. */
  static #DETAIL = `${MODULE_PATH}/templates/levelup/detail.hbs`

  /** Brouillons des fenêtres fermées, par UUID d'acteur. @type {Map<string, {draft: Object, signature: string}>} */
  static #drafts = new Map()

  /** @param {{actor: Actor, uniqueId: string}} options */
  constructor({ actor, ...options }) {
    super(options)
    this.actor = actor
    const saved = CofLevelUp.#drafts.get(actor.uuid)
    this.#signature = this.#computeSignature()
    if (!saved) return
    if (saved.signature === this.#signature) this.#draft = saved.draft
    else ui.notifications.warn("COFBASE.levelup.draftOutdated", { localize: true })
  }

  /** @type {Actor} */
  actor

  /** Index de l'étape affichée. */
  #step = 0

  /** Les choix du joueur. */
  #draft = CofLevelUp.#blankDraft()

  /** Capacité affichée dans le détail. @type {string|null} */
  #focus = null

  /** Capacités gardées sous la capacité survolée, pour les comparer. @type {string[]} */
  #compared = []

  /** Mode « changement d'orientation » : un clic sur une capacité acquise l'oublie. */
  #orientation = false

  /** État du personnage au moment des choix, pour repérer une fiche modifiée entre-temps. */
  #signature = ""

  /** Empêche deux validations, et les rendus pendant l'écriture. */
  #applying = false

  /** La situation décrite aux règles. Voir `levelup-rules.mjs`. */
  #situation = null

  /** Voies affichées, avec leurs documents. @type {Object[]} */
  #paths = []

  /** Capacités par clé. @type {Map<string, Object>} */
  #capacities = new Map()

  /** Second profil et voie de prestige choisis dans la fenêtre. */
  #staged = { profile: null, prestige: null }

  /** Profils et voies de prestige proposés. @type {{profiles: Object[], prestiges: Object[]}|null} */
  #choices = null

  static #blankDraft() {
    return { picks: [], forgets: [], orphan: null, profile: "", prestige: "", start: [] }
  }

  /**
   * Ouvre le passage de niveau d'un personnage, ou ramène au premier plan celui qui l'est déjà.
   * @param {Actor} actor
   */
  static async open(actor) {
    if (actor?.type !== "character") return
    if (!actor.isOwner) return ui.notifications.warn("COFBASE.levelup.notOwner", { localize: true })
    if (!actor.system.profile) return ui.notifications.warn("COFBASE.levelup.noProfile", { localize: true })
    const uniqueId = actor.uuid.replaceAll(".", "-")
    const existing = foundry.applications.instances.get(`cof2-base-level-up-${uniqueId}`)
    if (existing) {
      existing.bringToFront()
      return existing
    }
    return new this({ actor, actorId: uniqueId }).render({ force: true })
  }

  /** @override */
  _initializeApplicationOptions(options) {
    options = super._initializeApplicationOptions(options)
    options.uniqueId = options.actorId
    return options
  }

  /** @override */
  get title() {
    return game.i18n.format("COFBASE.levelup.title", { name: this.actor.name })
  }

  /** Le niveau visé. */
  get nextLevel() {
    return this.actor.system.attributes.level + 1
  }

  /* -------------------------------------------- */
  /*  Situation                                   */
  /* -------------------------------------------- */

  /** Ce qui, en changeant sur la fiche, rend les choix caducs. */
  #computeSignature() {
    const { actor } = this
    const learned = actor.items.filter((item) => item.type === "capacity" && item.system.learned).map((item) => item.id)
    const owned = actor.items.filter((item) => item.type === "path" || item.type === "profile").map((item) => item.id)
    return [actor.system.attributes.level, ...learned.sort(), "|", ...owned.sort()].join(",")
  }

  /** Décrit le personnage et les voies ajoutées, puis écarte les choix qui ne tiennent plus. */
  async #prepareSituation() {
    const { actor } = this
    const draft = this.#draft
    this.#staged.profile = draft.profile ? await fromUuid(draft.profile) : null
    this.#staged.prestige = draft.prestige ? await fromUuid(draft.prestige) : null

    const main = actor.system.profile
    const second = actor.profiles.find((profile) => profile !== main) ?? null
    const family = (profile) => this.#familyHp(profile)
    const groupOf = (path) => {
      if (path.system.subtype === "prestige") return "prestige"
      if (path.system.subtype === "people") return "people"
      if (main?.system.paths.includes(path.uuid)) return "main"
      if (second?.system.paths.includes(path.uuid)) return "second"
      return "other"
    }

    const owned = [...actor.paths].sort((a, b) => a.sort - b.sort)
    const paths = owned.map((path) => this.#describePath(path, groupOf(path), path.system.capacities.map((uuid) => actor.items.get(parseUuid(uuid).id))))
    if (this.#staged.profile) {
      const stagedPaths = await Promise.all(this.#staged.profile.system.paths.map((uuid) => fromUuid(uuid)))
      for (const path of stagedPaths.filter(Boolean)) paths.push(await this.#describeStagedPath(path, "second"))
    }
    if (this.#staged.prestige) paths.push(await this.#describeStagedPath(this.#staged.prestige, "prestige"))

    // Vigueur par niveau : le peuple et les voies hors profil comptent pour le profil principal (p. 177).
    const secondProfile = second ?? this.#staged.profile
    for (const path of paths) path.hp = path.group === "second" ? family(secondProfile) : path.group === "prestige" ? path.item.system.pvByLevel || family(main) : family(main)

    this.#paths = paths
    this.#capacities = new Map(paths.flatMap((path) => path.capacities.map((capacity) => [capacity.key, { ...capacity, path }])))

    const mainFirstRanks = this.#startCandidates()
    draft.start = draft.start.filter((key) => mainFirstRanks.some((capacity) => capacity.key === key))
    this.#situation = {
      level: this.nextLevel,
      available: await actor.system.getAvailableXP(),
      int: actor.system.abilities.int.value,
      minimumLevel: game.system.CONST.CAPACITY_MINIMUM_LEVEL,
      start: this.#startingCapacities(mainFirstRanks),
      paths,
    }
    Object.assign(draft, Rules.sanitizeDraft(this.#situation, draft))
    if (!this.#capacities.has(this.#focus)) this.#focus = null
    this.#compared = this.#compared.filter((key) => this.#capacities.has(key))
  }

  /** Une voie et ses capacités, telles que les lisent les règles et les gabarits. */
  #describePath(path, group, items, staged = false) {
    const capacities = items
      .filter(Boolean)
      .map((item, index) => {
        const rank = item.system.rank || index + (group === "prestige" ? 4 : 1)
        // Hors d'un acteur, `getXpCost` prend la capacité pour une capacité hors voie.
        const cost = staged ? (item.system.hasCost ? item.system.cost : Rules.rankCost(rank)) : item.system.getXpCost()
        return { key: staged ? item.uuid : item.id, item, rank, cost, learned: !staged && item.system.learned, spell: !!item.system.properties?.spell }
      })
      .sort((a, b) => a.rank - b.rank)
    return { id: staged ? path.uuid : path.id, item: path, group, staged, mage: path.system.slug === MAGE_PATH_SLUG, capacities }
  }

  async #describeStagedPath(path, group) {
    const items = await Promise.all(path.system.capacities.map((uuid) => fromUuid(uuid)))
    return this.#describePath(path, group, items, true)
  }

  /** PV par niveau d'un profil ; un module peut les surcharger, comme le fait le système. */
  #familyHp(profile) {
    if (!profile) return 0
    const data = { profile, value: game.system.CONST.FAMILIES[profile.system.family]?.hp ?? 0 }
    Hooks.callAll("co2.computeProfileHpPerLevel", this.actor, data)
    return data.value
  }

  /** Les rangs 1 acquis du profil principal : les capacités de départ en font partie. */
  #startCandidates() {
    return this.#paths.filter((path) => path.group === "main" && path.capacities[0]?.learned).map((path) => path.capacities[0])
  }

  /** Clés des capacités de départ : l'historique, sinon la déduction, sinon ce que le joueur a indiqué. */
  #startingCapacities(candidates) {
    const known = getStartingCapacities(this.actor)
    if (known) return known
    if (candidates.length <= STARTING_CAPACITIES) return candidates.map((capacity) => capacity.key)
    return this.#draft.start.length === STARTING_CAPACITIES ? this.#draft.start : null
  }

  /** Le joueur doit-il indiquer les capacités de départ ? */
  get #asksStart() {
    return !getStartingCapacities(this.actor) && this.#startCandidates().length > STARTING_CAPACITIES
  }

  /** Profils et voies de prestige du monde et des compendiums. */
  async #loadChoices() {
    const fields = ["system.family", "system.slug", "system.subtype"]
    const packs = game.packs.filter((pack) => pack.documentName === "Item")
    await Promise.all(packs.map((pack) => pack.getIndex({ fields })))
    const entries = [...game.items, ...packs.flatMap((pack) => [...pack.index])]
    const sort = (a, b) => a.name.localeCompare(b.name)
    const describe = (entry, family) => ({ uuid: entry.uuid, name: entry.name, slug: entry.system.slug, family })
    const folderId = (entry) => entry.folder?.id ?? entry.folder
    return {
      profiles: entries.filter((entry) => entry.type === "profile").map((entry) => describe(entry, entry.system.family)).sort(sort),
      prestiges: entries
        .filter((entry) => entry.type === "path" && entry.system.subtype === "prestige")
        .map((entry) => describe(entry, PRESTIGE_FOLDERS[folderId(entry)] ?? "autre"))
        .sort(sort),
    }
  }

  /* -------------------------------------------- */
  /*  Gains                                       */
  /* -------------------------------------------- */

  /** Ce que le niveau change, avant les effets propres aux capacités choisies. */
  #computeGains() {
    const { system } = this.actor
    const { picks, forgets, orphan } = this.#draft
    const picked = picks.map((key) => this.#capacities.get(key))
    const forgotten = forgets.map((key) => this.#capacities.get(key))
    const mainHp = this.#familyHp(system.profile)
    const hybrid = this.actor.profiles.length > 1 || !!this.#staged.profile

    let hp
    if (hybrid) {
      const shares = picked.map((capacity) => ({ points: capacity.cost, hp: capacity.path.hp }))
      hp = Rules.hybridHp(shares, mainHp, !!this.actor.getFlag(MODULE_ID, FLAGS.halfHp))
    } else {
      const inPrestige = (capacity) => capacity.path.group === "prestige"
      const prestige = this.#paths.find((path) => path.group === "prestige")
      const prestigeCount = picked.filter(inPrestige).length - forgotten.filter(inPrestige).length
      hp = { gain: Rules.singleProfileHp({ family: mainHp, prestige: prestige?.item.system.pvByLevel ?? 0, prestigeCount }), half: false }
    }

    const spellCount = (capacities) => capacities.filter((capacity) => capacity.spell).length
    const attack = this.nextLevel <= MAX_ATTACK_LEVEL ? 1 : 0
    const { mana } = system.resources
    const bonus = (id) => (orphan === id ? ORPHAN_CHOICES[id].value : 0)
    const change = (id, before, after) => ({ id, label: `COFBASE.levelup.gains.${id}`, before, after, changed: before !== after })
    const rows = [
      change("hp", system.attributes.hp.max, system.attributes.hp.max + hp.gain + system.abilities.con.value + bonus("hp")),
      ...["melee", "ranged", "magic"].map((id) => change(id, system.combat[id].value, system.combat[id].value + attack)),
      change("mana", mana.max, Rules.manaAfter({ max: mana.max, vol: system.abilities[mana.ability].value, spells: system.nbSpells, delta: spellCount(picked) - spellCount(forgotten) }) + bonus("mana")),
      change("die", Rules.evolvingDie(this.nextLevel - 1), Rules.evolvingDie(this.nextLevel)),
    ]
    if (orphan === "fortune" || orphan === "recovery") rows.push(change(orphan, system.resources[orphan].max, system.resources[orphan].max + bonus(orphan)))
    return { rows, hp, hybrid }
  }

  /* -------------------------------------------- */
  /*  Rendu                                       */
  /* -------------------------------------------- */

  /** @override */
  async render(options, _options) {
    // Chaque écriture sur l'acteur demanderait un rendu : la fenêtre attend la fin de la validation.
    if (this.#applying) return this
    return super.render(options, _options)
  }

  /** @override */
  _configureRenderParts(options) {
    const parts = super._configureRenderParts(options)
    parts.body.template = `${MODULE_PATH}/templates/levelup/step-${STEPS[this.#step].id}.hbs`
    parts.body.templates = [...(parts.body.templates ?? []), CofLevelUp.#DETAIL]
    return parts
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options)
    this.#choices ??= await this.#loadChoices()
    await this.#prepareSituation()
    this.#signature = this.#computeSignature()

    const budget = Rules.pointBudget(this.#situation, this.#draft)
    return Object.assign(context, {
      actor: this.actor,
      draft: this.#draft,
      level: this.nextLevel - 1,
      nextLevel: this.nextLevel,
      budget,
      budgetPips: Array.from({ length: budget.total }, (_, index) => ({ spent: index < budget.spent })),
      steps: STEPS.map((step, index) => ({ ...step, index, number: index + 1, active: index === this.#step, complete: index === 0 && this.#step > 0 && budget.remaining === 0 })),
      isFirstStep: this.#step === 0,
      isLastStep: this.#step === STEPS.length - 1,
      picked: this.#draft.picks.map((key) => this.#summary(key)),
      forgotten: this.#draft.forgets.map((key) => this.#summary(key)),
    })
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options)
    if (partId !== "body") return context
    if (STEPS[this.#step].id === "capacites") await this.#prepareCapacitiesStep(context)
    else this.#prepareSummaryStep(context)
    return context
  }

  #summary(key) {
    const { item, rank, spell, path } = this.#capacities.get(key)
    return { key, uuid: item.uuid, name: item.name, img: item.img, rank, spell, path: path.item.name }
  }

  /** L'état d'une capacité dans sa voie, et pourquoi elle est hors d'atteinte. */
  #capacityState({ key, learned }) {
    const { picks, forgets } = this.#draft
    if (picks.includes(key)) return { state: "picked" }
    if (forgets.includes(key)) return { state: "forgotten" }
    if (learned) {
      if (!this.#orientation) return { state: "learned" }
      const check = Rules.checkForget(this.#situation, this.#draft, key)
      return check.allowed ? { state: "forgettable" } : { state: "learned", reason: this.#reason(check) }
    }
    const check = Rules.checkPick(this.#situation, this.#draft, key)
    return check.allowed ? { state: "available", check } : { state: "locked", reason: this.#reason(check) }
  }

  #reason({ reason, data }) {
    return game.i18n.format(`COFBASE.levelup.reasons.${reason}`, data ?? {})
  }

  /** Étape Capacités : les voies en chaînes de rangs, et le détail de la capacité désignée. */
  async #prepareCapacitiesStep(context) {
    const describe = (path) => ({
      uuid: path.item.uuid,
      name: path.item.name,
      staged: path.staged,
      capacities: path.capacities.map((capacity) => {
        const { state, reason } = this.#capacityState(capacity)
        const compared = this.#compared.includes(capacity.key)
        const stateLabel = game.i18n.localize(`COFBASE.levelup.states.${state}`)
        // La bulle dit ce qui bloque le rang, ou ce que signifie son oubli et comment l'annuler.
        let tooltip = reason
        if (state === "forgotten") tooltip = game.i18n.format(`COFBASE.levelup.orientation.${this.#orientation ? "forgottenUndo" : "forgotten"}`, { cost: capacity.cost })
        else if (state === "forgettable") tooltip = game.i18n.format("COFBASE.levelup.orientation.forgettable", { cost: capacity.cost })
        return { ...capacity, tooltip, name: capacity.item.name, state, pressed: state === "picked", focused: capacity.key === this.#focus, reason, img: capacity.item.img, icon: STATE_ICONS[state], fresh: this.#fresh.has(capacity.key), compared, aria: `${game.i18n.format("COFBASE.creation.rank", { rank: capacity.rank })}, ${capacity.item.name} : ${tooltip ?? stateLabel}${compared ? `, ${game.i18n.localize("COFBASE.levelup.compare.label")}` : ""}` }
      }),
    })

    const main = this.actor.system.profile
    const second = this.actor.profiles.find((profile) => profile !== main) ?? this.#staged.profile
    const labels = {
      people: game.i18n.localize("COFBASE.levelup.groups.people"),
      main: main.name,
      second: second?.name,
      prestige: game.i18n.localize("COFBASE.levelup.groups.prestige"),
      other: game.i18n.localize("COFBASE.levelup.groups.other"),
    }
    this.#prepareOpenings(context, main)
    context.groups = ["people", "main", "second", "prestige", "other"]
      .map((id) => ({ id, label: labels[id], paths: this.#paths.filter((path) => path.group === id).map(describe) }))
      .filter((group) => group.paths.length || (group.id === "prestige" && context.prestigeOptions))
    const prestigeGroup = context.groups.find((group) => group.id === "prestige")
    if (prestigeGroup) prestigeGroup.picker = !!context.prestigeOptions

    context.orientation = this.#orientation
    context.forgetQuota = Rules.forgetQuota(this.#situation.int)
    context.canTradeOrphan = Rules.canTradeOrphan(this.#situation, this.#draft)
    context.orphans = Object.values(ORPHAN_CHOICES).map((choice) => ({ ...choice, selected: this.#draft.orphan === choice.id }))

    if (this.#asksStart) {
      context.startCandidates = this.#startCandidates().map(({ key, item }) => ({ key, name: item.name, selected: this.#draft.start.includes(key), disabled: !this.#draft.start.includes(key) && this.#draft.start.length >= STARTING_CAPACITIES }))
    }
    context.detail = await this.#describeDetail(this.#focus)
    context.compared = await Promise.all(this.#compared.map((key) => this.#describeDetail(key)))
  }

  /** Les ouvertures possibles : second profil et voie de prestige. */
  #prepareOpenings(context, main) {
    const familyLabel = (id) => CREATION.FAMILIES[id]?.label ?? `COFBASE.levelup.families.${id}`
    const grouped = (entries, selected, families) =>
      families
        .map((id) => ({ label: familyLabel(id), options: entries.filter((entry) => entry.family === id).map((entry) => ({ ...entry, selected: entry.uuid === selected })) }))
        .filter((group) => group.options.length)
    const { profile, prestige } = this.#draft
    if (this.actor.profiles.length < 2) {
      const open = this.#paths.filter((path) => path.group === "main" && path.capacities.some((capacity) => capacity.learned)).length
      if (open < main.system.paths.length || profile) context.profileOptions = grouped(this.#choices.profiles.filter((entry) => entry.slug !== main.system.slug), profile, Object.keys(CREATION.FAMILIES))
    }
    const hasPrestige = this.#paths.some((path) => path.group === "prestige" && !path.staged)
    if (this.nextLevel >= PRESTIGE_LEVEL && !hasPrestige) {
      // La famille du profil principal et les voies génériques (p. 42) ; une autre voie peut être déposée, avec l'accord du MJ.
      const allowed = [main.system.family, "generique", "autre"]
      context.prestigeOptions = grouped(this.#choices.prestiges, prestige, allowed)
      const listed = context.prestigeOptions.some((group) => group.options.some((option) => option.selected))
      if (this.#staged.prestige && !listed) {
        context.prestigeOptions.push({ label: "COFBASE.levelup.families.deposee", options: [{ uuid: prestige, name: this.#staged.prestige.name, selected: true }] })
      }
    }
    context.stagedPrestige = this.#staged.prestige
    context.prestigeRequirement = this.#staged.prestige ? CofLevelUp.#readRequirement(this.#staged.prestige) : ""
    context.openingsOpen = !!profile
  }

  /**
   * Le prérequis d'une voie, tel que l'écrit sa description (« Prérequis : … » ou « Requis : … ») : la voie n'a pas de champ pour lui.
   * @param {Item} path
   * @returns {string} Vide si la description n'en mentionne pas.
   */
  static #readRequirement(path) {
    const { body } = new DOMParser().parseFromString(path.system.description ?? "", "text/html")
    for (const paragraph of body.querySelectorAll("p")) {
      const text = paragraph.textContent.replace(/\s+/g, " ").trim()
      const found = text.match(/(?:^|[^\p{L}])(?:pré)?requis\s*:\s*(.+)$/iu)
      if (found) return found[1].charAt(0).toUpperCase() + found[1].slice(1)
    }
    return ""
  }

  /** La capacité désignée : description, coût, et ce qui l'empêche. */
  async #describeDetail(key) {
    const capacity = this.#capacities.get(key)
    if (!capacity) return null
    const { item, rank, cost, spell, path } = capacity
    const { state, reason, check } = this.#capacityState(capacity)
    return {
      key,
      uuid: item.uuid,
      name: item.name,
      img: item.img,
      rank,
      cost,
      spell,
      path: path.item.name,
      state,
      reason,
      // Les rangs inférieurs qui seraient choisis avec celui-ci.
      total: check && check.keys.length > 1 ? check.cost : null,
      description: await TextEditor.implementation.enrichHTML(item.system.description ?? "", { relativeTo: item }),
    }
  }

  /** Étape Récapitulatif. */
  #prepareSummaryStep(context) {
    const { rows, hp, hybrid } = this.#computeGains()
    // Les réserves et le dé évolutif à gauche, les attaques à droite.
    const isAttack = ({ id }) => ["melee", "ranged", "magic"].includes(id)
    context.gainColumns = [rows.filter((row) => !isAttack(row)), rows.filter(isAttack)]
    context.hybrid = hybrid
    context.half = hp.half
    context.orphan = ORPHAN_CHOICES[this.#draft.orphan] ?? null
    context.stagedProfile = this.#staged.profile
    context.stagedPrestige = this.#staged.prestige
    context.linked = this.#draft.picks.map((key) => this.#capacities.get(key)).filter(({ item }) => item.system.allowLinkedCapacity).map(({ item }) => item.name)
    context.asksStart = this.#asksStart && this.#draft.start.length < STARTING_CAPACITIES
  }

  /** @inheritDoc */
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options)
    // Une modification de la fiche met la fenêtre à jour.
    this.actor.apps[this.id] = this
    new DragDrop.implementation({
      dropSelector: ".creation-content",
      permissions: { drop: () => true },
      callbacks: { drop: this.#onDrop.bind(this) },
    }).bind(this.element)
    // Le survol, ou le focus au clavier, montre la capacité. Un court délai évite de changer de détail en traversant d'autres rangs.
    const show = foundry.utils.debounce((key) => this.#showDetail(key), 120)
    for (const type of ["pointerover", "focusin"]) {
      this.element.addEventListener(type, (event) => {
        const target = event.target.closest?.('[data-action="capacity"]')
        show(target?.dataset.key ?? null)
      })
    }
    // Clic droit (ou touche Menu) : garder la capacité dans la colonne de droite pour la comparer, ou l'en retirer.
    this.element.addEventListener("contextmenu", (event) => {
      const key = event.target.closest?.('[data-action="capacity"]')?.dataset.key
      if (!key) return
      event.preventDefault()
      this.#refocus = key
      this.#toggleCompared(key)
    })
  }

  /** Ajoute une capacité à la comparaison, ou l'en retire. */
  #toggleCompared(key) {
    if (this.#compared.includes(key)) this.#compared = this.#compared.filter((entry) => entry !== key)
    else this.#compared.push(key)
    this.render()
  }

  /**
   * Montre une capacité dans le détail, sans refaire le rendu de la fenêtre. Hors d'un rang, la dernière reste affichée.
   * @param {string|null} key
   */
  async #showDetail(key) {
    if (!key || key === this.#focus || !this.rendered || this.#applying || !this.#capacities.has(key)) return
    this.#focus = key
    const detail = await this.#describeDetail(key)
    const html = await foundry.applications.handlebars.renderTemplate(CofLevelUp.#DETAIL, { detail })
    // Un autre survol ou un rendu a pu passer devant.
    const aside = this.element?.querySelector(".step-capacites .detail-current")
    if (key !== this.#focus || !aside) return
    aside.innerHTML = html
    for (const rank of this.element.querySelectorAll(".step-capacites .rank")) {
      rank.classList.toggle("focused", rank.querySelector("[data-key]").dataset.key === key)
    }
  }

  /** @inheritDoc */
  async _onRender(context, options) {
    await super._onRender(context, options)
    this.element.dataset.family = this.actor.system.profile?.system.family ?? ""
    // Le rendu remplace le bouton cliqué : le clavier doit y rester.
    if (this.#refocus) this.element.querySelector(`[data-action="capacity"][data-key="${CSS.escape(this.#refocus)}"]`)?.focus({ preventScroll: true })
    this.#refocus = null
    this.#fresh.clear()
  }

  /** Capacités choisies par le dernier clic : leur bloc s'anime une seule fois. @type {Set<string>} */
  #fresh = new Set()

  /** Capacité à laquelle rendre le focus après le rendu. @type {string|null} */
  #refocus = null

  /** @inheritDoc */
  _onClose(options) {
    super._onClose(options)
    delete this.actor.apps[this.id]
    const { picks, forgets, profile, prestige, start } = this.#draft
    const touched = picks.length || forgets.length || profile || prestige || start.length
    if (touched && !this.#applying) CofLevelUp.#drafts.set(this.actor.uuid, { draft: this.#draft, signature: this.#signature })
    else CofLevelUp.#drafts.delete(this.actor.uuid)
  }

  /* -------------------------------------------- */
  /*  Actions                                     */
  /* -------------------------------------------- */

  /**
   * Second profil ou voie de prestige choisis dans les listes.
   * @this {CofLevelUp}
   */
  static async #onChangeForm(event, form, formData) {
    const { profile, prestige } = formData.object
    if (profile !== undefined) this.#draft.profile = profile ?? ""
    if (prestige !== undefined) this.#draft.prestige = prestige ?? ""
    this.render()
  }

  /** Va à une étape. */
  static #onGoToStep(event, target) {
    this.#step = Math.clamp(Number(target.dataset.step), 0, STEPS.length - 1)
    this.render()
  }

  /** Montre une capacité, et la choisit, la retire ou l'oublie si c'est possible. */
  static #onCapacity(event, target) {
    const { key } = target.dataset
    const capacity = this.#capacities.get(key)
    if (!capacity) return
    this.#focus = key
    this.#refocus = key
    const draft = this.#draft
    const before = new Set(draft.picks)
    if (!capacity.learned) Object.assign(draft, Rules.togglePick(this.#situation, draft, key))
    else if (this.#orientation) Object.assign(draft, Rules.toggleForget(this.#situation, draft, key))
    this.#fresh = new Set(draft.picks.filter((entry) => !before.has(entry)))
    this.render()
  }

  /** Retire une capacité de la comparaison, depuis la colonne de droite. */
  static #onRemoveCompared(event, target) {
    this.#toggleCompared(target.dataset.key)
  }

  /** Entre dans le changement d'orientation (p. 43), ou en sort. */
  static #onToggleOrientation() {
    this.#orientation = !this.#orientation
    this.render()
  }

  /** Indique une capacité de départ, deux au plus. */
  static #onToggleStart(event, target) {
    const { key } = target.dataset
    const { start } = this.#draft
    if (start.includes(key)) this.#draft.start = start.filter((entry) => entry !== key)
    else if (start.length < STARTING_CAPACITIES) start.push(key)
    this.render()
  }

  /** Échange le point orphelin, ou le reprend. */
  static #onTradeOrphan(event, target) {
    const { choice } = target.dataset
    this.#draft.orphan = this.#draft.orphan === choice ? null : choice
    this.render()
  }

  /** Ouvre la fiche d'une voie ou d'une capacité. */
  static async #onOpenItem(event, target) {
    const item = await fromUuid(target.dataset.uuid)
    item?.sheet.render(true)
  }

  /** Efface tous les choix. */
  static #onReset() {
    this.#draft = CofLevelUp.#blankDraft()
    this.#step = 0
    this.#orientation = false
    this.#focus = null
    this.#compared = []
    this.render()
  }

  /** Accepte un second profil ou une voie de prestige déposés. */
  async #onDrop(event) {
    const data = TextEditor.implementation.getDragEventData(event)
    if (data.type !== "Item") return
    const item = await Item.implementation.fromDropData(data)
    if (!item) return
    const warn = (key) => ui.notifications.warn(`COFBASE.levelup.drop.${key}`, { localize: true })
    if (item.type === "profile") {
      if (this.actor.profiles.length > 1) return warn("twoProfiles")
      if (item.system.slug === this.actor.system.profile.system.slug) return warn("sameProfile")
      this.#draft.profile = item.uuid
    } else if (item.type === "path" && item.system.subtype === "prestige") {
      if (this.nextLevel < PRESTIGE_LEVEL) return warn("prestigeLevel")
      if (this.actor.paths.some((path) => path.system.subtype === "prestige")) return warn("onePrestige")
      this.#draft.prestige = item.uuid
    } else return warn("unsupported")
    this.render()
  }

  /* -------------------------------------------- */
  /*  Validation                                  */
  /* -------------------------------------------- */

  /** Vérifie la fiche et le budget, puis applique le niveau. */
  static async #onConfirm(event, target) {
    if (this.#applying) return
    if (this.#computeSignature() !== this.#signature) {
      ui.notifications.warn("COFBASE.levelup.sheetChanged", { localize: true })
      return this.render()
    }
    const { remaining } = Rules.pointBudget(this.#situation, this.#draft)
    if (remaining > 0) {
      const confirmed = await DialogV2.confirm({
        window: { title: "COFBASE.levelup.unspentTitle" },
        content: `<p>${game.i18n.format("COFBASE.levelup.unspentContent", { points: remaining })}</p>`,
      })
      if (!confirmed || this.#applying) return
      if (this.#computeSignature() !== this.#signature) return this.render()
    }

    this.#applying = true
    target.disabled = true
    const done = []
    let entry = null
    try {
      entry = await this.#apply(done)
    } catch (error) {
      console.error("COF Livre des règles | Passage de niveau interrompu", error)
      const list = done.length ? `<ul>${done.map((line) => `<li>${foundry.utils.escapeHTML(line)}</li>`).join("")}</ul>` : `<p>${game.i18n.localize("COFBASE.levelup.failedNothing")}</p>`
      DialogV2.prompt({
        window: { title: "COFBASE.levelup.failedTitle" },
        content: `<p>${game.i18n.localize("COFBASE.levelup.failedContent")}</p>${list}`,
        rejectClose: false,
      })
    }
    if (!entry) {
      // Ce qui est déjà sur la fiche ne doit pas être rejoué : la suite se fait à la main.
      if (done.length) return this.close()
      this.#applying = false
      return this.render()
    }

    await this.close()
    ui.notifications.info(game.i18n.format("COFBASE.levelup.done", { name: this.actor.name, level: entry.level }))
    try {
      await this.#postCard(entry)
    } catch (error) {
      console.error("COF Livre des règles | Carte de passage de niveau impossible", error)
    }
  }

  /**
   * Applique les choix, dans l'ordre : ajouts, oublis, niveau, apprentissages, valeurs, historique.
   * @param {string[]} done Ce qui a été fait, complété au fil de l'eau pour le dire en cas d'échec.
   * @returns {Promise<Object|null>} L'entrée d'historique, ou `null` si le joueur a annulé l'ajout du profil.
   */
  async #apply(done) {
    const { actor } = this
    const draft = this.#draft
    const level = this.nextLevel
    const { hp: hpGain, hybrid } = this.#computeGains()
    const maximums = () => ({
      hp: actor.system.attributes.hp.max,
      fortune: actor.system.resources.fortune.max,
      mana: actor.system.resources.mana.max,
      recovery: actor.system.resources.recovery.max,
    })
    const before = maximums()
    const current = {
      hp: actor.system.attributes.hp.value,
      fortune: actor.system.resources.fortune.value,
      mana: actor.system.resources.mana.value,
      recovery: actor.system.resources.recovery.value,
    }
    // Au second profil, le système cesse de calculer la base de PV : on repart de celle qu'il donnait.
    const wasHybrid = actor.profiles.length > 1
    const ownPrestige = this.#paths.find((path) => path.group === "prestige" && !path.staged)
    const prestigeHp = !wasHybrid && ownPrestige?.item.system.pvByLevel ? ownPrestige.item.system.pvByLevel * ownPrestige.item.system.numberLearnedCapacities : 0
    const baseHp = actor.system.attributes.hp.base + prestigeHp
    const start = this.#situation.start
    const unspent = Rules.pointBudget(this.#situation, draft).remaining

    /** Clé du brouillon → identifiant de la capacité embarquée. */
    const embedded = new Map([...this.#capacities.values()].filter(({ path }) => !path.staged).map(({ key }) => [key, key]))
    const link = (staged, pathUuid) => {
      const path = actor.items.get(parseUuid(pathUuid ?? "")?.id)
      if (!path) throw new Error(`La voie « ${staged.item.name} » n'a pas été créée`)
      const capacities = this.#describePath(path, staged.group, path.system.capacities.map((uuid) => actor.items.get(parseUuid(uuid).id))).capacities
      staged.capacities.forEach((capacity, index) => embedded.set(capacity.key, capacities[index]?.key))
    }

    if (this.#staged.profile) {
      const profile = await this.#addSecondProfile(this.#staged.profile, done)
      if (!profile) return null
      this.#paths.filter((path) => path.staged && path.group === "second").forEach((path, index) => link(path, profile.system.paths[index]))
    }
    if (this.#staged.prestige) {
      const uuid = await actor.addPath(this.#staged.prestige)
      link(this.#paths.find((path) => path.staged && path.group === "prestige"), uuid)
      done.push(game.i18n.format("COFBASE.levelup.log.prestige", { name: this.#staged.prestige.name }))
    }

    const toggle = async (key, state) => {
      const capacity = actor.items.get(embedded.get(key))
      if (!capacity) throw new Error(`Capacité introuvable : ${key}`)
      await actor.toggleCapacityLearned(capacity.id, state)
      // Le système refuse sans lever d'erreur.
      if (capacity.system.learned !== state) throw new Error(`Le système a refusé la capacité « ${capacity.name} »`)
      done.push(game.i18n.format(`COFBASE.levelup.log.${state ? "learned" : "forgotten"}`, { name: capacity.name }))
      return snapshotCapacity(capacity)
    }

    const forgotten = []
    for (const key of draft.forgets) forgotten.push(await toggle(key, false))

    await actor.update({ "system.attributes.level": level })
    done.push(game.i18n.format("COFBASE.levelup.log.level", { level }))

    const learned = []
    for (const key of draft.picks) learned.push(await toggle(key, true))

    // Valeurs que le système ne calcule pas lui-même.
    const orphan = ORPHAN_CHOICES[draft.orphan]
    const changes = {}
    if (orphan) {
      changes[orphan.path] = foundry.utils.getProperty(actor._source, orphan.path) + orphan.value
      changes["system.otherCapacitiesPointsSpent"] = actor.system.otherCapacitiesPointsSpent + 1
    }
    if (hybrid) {
      changes["system.attributes.hp.base"] = baseHp + hpGain.gain
      changes[`flags.${MODULE_ID}.${FLAGS.halfHp}`] = hpGain.half
    }
    if (!foundry.utils.isEmpty(changes)) await actor.update(changes)

    // Les réserves gagnent ce que gagne leur maximum.
    const after = maximums()
    const value = (id) => Math.clamp(current[id] + after[id] - before[id], 0, Math.max(0, after[id]))
    const entry = {
      level,
      learned,
      forgotten,
      addedProfile: snapshotItem(this.#staged.profile),
      addedPrestige: snapshotItem(this.#staged.prestige),
      orphan: draft.orphan,
      unspent,
      hp: { before: before.hp, after: after.hp },
    }
    let history = withLevelEntry(actor, entry)
    if (start && !getStartingCapacities(actor)) history = Rules.recordLevel(history, this.#startEntry(start))
    await actor.update({
      "system.attributes.hp.value": value("hp"),
      "system.resources.fortune.value": value("fortune"),
      "system.resources.mana.value": value("mana"),
      "system.resources.recovery.value": value("recovery"),
      [`flags.${MODULE_ID}.${FLAGS.history}`]: history,
    })
    return entry
  }

  /** L'entrée de niveau 1 d'un personnage créé sans l'assistant : ses capacités de départ et le rang 1 de peuple. */
  #startEntry(start) {
    const { actor } = this
    const learned = start.map((id) => actor.items.get(id) ?? null).filter(Boolean).map((capacity) => snapshotCapacity(capacity, { start: true }))
    for (const path of this.#paths.filter((path) => path.group === "people" && path.capacities[0]?.learned)) learned.push(snapshotCapacity(path.capacities[0].item))
    return { level: 1, date: Date.now(), user: game.user.name, reconstructed: true, profile: snapshotItem(actor.system.profile), people: snapshotItem(actor.people[0]), learned, forgotten: [] }
  }

  /**
   * Ajoute le second profil sans son équipement de départ, réservé à la création du personnage.
   * @returns {Promise<Item|null>} `null` si le joueur a fermé la fenêtre de choix du système.
   */
  async #addSecondProfile(source, done) {
    const { actor } = this
    const quantities = new Map(actor.items.filter((item) => item.system.quantity).map((item) => [item.id, item.system.quantity.current]))
    const uuid = await actor.addProfile(source, { notify: false })
    const profile = typeof uuid === "string" ? actor.items.get(parseUuid(uuid).id) : null
    if (!profile) return null
    done.push(game.i18n.format("COFBASE.levelup.log.profile", { name: source.name }))

    for (const id of new Set(profile.system.equipment.map((entry) => parseUuid(entry).id))) {
      const item = actor.items.get(id)
      if (!item) continue
      // Un objet empilé sur celui que le personnage avait déjà retrouve sa quantité.
      if (quantities.has(id)) await item.update({ "system.quantity.current": quantities.get(id) })
      else if (item.type === "container") await actor.deleteContainer(item.uuid)
      else await actor.deleteEmbeddedDocuments("Item", [id])
    }
    await profile.update({ "system.equipment": [] })
    return profile
  }

  /** Résume le niveau dans le tchat, pour le MJ et les propriétaires du personnage. */
  async #postCard(entry) {
    const content = await foundry.applications.handlebars.renderTemplate(`${MODULE_PATH}/templates/levelup/chat-card.hbs`, {
      actor: this.actor,
      entry,
      orphan: ORPHAN_CHOICES[entry.orphan]?.label,
      hpGain: entry.hp.after - entry.hp.before,
    })
    const whisper = game.users.filter((user) => this.actor.testUserPermission(user, "OWNER")).map((user) => user.id)
    await ChatMessage.implementation.create({ content, whisper, speaker: ChatMessage.implementation.getSpeaker({ actor: this.actor }) })
  }
}

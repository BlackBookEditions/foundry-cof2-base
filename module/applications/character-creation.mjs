import { CREATION, MODULE_ID, MODULE_PATH } from "../config/creation.mjs"
import * as Requests from "../helpers/creation-requests.mjs"
import * as Rules from "../helpers/creation-rules.mjs"
import { FLAGS } from "../config/levelup.mjs"
import { snapshotCapacity, snapshotItem, withLevelEntry } from "../helpers/level-history.mjs"
import CofCreationWizard from "./creation-wizard.mjs"

const { DragDrop, TextEditor } = foundry.applications.ux

/**
 * Assistant de création de personnage de COF2, d'après le chapitre 1 du Livre de base.
 *
 * Rien n'est écrit dans le monde avant le dernier bouton : tout vit dans `_draft`. À la création,
 * le profil, le peuple, les voies et l'équipement passent par les méthodes de l'acteur qu'appelle
 * le glisser-déposer sur la fiche (`addProfile`, `addFeature`, `addPath`, `addEquipment`,
 * `addContainer`) et les capacités s'apprennent par `toggleCapacityLearned`, comme la case de la
 * fiche : le personnage obtenu est exactement celui qu'on aurait construit à la main. Seul écart :
 * les ajustements de peuple au choix se font à l'étape Caractéristiques ; la fenêtre du système ne
 * s'ouvre à la création que s'il en manque un.
 *
 * L'assistant a quatre modes : `edit`, la saisie ; `watch`, la saisie d'un joueur suivie en direct par le MJ ; `pending`, la demande envoyée par un joueur qui ne
 * peut pas créer d'acteur, qu'il relit en attendant le MJ ; `review`, la même vue par le MJ, qui la
 * valide ou la renvoie. Seul le premier n'est pas en lecture seule.
 */
export default class CofCharacterCreation extends CofCreationWizard {
  /** @override */
  static DEFAULT_OPTIONS = {
    id: "cof2-base-character-creation",
    classes: ["cof-base", "cof-creation"],
    window: {
      title: "COFBASE.creation.title",
      icon: "fa-solid fa-user-plus",
    },
    form: {
      handler: CofCharacterCreation.#onChangeForm,
    },
    actions: {
      chooseProfile: CofCharacterCreation.#onChooseProfile,
      choosePeople: CofCharacterCreation.#onChoosePeople,
      quickMethod: CofCharacterCreation.#onQuickMethod,
      clearAbilities: CofCharacterCreation.#onClearAbilities,
      toggleProfilePath: CofCharacterCreation.#onToggleProfilePath,
      toggleExcluded: CofCharacterCreation.#onToggleExcluded,
      removeExtra: CofCharacterCreation.#onRemoveExtra,
      rollPurse: CofCharacterCreation.#onRollPurse,
      rollTable: CofCharacterCreation.#onRollTable,
      toggleLanguage: CofCharacterCreation.#onToggleLanguage,
      openItem: CofCharacterCreation.#onOpenItem,
      sendRequest: CofCharacterCreation.#onSendRequest,
      withdrawRequest: CofCharacterCreation.#onWithdrawRequest,
      returnRequest: CofCharacterCreation.#onReturnRequest,
    },
  }

  /** @override */
  static STEP_TEMPLATES = `${MODULE_PATH}/templates/creation`

  /** @override */
  static I18N = "COFBASE.creation"

  /** @override */
  static ACTOR_TYPE = "character"

  /** Gabarits partagés entre le détail du choix et son infobulle. */
  static #PROFILE_FACTS = `${MODULE_PATH}/templates/creation/facts-profil.hbs`
  static #PEOPLE_FACTS = `${MODULE_PATH}/templates/creation/facts-peuple.hbs`
  static #PATH_FACTS = `${MODULE_PATH}/templates/creation/facts-voie.hbs`

  /** Le hook `cof2-base.creationSetup` n'est appelé qu'une fois. */
  static #setupDone = false

  /**
   * Ouvre l'assistant. Au premier appel, les autres modules peuvent compléter la configuration.
   * @override
   */
  static async open() {
    if (!CofCharacterCreation.#setupDone) {
      CofCharacterCreation.#setupDone = true
      Hooks.callAll("cof2-base.creationSetup", CREATION)
    }
    return super.open()
  }

  /** L'utilisateur peut-il créer un personnage lui-même ? */
  static get canCreate() {
    return Actor.implementation.canUserCreate(game.user)
  }

  /** L'utilisateur peut-il valider les demandes des joueurs ? */
  static get canReview() {
    return game.user.isGM && this.canCreate
  }

  /**
   * Ouvre la création d'un joueur : sa demande, pour la relire et la valider, ou sa saisie en cours.
   * @param {string} userId
   */
  static async review(userId) {
    const user = game.users.get(userId)
    if (!this.canReview || !this.#creationMode(user)) return null
    const id = `${this.DEFAULT_OPTIONS.id}-review-${userId}`
    const existing = foundry.applications.instances.get(id)
    if (existing) {
      existing.bringToFront()
      return existing
    }
    const wizard = new this({ id })
    wizard.#reviewed = user
    return wizard.render({ force: true })
  }

  /**
   * Ce que le MJ peut voir de la création d'un joueur : une demande en attente, sinon une saisie en cours.
   * @param {User} user
   * @returns {"review"|"watch"|null}
   */
  static #creationMode(user) {
    if (Requests.getRequest(user)?.status === Requests.REQUEST_STATUS.pending) return "review"
    return Requests.getProgress(user) ? "watch" : null
  }

  /**
   * Met à jour la fenêtre du MJ qui suit la saisie d'un joueur, ou la ferme quand il n'y a plus rien à voir.
   * @param {User} user
   */
  static onProgressChange(user) {
    const wizard = foundry.applications.instances.get(`${this.DEFAULT_OPTIONS.id}-review-${user.id}`)
    if (!wizard || wizard.#mode === "review") return
    if (!this.#creationMode(user)) return wizard.close()
    wizard.#reload()
  }

  /** Relit la saisie enregistrée et redessine la fenêtre, titre compris. */
  #reload() {
    this.#loadSaved()
    return this.render({ window: { title: this.title } })
  }

  /**
   * Met à jour les fenêtres ouvertes quand la demande d'un utilisateur change.
   * @param {User} user
   * @param {{approved: boolean}} change
   */
  static onRequestChange(user, { approved }) {
    const { id } = this.DEFAULT_OPTIONS
    const wizard = foundry.applications.instances.get(user.isSelf ? id : `${id}-review-${user.id}`)
    if (!wizard) return
    // Le MJ qui valide ferme lui-même sa fenêtre, une fois la création finie.
    if (wizard.#approving) return
    if (user.isSelf ? approved : !this.#creationMode(user)) {
      if (wizard.#mode !== "edit") wizard.close()
      return
    }
    // Sa propre fenêtre de saisie ne change pas sous les mains du joueur, sauf si elle attendait le MJ.
    if (user.isSelf && wizard.#mode === "edit") return
    wizard.#reload()
  }

  /** Le joueur dont le MJ relit la demande. @type {User|null} */
  #reviewed = null

  /** @type {"edit"|"pending"|"review"|"watch"} */
  #mode = "edit"

  /** Le brouillon enregistré a-t-il été repris ? */
  #loaded = false

  /** L'étape où se trouvait le joueur suivi, lors de la dernière mise à jour. @type {number|null} */
  #followedStep = null

  /** Le personnage validé est créé, sa demande va être effacée. */
  #approving = false

  /** Le mot du MJ qui accompagne une demande renvoyée. */
  #returnedMessage = ""

  /** @override */
  get title() {
    if (!this.#reviewed) return super.title
    const key = CofCharacterCreation.#creationMode(this.#reviewed) === "watch" ? "watchTitle" : "reviewTitle"
    return game.i18n.format(`COFBASE.creation.request.${key}`, { user: this.#reviewed.name })
  }

  /** La saisie est-elle fermée ? */
  get readOnly() {
    return this.#mode !== "edit"
  }

  /**
   * Reprend la saisie enregistrée : la demande du joueur, ou le brouillon du navigateur, plus récent
   * qu'une demande renvoyée puisqu'il est effacé à chaque envoi.
   */
  #loadSaved() {
    this.#loaded = true
    const request = Requests.getRequest(this.#reviewed ?? game.user)
    const pending = request?.status === Requests.REQUEST_STATUS.pending
    const last = this.steps.length - 1
    const progress = pending ? null : Requests.getProgress(this.#reviewed ?? game.user)
    if (this.#reviewed && progress) {
      // Le MJ suit le joueur d'étape en étape, sauf s'il est allé en relire une autre.
      const { step } = this._position
      const following = this.#followedStep === null || step === this.#followedStep
      this.#mode = "watch"
      this.#returnedMessage = ""
      this._draft = this.#normalizeDraft(progress.draft)
      this._position = { step: progress.step, maxStep: last }
      this.#followedStep = this._position.step
      if (!following) this._position = { step, maxStep: last }
      return
    }
    this.#followedStep = null
    this.#mode = this.#reviewed ? "review" : pending ? "pending" : "edit"
    this.#returnedMessage = !pending && request ? String(request.message ?? "") : ""
    if (this.readOnly) {
      if (request) this._draft = this.#normalizeDraft(request.draft)
      this._position = { step: last, maxStep: last }
      return
    }
    // La saisie partagée avec le MJ dépanne un joueur qui a changé de navigateur.
    const local = Requests.getLocalDraft() ?? progress
    if (local) {
      this._draft = this.#normalizeDraft(local.draft)
      this._position = local
      ui.notifications.info("COFBASE.creation.resumed", { localize: true })
    } else if (request) {
      this._draft = this.#normalizeDraft(request.draft)
      this._position = { step: last, maxStep: last }
    }
  }

  /**
   * Un brouillon enregistré vient d'une autre version ou du poste d'un joueur : on n'en garde que les
   * champs connus, du type attendu.
   * @param {Object} saved
   */
  #normalizeDraft(saved) {
    const draft = this._blankDraft()
    const strings = (value) => (Array.isArray(value) ? value.filter((entry) => typeof entry === "string") : [])
    for (const [key, blank] of Object.entries(draft)) {
      if (typeof blank === "string" && typeof saved?.[key] === "string") draft[key] = saved[key]
    }
    for (const id of CREATION.ABILITY_IDS) if (Number.isInteger(saved?.abilities?.[id])) draft.abilities[id] = saved.abilities[id]
    if (saved?.peopleChoices && typeof saved.peopleChoices === "object") draft.peopleChoices = { ...saved.peopleChoices }
    draft.magePath = saved?.magePath === true
    draft.purse = Number.isInteger(saved?.purse) && saved.purse >= 0 ? saved.purse : null
    draft.profilePaths = strings(saved?.profilePaths)
    draft.extras = strings(saved?.extras)
    draft.languages = strings(saved?.languages).filter((id) => id in CREATION.LANGUAGES)
    draft.excluded = Array.isArray(saved?.excluded) ? saved.excluded.filter((index) => Number.isInteger(index) && index >= 0) : []
    return draft
  }

  /** Garde la saisie en cours dans le navigateur. */
  #saveLocal() {
    if (this.readOnly) return
    const blank = JSON.stringify(this._draft) === JSON.stringify(this._blankDraft())
    const saved = { draft: this._draft, ...this._position }
    Requests.setLocalDraft(blank ? null : saved)
    if (blank) Requests.clearProgress()
    else Requests.shareProgress(saved)
  }

  /** @override */
  get steps() {
    return CREATION.CREATION_STEPS
  }

  /** Profils et peuples disponibles. @type {{profiles: Object[], peoples: Object[]}} */
  #choices = { profiles: [], peoples: [] }

  /** Le profil choisi. @type {Item|null} */
  #profile = null

  /** Le peuple choisi. @type {Item|null} */
  #people = null

  /**
   * Les voies du profil, résolues avec leurs capacités de rang 1 et 2, dans l'ordre du profil et
   * sans les références orphelines : c'est aussi l'ordre des voies que `addProfile` embarque.
   * @type {Object[]}
   */
  #profilePaths = []

  /** La voie de peuple, résolue. @type {Object|null} */
  #peoplePath = null

  /** La Voie du mage, résolue. @type {Object|null} */
  #magePath = null

  /** L'équipement du profil, résolu, dans l'ordre que `addProfile` embarque. @type {Item[]} */
  #equipment = []

  /** Les objets ajoutés par glisser-déposer. @type {Item[]} */
  #extras = []

  /** Valeurs recalculées à chaque rendu. */
  #derived = {}

  /** Documents déjà résolus. @type {Map<string, foundry.abstract.Document>} */
  #documentCache = new Map()

  /** Infobulles des profils, des peuples et des voies, par UUID. @type {Map<string, string>} */
  #tooltipCache = new Map()

  /* -------------------------------------------- */
  /*  Brouillon                                   */
  /* -------------------------------------------- */

  /**
   * Un brouillon vierge. Appelé par l'initialiseur de champ de la base : ne pas y lire de champ privé.
   * @override
   */
  _blankDraft() {
    return {
      name: "",
      img: CREATION.DEFAULT_IMG,
      profile: "",
      people: "",
      series: "",
      peopleChoices: {},
      abilities: Object.fromEntries(CREATION.ABILITY_IDS.map((id) => [id, null])),
      profilePaths: [],
      magePath: false,
      rank2: "",
      excluded: [],
      extras: [],
      purse: null,
      age: "",
      height: "",
      weight: "",
      appearance: "",
      ideal: "",
      flaw: "",
      origin: "",
      secret1: "",
      secret2: "",
      history: "",
      languages: [],
      talent: "",
    }
  }

  /** @override */
  async _prepareDraft() {
    if (!this.#loaded) this.#loadSaved()
    if (!this.#choices.profiles.length) this.#choices = await this.#loadChoices()
    await this.#resolveDocuments()
    this.#sanitizeDraft()
    this.#derived = this.#computeDerived()
  }

  /**
   * Profils et peuples du monde et des compendiums.
   * @returns {Promise<{profiles: Object[], peoples: Object[]}>}
   */
  async #loadChoices() {
    const fields = ["system.family", "system.slug", "system.subtype", "system.properties.spell"]
    const packs = game.packs.filter((pack) => pack.documentName === "Item")
    await Promise.all(packs.map((pack) => pack.getIndex({ fields })))

    const entries = game.items.map((item) => ({ uuid: item.uuid, name: item.name, img: item.img, type: item.type, system: item.system, source: null }))
    for (const pack of packs) {
      for (const entry of pack.index)
        entries.push({ uuid: entry.uuid, name: entry.name, img: entry.img, type: entry.type, system: entry.system ?? {}, source: pack.metadata.label })
    }

    const label = (entry) => (entry.source && !entry.uuid.startsWith(`Compendium.cof2-base.`) ? `${entry.name} (${entry.source})` : entry.name)
    const sort = (a, b) => a.label.localeCompare(b.label)
    const profiles = entries
      .filter((entry) => entry.type === "profile")
      .map((entry) => ({ uuid: entry.uuid, label: label(entry), img: entry.img, family: entry.system.family, slug: entry.system.slug }))
      .sort(sort)
    const peoples = entries
      .filter((entry) => entry.type === "feature" && entry.system.subtype === "people")
      .map((entry) => ({ uuid: entry.uuid, label: label(entry), img: entry.img }))
      .sort(sort)
    return { profiles, peoples }
  }

  /** Résout les documents désignés par le brouillon. */
  async #resolveDocuments() {
    const profile = this._draft.profile ? await this.#resolve(this._draft.profile) : null
    const people = this._draft.people ? await this.#resolve(this._draft.people) : null
    this.#profile = profile?.type === "profile" ? profile : null
    this.#people = people?.type === "feature" ? people : null

    const profilePaths = await Promise.all((this.#profile?.system.paths ?? []).map((uuid) => this.#resolvePath(uuid)))
    this.#profilePaths = profilePaths.filter((path) => path !== null)

    const peoplePathUuid = this.#people?.system.paths?.[0]
    this.#peoplePath = peoplePathUuid ? await this.#resolvePath(peoplePathUuid) : null
    this.#magePath = this.#isMage ? await this.#resolvePath(CREATION.MAGE_PATH_UUID) : null

    const equipment = await Promise.all((this.#profile?.system.equipment ?? []).map((uuid) => this.#resolve(uuid)))
    this.#equipment = equipment.filter((item) => item !== null)

    const extras = await Promise.all(this._draft.extras.map((uuid) => this.#resolve(uuid)))
    this.#extras = extras.filter((item) => ["equipment", "container"].includes(item?.type))
    this._draft.extras = this.#extras.map((item) => item.uuid)
  }

  /**
   * Résout un UUID, avec un cache pour la vie de l'assistant.
   * @param {string} uuid
   */
  async #resolve(uuid) {
    if (this.#documentCache.has(uuid)) return this.#documentCache.get(uuid)
    const document = await fromUuid(uuid)
    if (document) this.#documentCache.set(uuid, document)
    return document
  }

  /**
   * Une voie avec ses capacités de rang 1 et 2.
   * @param {string} uuid
   * @returns {Promise<{uuid: string, name: string, img: string, item: Item, rank1: Object|null, rank2: Object|null}|null>}
   */
  async #resolvePath(uuid) {
    const path = await this.#resolve(uuid)
    if (!path || path.type !== "path") return null
    const capacities = await Promise.all(path.system.capacities.slice(0, 2).map((capacityUuid) => this.#resolve(capacityUuid)))
    const summary = (capacity) => (capacity ? { uuid: capacity.uuid, name: capacity.name, spell: !!capacity.system.properties?.spell } : null)
    return { uuid: path.uuid, name: path.name, img: path.img, item: path, rank1: summary(capacities[0]), rank2: summary(capacities[1]) }
  }

  /** Famille du profil choisi. */
  get #family() {
    return CREATION.FAMILIES[this.#profile?.system.family] ?? null
  }

  /** Le profil choisi relève-t-il de la famille des mages ? */
  get #isMage() {
    return !!this.#family?.rank2
  }

  /** Données du profil choisi dans la configuration. */
  get #profileInfo() {
    return CREATION.PROFILES[this.#profile?.system.slug] ?? null
  }

  /** Données du peuple choisi dans la configuration, reconnu au début de son nom slugifié. */
  get #peopleInfo() {
    return CofCharacterCreation.#peopleInfoOf(this.#people)
  }

  /** Données d'un peuple dans la configuration. */
  static #peopleInfoOf(people) {
    if (!people) return null
    const slug = people.system.slug || people.name.slugify()
    const key = Object.keys(CREATION.PEOPLES).find((key) => slug.startsWith(key))
    return key ? { key, ...CREATION.PEOPLES[key] } : null
  }

  /** Retire du brouillon les choix devenus invalides après un changement de profil ou de peuple. */
  #sanitizeDraft() {
    const draft = this._draft
    const pathUuids = new Set(this.#profilePaths.map((path) => path.uuid))
    draft.profilePaths = draft.profilePaths.filter((uuid) => pathUuids.has(uuid)).slice(0, 2)
    if (!this.#isMage) draft.magePath = false
    const rank2Options = this.#rank2Options().map((option) => option.uuid)
    if (!rank2Options.includes(draft.rank2)) draft.rank2 = ""
    draft.excluded = draft.excluded.filter((index) => index < this.#equipment.length && this.#equipment[index].uuid !== CREATION.ADVENTURER_BAG_UUID)
    const series = CREATION.ABILITY_SERIES[draft.series]
    if (!series) draft.abilities = Object.fromEntries(CREATION.ABILITY_IDS.map((id) => [id, null]))
  }

  /**
   * Voies où le mage peut prendre sa capacité de rang 2 : l'une des deux voies de profil choisies,
   * ou la Voie du mage si elle remplace la voie de peuple (p. 29).
   */
  #rank2Options() {
    if (!this.#isMage) return []
    const options = this.#profilePaths.filter((path) => this._draft.profilePaths.includes(path.uuid) && path.rank2)
    if (this._draft.magePath && this.#magePath?.rank2) options.push(this.#magePath)
    return options.map((path) => ({ uuid: path.uuid, path: path.name, capacity: path.rank2.name, spell: path.rank2.spell }))
  }

  /* -------------------------------------------- */
  /*  Calculs                                     */
  /* -------------------------------------------- */

  /** Recalcule ce qui découle du brouillon. */
  #computeDerived() {
    const draft = this._draft
    const series = CREATION.ABILITY_SERIES[draft.series]?.values ?? []
    const { fixed, groups } = Rules.splitPeopleModifiers(this.#people?.system.modifiers ?? [])
    const peopleInfo = this.#peopleInfo
    const bounds = { min: CREATION.ABILITY_BOUNDS.min, max: peopleInfo?.human ? CREATION.ABILITY_BOUNDS.maxHuman : CREATION.ABILITY_BOUNDS.max }

    const assignmentComplete = Rules.isAssignmentComplete(series, draft.abilities, CREATION.ABILITY_IDS)
    const weakest = peopleInfo?.human && assignmentComplete ? Rules.weakestAbilities(draft.abilities) : []
    // L'humain ne peut choisir que parmi ses plus faibles caractéristiques, connues une fois la série répartie.
    draft.peopleChoices = Rules.validPeopleChoices(groups, draft.peopleChoices, peopleInfo?.human ? weakest : null)
    const choicesComplete = groups.every(({ key }) => key in draft.peopleChoices)
    const adjustments = Rules.peopleAdjustments(fixed, groups, draft.peopleChoices)
    const final = Object.fromEntries(CREATION.ABILITY_IDS.map((id) => [id, draft.abilities[id] === null ? null : draft.abilities[id] + (adjustments[id] ?? 0)]))
    const outOfBounds = Rules.outOfBounds(final, bounds)

    // Capacités apprises à la création : rang 1 des deux voies choisies, de la voie de peuple et,
    // le cas échéant, de la Voie du mage ; plus le rang 2 du mage.
    const learned = []
    for (const path of this.#profilePaths.filter((path) => draft.profilePaths.includes(path.uuid))) if (path.rank1) learned.push(path.rank1)
    if (this.#peoplePath?.rank1) learned.push(this.#peoplePath.rank1)
    if (draft.magePath && this.#magePath?.rank1) learned.push(this.#magePath.rank1)
    const rank2Path = [...this.#profilePaths, this.#magePath].find((path) => path && path.uuid === draft.rank2)
    if (rank2Path?.rank2) learned.push(rank2Path.rank2)
    const spells = learned.filter((capacity) => capacity.spell).length

    const known = Object.fromEntries(CREATION.ABILITY_IDS.map((id) => [id, final[id] ?? 0]))
    const int = known.int
    const slug = this.#profile?.system.slug ?? ""
    const languageSpent = draft.languages.reduce((total, id) => total + Rules.languageCost(CREATION.LANGUAGES[id], slug), 0) + (draft.talent.trim() ? 1 : 0)

    return {
      series,
      adjustments,
      groups,
      choicesComplete,
      bounds,
      final,
      assignmentComplete,
      outOfBounds,
      weakest,
      learned,
      spells,
      preview: Rules.previewValues(known, this.#family, spells),
      languageBudget: Rules.languageBudget(int),
      languageSpent,
      int,
    }
  }

  /** Langues connues d'office : la langue commune et celle du peuple (p. 36). */
  #nativeLanguages() {
    const peopleLanguage = this.#peopleInfo?.language
    // Une INT de -2 ne laisse que la langue du peuple.
    if (this.#derived.int <= -2 && peopleLanguage) return [peopleLanguage]
    return [...new Set([CREATION.COMMON_LANGUAGE, peopleLanguage].filter(Boolean))]
  }

  /* -------------------------------------------- */
  /*  Statut des étapes                           */
  /* -------------------------------------------- */

  /** @override */
  _stepStatus(index) {
    const step = this.steps[index]
    const draft = this._draft
    const derived = this.#derived
    const missing = (key) => ({ complete: false, message: game.i18n.localize(`COFBASE.creation.missing.${key}`) })
    switch (step.id) {
      case "profil":
        return this.#profile ? { complete: true } : missing("profile")
      case "peuple":
        return this.#people ? { complete: true } : missing("people")
      case "caracteristiques":
        if (!derived.series.length) return missing("series")
        if (!derived.assignmentComplete) return missing("abilities")
        if (!derived.choicesComplete) return missing("peopleChoices")
        if (derived.outOfBounds.length) return missing("bounds")
        return { complete: true }
      case "voies":
        if (draft.profilePaths.length !== 2) return missing("paths")
        if (this.#isMage && !draft.rank2) return missing("rank2")
        return { complete: true }
      case "equipement":
        return Number.isInteger(draft.purse) && draft.purse >= 0 ? { complete: true } : missing("purse")
      case "identite":
        if (!draft.name.trim()) return missing("name")
        if (derived.languageSpent > derived.languageBudget) return missing("languages")
        return { complete: true }
      default:
        return { complete: true }
    }
  }

  /* -------------------------------------------- */
  /*  Rendu                                       */
  /* -------------------------------------------- */

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options)
    context.derived = this.#derived
    context.profile = this.#profile
    context.people = this.#people
    context.family = this.#family
    context.isMage = this.#isMage
    context.CREATION = CREATION
    context.rail = this.#railContext()
    context.readOnly = this.readOnly
    context.footer = this.#footerContext()
    // Le joueur sait dès l'ouverture, et au moment de finir, ce que deviendra son personnage.
    if (!this.readOnly && !game.user.isGM) {
      context.playerNotice = CofCharacterCreation.canCreate
        ? { icon: "fa-bell", text: "COFBASE.creation.request.noticeCanCreate" }
        : { icon: "fa-user-shield", text: "COFBASE.creation.request.noticeNeedsApproval" }
    }
    return context
  }

  /** Le pied de la fenêtre : ce qu'il annonce et ses boutons, selon le mode. */
  #footerContext() {
    const format = (key, data) => game.i18n.format(`COFBASE.creation.request.${key}`, data)
    const mode = this.#mode
    return {
      editing: mode === "edit",
      pending: mode === "pending",
      reviewing: mode === "review",
      watching: mode === "watch",
      canCreate: CofCharacterCreation.canCreate,
      notice: mode === "watch" ? format("watchNotice", { user: this.#reviewed.name, step: game.i18n.localize(this.steps[this.#followedStep].label) }) : mode === "review" ? format("reviewNotice", { user: this.#reviewed.name }) : mode === "pending" ? format("pendingNotice") : "",
      message: this.#returnedMessage,
      returned: !this.readOnly && Requests.getRequest(game.user)?.status === Requests.REQUEST_STATUS.returned,
    }
  }

  /** Le rail : portrait (à défaut, l'icône du profil), choix déjà faits et caractéristiques, sauf aux étapes qui les montrent déjà. */
  #railContext() {
    const { img, name, abilities } = this._draft
    const { final } = this.#derived
    const showAbilities = !["caracteristiques", "recapitulatif"].includes(this.currentStep.id) && Object.values(abilities).some((value) => value !== null)
    return {
      img: img === CREATION.DEFAULT_IMG && this.#profile ? this.#profile.img : img,
      name: name.trim(),
      choices: [this.#profile?.name, this.#people?.name].filter(Boolean),
      abilities: showAbilities
        ? CREATION.ABILITY_IDS.map((id) => ({ short: CofCharacterCreation.#abilityShort(id), value: final[id] === null ? "–" : CofCharacterCreation.#signed(final[id]) }))
        : null,
    }
  }

  /**
   * La famille du profil teinte toute la fenêtre (style/creation.less).
   * @inheritDoc
   */
  async _onRender(context, options) {
    await super._onRender(context, options)
    this.element.dataset.family = this.#profile?.system.family ?? ""
    this.element.classList.toggle("read-only", this.readOnly)
    if (this.readOnly) {
      for (const control of this.element.querySelectorAll(".creation-step :is(button, input, select, textarea)")) control.disabled = true
    }
    this.#saveLocal()
  }

  /** @override */
  _configureRenderParts(options) {
    const parts = super._configureRenderParts(options)
    parts.body.templates = [...(parts.body.templates ?? []), CofCharacterCreation.#PROFILE_FACTS, CofCharacterCreation.#PEOPLE_FACTS]
    return parts
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options)
    if (partId !== "body") return context
    switch (this.currentStep.id) {
      case "profil":
        await this.#prepareProfileStep(context)
        break
      case "peuple":
        await this.#preparePeopleStep(context)
        break
      case "caracteristiques":
        this.#prepareAbilitiesStep(context)
        break
      case "voies":
        this.#preparePathsStep(context)
        break
      case "equipement":
        this.#prepareEquipmentStep(context)
        break
      case "identite":
        this.#prepareIdentityStep(context)
        break
      case "recapitulatif":
        this.#prepareSummaryStep(context)
        break
    }
    return context
  }

  /** Libellé court d'une caractéristique (AGI, CON…). */
  static #abilityShort(id) {
    return game.i18n.localize(`CO.abilities.short.${id}`)
  }

  /** Un nombre signé (+2, 0, -1). */
  static #signed(value) {
    return value > 0 ? `+${value}` : `${value}`
  }

  /** Les caractéristiques clés d'un profil, telles que le livre les écrit. */
  #keyAbilitiesLabel(info) {
    if (!info) return ""
    const labels = info.keyAbilities.map((id) => CofCharacterCreation.#abilityShort(id))
    if (info.alternative) labels[labels.length - 1] = game.i18n.format("COFBASE.creation.or", { a: labels.at(-1), b: CofCharacterCreation.#abilityShort(info.alternative) })
    return labels.join(", ")
  }

  /**
   * Les infobulles des profils ou des peuples : ce que le détail affiche une fois le choix fait.
   * @param {{uuid: string}[]} choices
   * @param {string} template
   * @param {(item: Item) => Object|Promise<Object>} getFacts Les données du gabarit.
   * @returns {Promise<Map<string, string>>} Par UUID, vide si l'objet est introuvable.
   */
  async #tooltips(choices, template, getFacts) {
    await Promise.all(
      choices.map(async ({ uuid }) => {
        if (this.#tooltipCache.has(uuid)) return
        const item = await this.#resolve(uuid)
        this.#tooltipCache.set(uuid, item ? await foundry.applications.handlebars.renderTemplate(template, await getFacts(item)) : "")
      }),
    )
    return this.#tooltipCache
  }

  /** Les objets désignés par une liste d'UUID, sans les références orphelines. L'index des compendiums suffit : seul le nom est lu. */
  static #named(uuids = []) {
    return uuids
      .map((uuid) => fromUuidSync(uuid))
      .filter((entry) => entry)
      .map(({ uuid, name }) => ({ uuid, name }))
  }

  /**
   * Ajoute à des voies leur infobulle : les capacités par rang. Une référence orpheline ne décale pas les rangs suivants.
   * @param {{uuid: string}[]} paths
   */
  async #withPathTooltips(paths) {
    const tooltips = await this.#tooltips(paths, CofCharacterCreation.#PATH_FACTS, (path) => ({
      capacities: path.system.capacities
        .map((uuid, index) => ({ rank: index + 1, capacity: fromUuidSync(uuid) }))
        .filter(({ capacity }) => capacity)
        .map(({ rank, capacity }) => ({ rank, name: capacity.name, spell: !!capacity.system?.properties?.spell })),
    }))
    return paths.map((path) => ({ ...path, tooltip: tooltips.get(path.uuid) }))
  }

  /** Ce qu'apporte un profil. */
  #profileFacts(profile) {
    return {
      keyAbilities: this.#keyAbilitiesLabel(CREATION.PROFILES[profile.system.slug]),
      family: CREATION.FAMILIES[profile.system.family],
      paths: CofCharacterCreation.#named(profile.system.paths),
      equipment: CofCharacterCreation.#named(profile.system.equipment).map((item) => item.name),
    }
  }

  /** Ce qu'apporte un peuple. */
  async #peopleFacts(people) {
    const path = people.system.paths[0] ? await this.#resolvePath(people.system.paths[0]) : null
    return { info: CofCharacterCreation.#peopleInfoOf(people), adjustments: this.#adjustmentsLabel(people), path }
  }

  /** Étape Profil : profils groupés par famille, détail du profil choisi. */
  async #prepareProfileStep(context) {
    const tooltips = await this.#tooltips(
      this.#choices.profiles.filter((profile) => profile.family in CREATION.FAMILIES),
      CofCharacterCreation.#PROFILE_FACTS,
      (profile) => this.#profileFacts(profile),
    )
    context.families = Object.values(CREATION.FAMILIES).map((family) => ({
      ...family,
      profiles: this.#choices.profiles
        .filter((profile) => profile.family === family.id)
        .map((profile) => ({ ...profile, tooltip: tooltips.get(profile.uuid), selected: profile.uuid === this._draft.profile, keyAbilities: this.#keyAbilitiesLabel(CREATION.PROFILES[profile.slug]) })),
    }))
    if (!this.#profile) return
    context.profileDetail = {
      facts: { ...this.#profileFacts(this.#profile), paths: await this.#withPathTooltips(this.#profilePaths) },
      description: await TextEditor.implementation.enrichHTML(this.#profile.system.description ?? "", { relativeTo: this.#profile }),
    }
  }

  /** Étape Peuple : liste des peuples, détail du peuple choisi. */
  async #preparePeopleStep(context) {
    const tooltips = await this.#tooltips(this.#choices.peoples, CofCharacterCreation.#PEOPLE_FACTS, (people) => this.#peopleFacts(people))
    context.peoples = this.#choices.peoples.map((people) => ({ ...people, tooltip: tooltips.get(people.uuid), selected: people.uuid === this._draft.people }))
    if (!this.#people) return
    const facts = await this.#peopleFacts(this.#people)
    if (facts.path) [facts.path] = await this.#withPathTooltips([facts.path])
    context.peopleDetail = {
      facts,
      description: await TextEditor.implementation.enrichHTML(this.#people.system.description ?? "", { relativeTo: this.#people }),
    }
  }

  /** L'ajustement du peuple en clair : « +1 INT ou CHA, -1 FOR ». */
  #adjustmentsLabel(people = this.#people) {
    const { fixed, groups } = Rules.splitPeopleModifiers(people?.system.modifiers ?? [])
    const short = CofCharacterCreation.#abilityShort
    const signed = CofCharacterCreation.#signed
    if (CofCharacterCreation.#peopleInfoOf(people)?.human) return game.i18n.localize("COFBASE.creation.abilities.humanAdjustment")
    const parts = groups.map(({ options }) => `${signed(options[0].value)} ${options.map((entry) => short(entry.target)).join(game.i18n.localize("COFBASE.creation.orSeparator"))}`)
    for (const [id, value] of Object.entries(fixed)) parts.push(`${signed(value)} ${short(id)}`)
    return parts.join(", ")
  }

  /** Étape Caractéristiques. */
  #prepareAbilitiesStep(context) {
    const derived = this.#derived
    const draft = this._draft
    const info = this.#profileInfo
    const remaining = Rules.remainingValues(derived.series, draft.abilities)
    const distinct = [...new Set(derived.series)].sort((a, b) => b - a)
    const signed = CofCharacterCreation.#signed

    context.seriesList = Object.values(CREATION.ABILITY_SERIES).map((series) => ({
      ...series,
      checked: series.id === draft.series,
      valuesLabel: series.values.map(signed).join(", "),
      sum: signed(series.values.reduce((a, b) => a + b, 0)),
    }))
    context.abilityRows = CREATION.ABILITY_IDS.map((id) => {
      const value = draft.abilities[id]
      const adjustment = derived.adjustments[id] ?? 0
      return {
        id,
        label: `CO.abilities.long.${id}`,
        short: CofCharacterCreation.#abilityShort(id),
        value,
        options: distinct.map((option) => ({ value: option, label: signed(option), disabled: option !== value && (remaining.get(option) ?? 0) <= 0 })),
        adjustment: adjustment ? signed(adjustment) : "",
        final: derived.final[id] === null ? "–" : signed(derived.final[id]),
        keyRank: info ? info.keyAbilities.indexOf(id) + 1 : 0,
        magic: info?.magicAbility === id,
        weakest: derived.weakest.includes(id),
        outOfBounds: derived.outOfBounds.includes(id),
      }
    })
    context.adjustments = this.#people ? this.#adjustmentsLabel() : ""
    context.choiceGroups = derived.groups.map(({ key, options }) => ({
      name: `peopleChoices.${key}`,
      value: signed(options[0].value),
      options: options.map((option) => ({
        index: option.index,
        label: CofCharacterCreation.#abilityShort(option.target),
        checked: draft.peopleChoices[key] === option.index,
        disabled: !!this.#peopleInfo?.human && !derived.weakest.includes(option.target),
      })),
    }))
    context.isHuman = !!this.#peopleInfo?.human
    context.weakestLabel = derived.weakest.map(CofCharacterCreation.#abilityShort).join(game.i18n.localize("COFBASE.creation.orSeparator"))
    context.keyAbilities = this.#keyAbilitiesLabel(info)
    context.magicAbility = info?.magicAbility ? CofCharacterCreation.#abilityShort(info.magicAbility) : ""
    context.magicWarning = info?.magicAbility && draft.abilities[info.magicAbility] !== null && (derived.final[info.magicAbility] ?? 0) < 1
    context.boundsMax = signed(derived.bounds.max)
    context.scale = CREATION.ABILITY_SCALE.map((entry) => ({ value: signed(entry.value), label: entry.label }))
  }

  /** Étape Voies. */
  #preparePathsStep(context) {
    const draft = this._draft
    context.profilePaths = this.#profilePaths.map((path) => ({
      ...path,
      selected: draft.profilePaths.includes(path.uuid),
      disabled: !draft.profilePaths.includes(path.uuid) && draft.profilePaths.length >= 2,
    }))
    context.peoplePath = this.#peoplePath
    context.magePath = this.#magePath
    context.rank2Options = this.#rank2Options().map((option) => ({ ...option, checked: option.uuid === draft.rank2 }))
    context.selectedCount = draft.profilePaths.length
  }

  /** Étape Équipement. */
  #prepareEquipmentStep(context) {
    context.equipment = this.#equipment.map((item, index) => ({
      index,
      uuid: item.uuid,
      name: item.name,
      img: item.img,
      fixed: item.uuid === CREATION.ADVENTURER_BAG_UUID,
      excluded: this._draft.excluded.includes(index),
    }))
    context.extras = this.#extras.map((item) => ({ uuid: item.uuid, name: item.name, img: item.img }))
    context.maxDefenseArmor = this.#profile?.system.maxDefenseArmor ?? null
    context.purseFormula = CREATION.PURSE.formula
  }

  /** Étape Touche finale. */
  #prepareIdentityStep(context) {
    const derived = this.#derived
    const native = this.#nativeLanguages()
    const slug = this.#profile?.system.slug ?? ""
    context.peopleInfo = this.#peopleInfo
    context.nativeLanguages = native.map((id) => CREATION.LANGUAGES[id]?.label ?? id)
    context.languages = Object.values(CREATION.LANGUAGES)
      .filter((language) => !native.includes(language.id))
      .map((language) => {
        const cost = Rules.languageCost(language, slug)
        const checked = this._draft.languages.includes(language.id)
        return { ...language, cost, checked, disabled: !checked && derived.languageSpent + cost > derived.languageBudget }
      })
    context.literacy = derived.int < 0 ? "COFBASE.creation.identity.cannotRead" : derived.int === 0 ? "COFBASE.creation.identity.readsHaltingly" : ""
    context.finalTouchFields = Object.keys(CREATION.FINAL_TOUCH_TABLES).map((field) => ({
      field,
      value: this._draft[field],
      label: `COFBASE.creation.identity.${field}`,
    }))
  }

  /** Étape Récapitulatif. */
  #prepareSummaryStep(context) {
    const derived = this.#derived
    const signed = CofCharacterCreation.#signed
    context.summaryAbilities = CREATION.ABILITY_IDS.map((id) => ({
      short: CofCharacterCreation.#abilityShort(id),
      value: derived.final[id] === null ? "–" : signed(derived.final[id]),
    }))
    context.adjustments = this.#people ? this.#adjustmentsLabel() : ""
    context.hasChoiceAdjustments = !derived.choicesComplete
    context.preview = {
      ...derived.preview,
      melee: signed(derived.preview.melee),
      ranged: signed(derived.preview.ranged),
      magic: signed(derived.preview.magic),
    }
    context.learned = derived.learned
    const paths = this.#profilePaths.filter((path) => this._draft.profilePaths.includes(path.uuid)).map((path) => path.name)
    if (this.#peoplePath) paths.push(this.#peoplePath.name)
    if (this._draft.magePath && this.#magePath) paths.push(this.#magePath.name)
    context.paths = paths
    context.equipment = [...this.#equipment.filter((item, index) => !this._draft.excluded.includes(index)), ...this.#extras].map((item) => item.name)
    context.languagesLabel = [...this.#nativeLanguages(), ...this._draft.languages].map((id) => game.i18n.localize(CREATION.LANGUAGES[id]?.label ?? id)).join(", ")
  }

  /**
   * Le dépôt d'objets est branché une seule fois : la fenêtre survit à ses rendus.
   * @inheritDoc
   */
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options)
    new DragDrop.implementation({
      dropSelector: ".creation-content",
      permissions: { drop: () => true },
      callbacks: { drop: this.#onDrop.bind(this) },
    }).bind(this.element)
  }

  /* -------------------------------------------- */
  /*  Formulaire et actions                       */
  /* -------------------------------------------- */

  /**
   * Recopie le formulaire dans le brouillon. Les champs sont nommés d'après leur chemin dans le
   * brouillon (`abilities.agi`, `purse`…).
   * @this {CofCharacterCreation}
   */
  static async #onChangeForm(event, form, formData) {
    if (this.readOnly) return
    const data = foundry.utils.expandObject(formData.object)
    // Changer de série efface l'affectation : les valeurs de l'ancienne n'ont plus de sens.
    if (data.series !== undefined && data.series !== this._draft.series) {
      data.abilities = Object.fromEntries(CREATION.ABILITY_IDS.map((id) => [id, null]))
    }
    if (data.abilities) {
      for (const [id, value] of Object.entries(data.abilities)) data.abilities[id] = value === "" || value === null ? null : Number(value)
    }
    if (data.purse !== undefined) data.purse = data.purse === "" || data.purse === null ? null : Math.max(0, Math.trunc(Number(data.purse)))
    foundry.utils.mergeObject(this._draft, data)
    this._draft.series ??= ""
    this._draft.rank2 ??= ""
    this.render()
  }

  /** Choisit un profil. */
  static #onChooseProfile(event, target) {
    if (this._draft.profile === target.dataset.uuid) return
    this._draft.profile = target.dataset.uuid
    this._draft.profilePaths = []
    this._draft.excluded = []
    this.render()
  }

  /** Choisit un peuple. */
  static #onChoosePeople(event, target) {
    if (this._draft.people !== target.dataset.uuid) this._draft.peopleChoices = {}
    this._draft.people = target.dataset.uuid
    this.render()
  }

  /** Méthode rapide (p. 28) : série Expert, trois plus fortes valeurs dans les caractéristiques clés. */
  static #onQuickMethod() {
    const info = this.#profileInfo
    if (!info) return ui.notifications.warn("COFBASE.creation.missing.profile", { localize: true })
    this._draft.series = CREATION.QUICK_METHOD_SERIES
    const series = CREATION.ABILITY_SERIES[CREATION.QUICK_METHOD_SERIES].values
    this._draft.abilities = Rules.quickAssignment(series, info.keyAbilities, CREATION.ABILITY_IDS)
    this.render()
  }

  /** Efface l'affectation des caractéristiques. */
  static #onClearAbilities() {
    this._draft.abilities = Object.fromEntries(CREATION.ABILITY_IDS.map((id) => [id, null]))
    this.render()
  }

  /** Coche ou décoche une voie de profil, deux au plus. */
  static #onToggleProfilePath(event, target) {
    const uuid = target.dataset.uuid
    const paths = this._draft.profilePaths
    if (paths.includes(uuid)) this._draft.profilePaths = paths.filter((entry) => entry !== uuid)
    else if (paths.length < 2) paths.push(uuid)
    this.render()
  }

  /** Retire ou rend un objet de l'équipement du profil. */
  static #onToggleExcluded(event, target) {
    const index = Number(target.dataset.index)
    const excluded = this._draft.excluded
    this._draft.excluded = excluded.includes(index) ? excluded.filter((entry) => entry !== index) : [...excluded, index]
    this.render()
  }

  /** Retire un objet ajouté. */
  static #onRemoveExtra(event, target) {
    this._draft.extras = this._draft.extras.filter((uuid) => uuid !== target.dataset.uuid)
    this.render()
  }

  /** Lance la bourse du sac d'aventurier (2d6 pa). */
  static async #onRollPurse() {
    const roll = await new Roll(CREATION.PURSE.formula).evaluate()
    this._draft.purse = roll.total
    this.render()
  }

  /** Tire dans la table de la touche finale correspondant au champ. */
  static async #onRollTable(event, target) {
    const field = target.dataset.field
    const table = await fromUuid(CREATION.FINAL_TOUCH_TABLES[field])
    if (!table) return ui.notifications.warn("COFBASE.creation.identity.tableMissing", { localize: true })
    const { results } = await table.roll()
    const result = results[0]
    if (!result) return
    const text = result.name || result.description || ""
    this._draft[field] = text.replace(/<[^>]+>/g, "").trim()
    this.render()
  }

  /** Coche ou décoche une langue, dans la limite du budget. */
  static #onToggleLanguage(event, target) {
    const id = target.dataset.language
    const languages = this._draft.languages
    if (languages.includes(id)) {
      this._draft.languages = languages.filter((entry) => entry !== id)
    } else {
      const cost = Rules.languageCost(CREATION.LANGUAGES[id], this.#profile?.system.slug ?? "")
      if (this.#derived.languageSpent + cost > this.#derived.languageBudget) return ui.notifications.warn("COFBASE.creation.missing.languages", { localize: true })
      languages.push(id)
    }
    this.render()
  }

  /** Ouvre la fiche d'un objet (profil, voie, capacité, équipement). */
  static async #onOpenItem(event, target) {
    const item = await fromUuid(target.dataset.uuid)
    item?.sheet.render(true)
  }

  /**
   * Accepte un profil, un peuple, ou un objet d'équipement en plus (avec l'accord du MJ).
   * @param {DragEvent} event
   */
  async #onDrop(event) {
    if (this.readOnly) return
    const data = TextEditor.implementation.getDragEventData(event)
    if (data.type !== "Item") return
    const item = await Item.implementation.fromDropData(data)
    if (!item) return
    if (item.type === "profile") {
      this._draft.profile = item.uuid
      this._draft.profilePaths = []
      this._draft.excluded = []
    } else if (item.type === "feature" && item.system.subtype === "people") {
      this._draft.people = item.uuid
      this._draft.peopleChoices = {}
    } else if (item.type === "equipment" || item.type === "container") {
      this.#documentCache.set(item.uuid, item)
      this._draft.extras.push(item.uuid)
    } else return
    this.render()
  }

  /* -------------------------------------------- */
  /*  Demandes au MJ                              */
  /* -------------------------------------------- */

  /** Envoie la saisie au MJ, faute de pouvoir créer l'acteur soi-même. */
  static async #onSendRequest(event, target) {
    if (this.readOnly || !(await this._confirmReady()) || this.readOnly) return
    target.disabled = true
    try {
      await Requests.sendRequest(this._draft)
    } catch (error) {
      console.error("COF Livre des règles | Envoi de la demande de création impossible", error)
      ui.notifications.error("COFBASE.creation.request.sendFailed", { localize: true })
      return this.render()
    }
    // La demande est enregistrée dans le monde : le brouillon du navigateur n'a plus lieu d'être.
    Requests.setLocalDraft(null)
    await Requests.clearProgress()
    ui.notifications.info("COFBASE.creation.request.sent", { localize: true })
    this.#loaded = false
    this.render()
  }

  /** Reprend une demande en attente pour la modifier. */
  static async #onWithdrawRequest() {
    if (this.#mode !== "pending") return
    // Le brouillon est mis à l'abri avant d'effacer la demande.
    const saved = { draft: this._draft, ...this._position }
    Requests.setLocalDraft(saved)
    Requests.shareProgress(saved)
    await Requests.flushProgress()
    await Requests.clearRequest(game.user)
    this.#loaded = false
    this.render()
  }

  /** Renvoie la demande au joueur, avec un mot. */
  static async #onReturnRequest() {
    if (this.#mode !== "review") return
    const message = await foundry.applications.api.DialogV2.prompt({
      classes: ["cof-return-dialog"],
      position: { width: 520 },
      window: { title: game.i18n.localize("COFBASE.creation.request.return") },
      content: `<label>${game.i18n.localize("COFBASE.creation.request.returnLabel")}<textarea name="message" rows="7" autofocus></textarea></label>`,
      ok: {
        label: game.i18n.localize("COFBASE.creation.request.return"),
        callback: (event, button) => button.form.elements.message.value.trim(),
      },
      rejectClose: false,
    })
    if (typeof message !== "string" || !this.#isStillPending()) return
    await Requests.returnRequest(this.#reviewed, message)
  }

  /** La demande relue est-elle toujours en attente ? Le joueur a pu la retirer, un autre MJ la traiter. */
  #isStillPending() {
    if (Requests.getRequest(this.#reviewed)?.status === Requests.REQUEST_STATUS.pending) return true
    ui.notifications.warn("COFBASE.creation.request.gone", { localize: true })
    return false
  }

  /** @override */
  async _confirmReady() {
    if (this.#mode === "pending" || this.#mode === "watch") return false
    if (!(await super._confirmReady())) return false
    return this.#mode !== "review" || this.#isStillPending()
  }

  /** Le personnage validé par le MJ appartient au joueur. @override */
  _actorData() {
    const data = super._actorData()
    if (this.#reviewed) data.ownership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE, [this.#reviewed.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER }
    return data
  }

  /** La saisie enregistrée n'est effacée qu'une fois le personnage créé. @override */
  async _afterSuccess(actor) {
    if (!this.#reviewed) {
      Requests.setLocalDraft(null)
      await Requests.clearProgress()
      await Requests.clearRequest(game.user)
      if (!game.user.isGM) await this.#notifyGM(actor)
      return
    }
    this.#approving = true
    await Requests.clearRequest(this.#reviewed)
    if (!this.#reviewed.character) await this.#reviewed.update({ character: actor.id })
  }

  /** Prévient les MJ, dans le tchat, qu'un joueur a créé son personnage : le message les attend s'ils sont absents. */
  async #notifyGM(actor) {
    const choices = [this.#profile?.name, this.#people?.name].filter(Boolean).join(", ")
    const content = game.i18n.format("COFBASE.creation.createdMessage", { user: foundry.utils.escapeHTML(game.user.name), actor: `@UUID[${actor.uuid}]` })
    await ChatMessage.implementation.create({
      content: `<p>${content}</p>${choices ? `<p>${foundry.utils.escapeHTML(choices)}</p>` : ""}`,
      whisper: game.users.filter((user) => user.isGM).map((user) => user.id),
    })
  }

  /** La dernière modification part sans attendre quand le joueur ferme la fenêtre. @override */
  _onClose(options) {
    super._onClose(options)
    if (!this.readOnly) Requests.flushProgress()
  }

  /** @override */
  async _afterReset() {
    this.#returnedMessage = ""
    await Requests.clearRequest(game.user)
  }

  /* -------------------------------------------- */
  /*  Création                                    */
  /* -------------------------------------------- */

  /**
   * Le peuple, ses ajustements au choix déjà tranchés : `addFeature` n'ouvre sa fenêtre que s'il en reste.
   * @returns {Item}
   */
  #peopleWithChoices() {
    if (!this.#derived.groups.length || !this.#derived.choicesComplete) return this.#people
    const chosen = Object.values(this._draft.peopleChoices)
    const modifiers = this.#people
      .toObject()
      .system.modifiers.filter((modifier, index) => !(modifier.choiceGroup > 0) || chosen.includes(index))
      .map((modifier) => ({ ...modifier, choiceGroup: 0 }))
    return this.#people.clone({ system: { modifiers } })
  }

  /** @override */
  _actorSystemData() {
    const draft = this._draft
    const abilities = Object.fromEntries(CREATION.ABILITY_IDS.map((id) => [id, { base: draft.abilities[id] ?? 0 }]))
    const languages = [...this.#nativeLanguages(), ...draft.languages].map((id) => game.i18n.localize(CREATION.LANGUAGES[id]?.label ?? id))
    if (draft.talent.trim()) languages.push(game.i18n.format("COFBASE.creation.identity.talentLanguage", { talent: draft.talent.trim() }))
    return {
      abilities,
      details: {
        languages,
        appearance: { public: this.#appearanceHtml() },
        biography: { public: this.#biographyHtml(), private: this.#secretsHtml() },
      },
      wealth: { [CREATION.PURSE.currency]: { value: draft.purse ?? 0 } },
    }
  }

  /** Échappe un texte saisi et garde ses retours à la ligne. */
  static #paragraph(text) {
    return foundry.utils
      .escapeHTML(text.trim())
      .split(/\n+/)
      .map((line) => `<p>${line}</p>`)
      .join("")
  }

  /** Une liste « libellé : valeur » des champs remplis. */
  static #definitionList(entries) {
    const items = entries
      .filter(([, value]) => value?.trim())
      .map(([label, value]) => `<li><strong>${game.i18n.localize(label)}</strong> : ${foundry.utils.escapeHTML(value.trim())}</li>`)
    return items.length ? `<ul>${items.join("")}</ul>` : ""
  }

  #appearanceHtml() {
    const draft = this._draft
    const list = CofCharacterCreation.#definitionList([
      ["COFBASE.creation.identity.age", draft.age],
      ["COFBASE.creation.identity.height", draft.height],
      ["COFBASE.creation.identity.weight", draft.weight],
    ])
    return list + (draft.appearance.trim() ? CofCharacterCreation.#paragraph(draft.appearance) : "")
  }

  #biographyHtml() {
    const draft = this._draft
    const list = CofCharacterCreation.#definitionList([
      ["COFBASE.creation.identity.ideal", draft.ideal],
      ["COFBASE.creation.identity.flaw", draft.flaw],
      ["COFBASE.creation.identity.origin", draft.origin],
      ["COFBASE.creation.identity.talent", draft.talent],
    ])
    return list + (draft.history.trim() ? CofCharacterCreation.#paragraph(draft.history) : "")
  }

  /** Les secrets intimes, dans la biographie privée. */
  #secretsHtml() {
    const draft = this._draft
    return CofCharacterCreation.#definitionList([
      ["COFBASE.creation.identity.secret1", draft.secret1],
      ["COFBASE.creation.identity.secret2", draft.secret2],
    ])
  }

  /**
   * Embarque profil, équipement, peuple et voies par les méthodes du glisser-déposer, apprend les
   * capacités choisies puis remplit les réserves.
   * @param {Actor} actor
   * @override
   */
  async _afterCreate(actor) {
    const draft = this._draft
    const { parseUuid } = foundry.utils

    // Profil : ses cinq voies (non apprises) et son équipement de départ, comme un dépôt sur la fiche.
    let profile = null
    if (this.#profile) {
      // La notification « Le profil a été créé. » est inutile ici : l'assistant annonce la création du personnage à la fin.
      const profileUuid = await actor.addProfile(this.#profile, { notify: false })
      profile = typeof profileUuid === "string" ? actor.items.get(parseUuid(profileUuid).id) : null
      if (!profile) throw new Error("addProfile n'a pas créé le profil")
      if (draft.excluded.length) await this.#removeExcluded(actor, profile)
    }

    // Objets en plus, accordés par le MJ.
    for (const item of this.#extras) {
      if (item.type === "container") await actor.addContainer(item)
      else await actor.addEquipment(item)
    }

    // Peuple, avec les ajustements choisis, puis sa voie.
    let peopleFeature = null
    if (this.#people) {
      await actor.addFeature(this.#peopleWithChoices())
      peopleFeature = actor.people[0] ?? null
      if (!peopleFeature) ui.notifications.warn("COFBASE.creation.peopleNotAdded", { localize: true })
    }

    // Voie du mage, à la place de la voie de peuple (dont le rang 1 reste acquis, p. 29).
    let magePathUuid = null
    if (draft.magePath && this.#magePath) magePathUuid = await actor.addPath(this.#magePath.item)

    // Correspondance voie source → voie embarquée : `addProfile` et `addFeature` embarquent les voies
    // dans l'ordre de leur liste, en sautant les références orphelines, comme `#profilePaths`.
    const embedded = new Map()
    this.#profilePaths.forEach((path, index) => {
      const uuid = profile?.system.paths[index]
      if (uuid) embedded.set(path.uuid, uuid)
    })
    if (this.#peoplePath && peopleFeature?.system.paths[0]) embedded.set(this.#peoplePath.uuid, peopleFeature.system.paths[0])
    if (this.#magePath && magePathUuid) embedded.set(this.#magePath.uuid, magePathUuid)

    // Ce qui est appris au niveau 1 ouvre l'historique du personnage. `start` : rangs 1 du profil, qu'on ne pourra pas oublier (p. 43).
    const learned = []
    const learn = async (sourcePathUuid, rank, { free = false, start = false } = {}) => {
      const pathUuid = embedded.get(sourcePathUuid)
      const path = pathUuid ? actor.items.get(parseUuid(pathUuid).id) : null
      if (!path) return
      const capacity = path.system.capacities.map((uuid) => actor.items.get(parseUuid(uuid).id)).find((item) => item?.system.rank === rank)
      if (!capacity) return
      if (free) await capacity.update({ "system.cost": 0 })
      if (!capacity.system.learned) await actor.toggleCapacityLearned(capacity.id, true)
      if (capacity.system.learned) learned.push(snapshotCapacity(capacity, { start }))
    }

    for (const uuid of draft.profilePaths) await learn(uuid, 1, { start: true })
    // Avec la Voie du mage, le rang 1 de la voie de peuple est offert : il ne coûte pas de point de capacité (p. 29-30).
    if (this.#peoplePath) await learn(this.#peoplePath.uuid, 1, { free: !!magePathUuid })
    if (magePathUuid) await learn(this.#magePath.uuid, 1)
    if (draft.rank2) await learn(draft.rank2, 2)

    // Le système calcule les maximums mais laisse les valeurs courantes à zéro.
    const { attributes, resources } = actor.system
    await actor.update({
      "system.attributes.hp.value": attributes.hp.max,
      "system.resources.fortune.value": resources.fortune.max,
      "system.resources.mana.value": resources.mana.max,
      "system.resources.recovery.value": resources.recovery.max,
      [`flags.${MODULE_ID}.${FLAGS.history}`]: withLevelEntry(actor, { level: 1, profile: snapshotItem(profile), people: snapshotItem(peopleFeature), learned, forgotten: [] }),
    })
  }

  /**
   * Retire l'équipement de départ écarté par le joueur. `addProfile` a noté, dans l'ordre de la
   * liste du profil, l'objet créé pour chaque entrée ; deux entrées empilées (dagues, javelots)
   * partagent le même objet, dont la quantité est alors diminuée de celle de l'entrée écartée (20 pour
   * un carquois de flèches).
   * @param {Actor} actor
   * @param {Item} profile Le profil embarqué.
   */
  async #removeExcluded(actor, profile) {
    const created = profile.system.equipment
    const units = new Map()
    for (const index of this._draft.excluded) {
      const uuid = created[index]
      if (uuid) units.set(uuid, (units.get(uuid) ?? 0) + (this.#equipment[index]?.system.quantity?.current ?? 1))
    }
    const removed = new Set()
    for (const [uuid, count] of units) {
      const item = actor.items.get(foundry.utils.parseUuid(uuid).id)
      if (!item) continue
      const quantity = item.system.quantity?.current ?? 1
      if (item.type === "equipment" && quantity > count) {
        await item.update({ "system.quantity.current": quantity - count })
      } else {
        if (item.type === "container") await actor.deleteContainer(item.uuid)
        else await actor.deleteEmbeddedDocuments("Item", [item.id])
        removed.add(uuid)
      }
    }
    if (removed.size) await profile.update({ "system.equipment": created.filter((uuid) => !removed.has(uuid)) })
  }
}

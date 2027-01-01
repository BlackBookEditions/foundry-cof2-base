import { MODULE_PATH } from "../config/creation.mjs"

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api

/**
 * Socle d'un assistant de création, repris de celui de Chiens de guerre : une suite d'étapes, un
 * brouillon que rien n'écrit dans le monde avant le dernier bouton, puis la création de l'acteur.
 *
 * La base tient la navigation (étape courante, étape la plus avancée atteinte), le bandeau de
 * progression, le portrait, la remise à zéro et le squelette de la création. Un assistant déclare
 * ses étapes (`steps`), le dossier de leurs gabarits (`STEP_TEMPLATES`), le préfixe de ses textes
 * (`I18N`) et le type d'acteur produit (`ACTOR_TYPE`), puis fournit :
 * - `_blankDraft()` : le brouillon vierge, qui porte au moins `name` et `img` ;
 * - `_prepareDraft()` : ce qui doit être recalculé avant chaque rendu ;
 * - `_stepStatus(index)` : `{ complete, message }` pour une étape ;
 * - `_actorSystemData()` : les données `system` de l'acteur à créer ;
 * - `_afterCreate(actor)` : ce qui s'embarque une fois l'acteur créé, facultatif ;
 * - `_afterSuccess(actor)` et `_afterReset()` : ce qui suit une création réussie ou une remise à zéro, facultatifs.
 */
export default class CofCreationWizard extends HandlebarsApplicationMixin(ApplicationV2) {
  /** @override */
  static DEFAULT_OPTIONS = {
    tag: "form",
    position: { width: 1060, height: 800 },
    window: { resizable: true, contentClasses: ["creation-content"] },
    form: { submitOnChange: true, closeOnSubmit: false },
    actions: {
      goToStep: CofCreationWizard.#onGoToStep,
      previousStep: CofCreationWizard.#onPreviousStep,
      nextStep: CofCreationWizard.#onNextStep,
      pickImage: CofCreationWizard.#onPickImage,
      create: CofCreationWizard.#onCreate,
      reset: CofCreationWizard.#onReset,
    },
  }

  /** @override */
  static PARTS = {
    steps: { template: `${MODULE_PATH}/templates/creation/steps.hbs` },
    body: { template: `${MODULE_PATH}/templates/creation/step-profil.hbs`, scrollable: [""] },
    footer: { template: `${MODULE_PATH}/templates/creation/footer.hbs` },
  }

  /** Le dossier des gabarits d'étape, `step-<id>.hbs`. */
  static STEP_TEMPLATES = ""

  /** Le préfixe des textes de l'assistant. */
  static I18N = ""

  /** Le type d'acteur créé. */
  static ACTOR_TYPE = ""

  /** Index de l'étape affichée, à partir de 0. */
  #step = 0

  /** Index de l'étape la plus avancée atteinte : les pastilles au-delà restent inertes. */
  #maxStep = 0

  /** Id de l'étape du dernier rendu : sa position de défilement ne se garde que si l'étape ne change pas. */
  #renderedStep = null

  /** Empêche deux clics de créer deux acteurs. */
  #creating = false

  /**
   * La saisie du joueur, et elle seule.
   * @type {Object}
   */
  _draft = this._blankDraft()

  /**
   * Les étapes de l'assistant, dans l'ordre.
   * @type {{id: string, label: string, template?: string}[]}
   * @abstract
   */
  get steps() {
    return []
  }

  /** L'étape courante. */
  get currentStep() {
    return this.steps[this.#step]
  }

  /** La position dans l'assistant. */
  get _position() {
    return { step: this.#step, maxStep: this.#maxStep }
  }

  /** Une position hors bornes (brouillon enregistré par une autre version) est ramenée dans la liste des étapes. */
  set _position({ step, maxStep }) {
    const clamp = (value) => Math.clamp(Math.trunc(Number(value)) || 0, 0, this.steps.length - 1)
    this.#maxStep = clamp(maxStep)
    this.#step = Math.min(clamp(step), this.#maxStep)
  }

  /**
   * Un brouillon vierge.
   * @returns {{name: string, img: string}}
   * @abstract
   */
  _blankDraft() {
    throw new Error(`${this.constructor.name} doit définir _blankDraft`)
  }

  /**
   * Ouvre l'assistant, ou ramène au premier plan celui qui l'est déjà.
   * @returns {Promise<CofCreationWizard>}
   */
  static async open() {
    const existing = foundry.applications.instances.get(this.DEFAULT_OPTIONS.id)
    if (existing) {
      existing.bringToFront()
      return existing
    }
    return new this().render({ force: true })
  }

  // #region Rendu

  /** @override */
  _configureRenderParts(options) {
    const parts = super._configureRenderParts(options)
    // Une seule zone de contenu, dont le gabarit suit l'étape courante. Une étape ajoutée par un
    // autre module apporte son propre gabarit.
    const step = this.currentStep
    parts.body.template = step.template ?? `${this.constructor.STEP_TEMPLATES}/step-${step.id}.hbs`
    // Une nouvelle étape s'ouvre en haut de page.
    if (step.id !== this.#renderedStep) parts.body.scrollable = []
    this.#renderedStep = step.id
    return parts
  }

  /**
   * Recalcule ce qui dépend du brouillon, avant que le statut des étapes ne soit lu.
   * @returns {Promise<void>}
   */
  async _prepareDraft() {}

  /**
   * L'état d'une étape.
   * @param {number} index
   * @returns {{complete: boolean, message?: string}}
   * @abstract
   */
  _stepStatus(index) {
    throw new Error(`${this.constructor.name} doit définir _stepStatus`)
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options)
    await this._prepareDraft()

    const steps = this.steps
    const i18n = this.constructor.I18N
    const statuses = steps.map((step, index) => this._stepStatus(index))

    // Une étape n'est achevée que si elle a été atteinte : sans cela, une étape sans saisie
    // obligatoire gonflerait la progression dès l'ouverture.
    const reached = steps.map((step, index) => index <= this.#maxStep)
    const achieved = statuses.map((status, index) => status.complete && reached[index])
    const completedCount = achieved.filter(Boolean).length

    return Object.assign(context, {
      draft: this._draft,
      step: this.currentStep,
      stepIndex: this.#step,
      stepNumber: this.#step + 1,
      stepCount: steps.length,
      isFirstStep: this.#step === 0,
      isLastStep: this.#step === steps.length - 1,
      status: statuses[this.#step],
      steps: steps.map((step, index) => ({
        ...step,
        index,
        number: index + 1,
        active: index === this.#step,
        reachable: reached[index],
        complete: achieved[index],
      })),
      completedCount,
      progress: Math.round((completedCount / steps.length) * 100),
      incompleteSteps: steps.filter((step, index) => !statuses[index].complete),
      creating: this.#creating,
      creationLabels: Object.fromEntries(["progress", "stepComplete", "previous", "next", "create", "reset", "resetTooltip"].map((key) => [key, `${i18n}.${key}`])),
    })
  }

  // #endregion

  // #region Création

  /**
   * Les données `system` de l'acteur à créer, à partir du brouillon.
   * @returns {Object}
   * @abstract
   */
  _actorSystemData() {
    throw new Error(`${this.constructor.name} doit définir _actorSystemData`)
  }

  /**
   * Ce qui s'embarque une fois l'acteur créé. Une erreur levée ici fait supprimer l'acteur partiel.
   * @param {Actor} actor
   * @returns {Promise<void>}
   */
  async _afterCreate(actor) {}

  /** Données de l'acteur à créer. Un assistant peut y ajouter un propriétaire. */
  _actorData() {
    return { name: this._draft.name.trim(), type: this.constructor.ACTOR_TYPE, img: this._draft.img, system: this._actorSystemData() }
  }

  /**
   * Ce qui suit une création réussie. Une erreur levée ici ne supprime pas l'acteur.
   * @param {Actor} actor
   * @returns {Promise<void>}
   */
  async _afterSuccess(actor) {}

  /** Ce qui suit une remise à zéro. */
  async _afterReset() {}

  /**
   * Le brouillon peut-il partir ? Un nom est exigé ; une étape laissée en plan ne l'interdit pas, on
   * prévient et le joueur tranche.
   * @returns {Promise<boolean>}
   */
  async _confirmReady() {
    const i18n = this.constructor.I18N
    const steps = this.steps
    if (!this._draft.name.trim()) {
      ui.notifications.warn(`${i18n}.missing.name`, { localize: true })
      this.#step = steps.findIndex((step) => step.id === "identite")
      if (this.#step < 0) this.#step = steps.length - 1
      this.render()
      return false
    }
    const incomplete = steps.filter((step, index) => !this._stepStatus(index).complete)
    if (!incomplete.length) return true
    const list = incomplete.map((step) => `<li>${game.i18n.localize(step.label)}</li>`).join("")
    return !!(await foundry.applications.api.DialogV2.confirm({
      window: { title: game.i18n.localize(`${i18n}.incompleteTitle`) },
      content: `<p>${game.i18n.localize(`${i18n}.incompleteContent`)}</p><ul>${list}</ul>`,
    }))
  }

  // #endregion

  // #region Actions

  /**
   * Va directement à une étape déjà atteinte, depuis le bandeau.
   * @param {PointerEvent} event
   * @param {HTMLElement} target Porte `data-step`.
   */
  static #onGoToStep(event, target) {
    const index = parseInt(target.dataset.step)
    if (isNaN(index) || index > this.#maxStep) return
    this.#step = index
    this.render()
  }

  /** Revient à l'étape précédente. */
  static #onPreviousStep() {
    if (this.#step === 0) return
    this.#step -= 1
    this.render()
  }

  /** Passe à l'étape suivante. Une étape incomplète ne bloque pas : elle reste signalée. */
  static #onNextStep() {
    if (this.#step >= this.steps.length - 1) return
    this.#step += 1
    this.#maxStep = Math.max(this.#maxStep, this.#step)
    this.render()
  }

  /** Choisit le portrait. */
  static async #onPickImage() {
    const picker = new foundry.applications.apps.FilePicker.implementation({
      current: this._draft.img,
      type: "image",
      callback: (path) => {
        this._draft.img = path
        this.render()
      },
      top: this.position.top + 40,
      left: this.position.left + 10,
    })
    return picker.browse()
  }

  /** Repart d'un brouillon vierge, après confirmation. */
  static async #onReset() {
    const i18n = this.constructor.I18N
    const confirmed = await foundry.applications.api.DialogV2.confirm({
      window: { title: game.i18n.localize(`${i18n}.resetTitle`) },
      content: `<p>${game.i18n.localize(`${i18n}.resetContent`)}</p>`,
    })
    if (!confirmed) return
    this._draft = this._blankDraft()
    this.#step = 0
    this.#maxStep = 0
    await this._afterReset()
    this.render()
  }

  /**
   * Crée l'acteur. Un échec en cours de route supprime l'acteur à moitié créé.
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static async #onCreate(event, target) {
    if (this.#creating) return
    const { I18N: i18n, ACTOR_TYPE: type } = this.constructor
    if (!Actor.implementation.canUserCreate(game.user)) {
      ui.notifications.warn(`${i18n}.cannotCreate`, { localize: true })
      return
    }
    if (!(await this._confirmReady()) || this.#creating) return

    this.#creating = true
    target.disabled = true
    let actor = null
    let completed = false
    try {
      actor = await Actor.implementation.create(this._actorData())
      if (!actor) throw new Error("Actor.implementation.create n'a retourné aucun document")
      await this._afterCreate(actor)
      completed = true
    } catch (error) {
      console.error(`COF Livre des règles | Création impossible (${type})`, error)
      let removed = !actor
      if (actor) {
        try {
          await actor.delete()
          removed = true
        } catch (cleanupError) {
          console.error(`COF Livre des règles | Suppression de l'acteur partiel impossible (${type})`, cleanupError)
        }
      }
      if (removed) ui.notifications.error(`${i18n}.createFailed`, { localize: true })
      else ui.notifications.error(game.i18n.format(`${i18n}.createFailedPartial`, { name: actor.name }))
    } finally {
      this.#creating = false
      if (!completed) this.render()
    }
    if (!completed) return

    ui.notifications.info(game.i18n.format(`${i18n}.created`, { name: actor.name }))
    try {
      await this._afterSuccess(actor)
    } catch (error) {
      console.error(`COF Livre des règles | Suites de la création incomplètes (${type})`, error)
    }
    await this.close()
    actor.sheet.render(true)
  }

  // #endregion
}

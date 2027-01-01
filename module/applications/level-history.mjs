import { MODULE_PATH } from "../config/creation.mjs"
import { ORPHAN_CHOICES } from "../config/levelup.mjs"
import { getLevelHistory } from "../helpers/level-history.mjs"
import { fullHistory } from "../helpers/levelup-rules.mjs"

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api

/** L'historique des niveaux d'un personnage : les choix faits à chaque niveau, depuis le premier. Réservé au MJ. */
export default class CofLevelHistory extends HandlebarsApplicationMixin(ApplicationV2) {
  /** @override */
  static DEFAULT_OPTIONS = {
    id: "cof2-base-level-history-{id}",
    classes: ["cof-base", "cof-creation", "cof-level-history"],
    position: { width: 620, height: 700 },
    window: { icon: "fa-solid fa-clock-rotate-left", resizable: true },
  }

  /** @override */
  static PARTS = {
    body: { template: `${MODULE_PATH}/templates/levelup/history.hbs`, scrollable: [""] },
  }

  /** @param {{actor: Actor}} options */
  constructor({ actor, ...options }) {
    super(options)
    this.actor = actor
  }

  /** @type {Actor} */
  actor

  /** @override */
  _initializeApplicationOptions(options) {
    options = super._initializeApplicationOptions(options)
    options.uniqueId = options.actorId
    return options
  }

  /** @override */
  get title() {
    return game.i18n.format("COFBASE.levelup.history.title", { name: this.actor.name })
  }

  /** Ouvre l'historique d'un personnage, ou ramène au premier plan celui qui l'est déjà. */
  static async open(actor) {
    if (!game.user.isGM) return ui.notifications.warn("COFBASE.levelup.history.gmOnly", { localize: true })
    const existing = foundry.applications.instances.get(`cof2-base-level-history-${actor.uuid.replaceAll(".", "-")}`)
    if (existing) {
      existing.bringToFront()
      return existing
    }
    return new this({ actor, actorId: actor.uuid.replaceAll(".", "-") }).render({ force: true })
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options)
    const date = new Intl.DateTimeFormat(game.i18n.lang, { dateStyle: "long" })
    context.levels = fullHistory(getLevelHistory(this.actor), this.actor.system.attributes.level)
      .map(({ level, entry }) => ({
        level,
        entry,
        date: entry?.date && !entry.reconstructed ? date.format(entry.date) : "",
        orphan: ORPHAN_CHOICES[entry?.orphan]?.label,
      }))
      .reverse()
    return context
  }

  /** @inheritDoc */
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options)
    this.actor.apps[this.id] = this
  }

  /** @inheritDoc */
  async _onRender(context, options) {
    await super._onRender(context, options)
    this.element.dataset.family = this.actor.system.profile?.system.family ?? ""
  }

  /** @inheritDoc */
  _onClose(options) {
    super._onClose(options)
    delete this.actor.apps[this.id]
  }
}

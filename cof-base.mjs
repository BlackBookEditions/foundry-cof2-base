import CofCharacterCreation from "./module/applications/character-creation.mjs"
import CofLevelHistory from "./module/applications/level-history.mjs"
import CofLevelUp from "./module/applications/level-up.mjs"
import { CREATION } from "./module/config/creation.mjs"
import { registerCreationRequests, visibleCreations } from "./module/helpers/creation-requests.mjs"

Hooks.once("init", () => {
  console.info("COF Livre des règles | Initialisation du module...")

  // Chargement des formations martiales (armes, armures, boucliers) si elles ne sont pas déjà présentes dans le système.
  if (game.system.CONST.martialTrainingsWeapons.length == 0) {
    // Mains nues
    game.system.CONST.martialTrainingsWeapons.push({ key: "unarmed", label: "COFBASE.config.martialTrainingWeapon.unarmed" })

    // Bâton
    game.system.CONST.martialTrainingsWeapons.push({ key: "staff", label: "COFBASE.config.martialTrainingWeapon.staff" })

    // Bâton ferré
    game.system.CONST.martialTrainingsWeapons.push({ key: "ironStaff", label: "COFBASE.config.martialTrainingWeapon.ironStaff" })

    // Dague
    game.system.CONST.martialTrainingsWeapons.push({ key: "dagger", label: "COFBASE.config.martialTrainingWeapon.dagger" })

    // Épée à deux mains
    game.system.CONST.martialTrainingsWeapons.push({ key: "greatSword", label: "COFBASE.config.martialTrainingWeapon.greatSword" })

    // Épée bâtarde
    game.system.CONST.martialTrainingsWeapons.push({ key: "bastardSword", label: "COFBASE.config.martialTrainingWeapon.bastardSword" })

    // Épée courte
    game.system.CONST.martialTrainingsWeapons.push({ key: "shortSword", label: "COFBASE.config.martialTrainingWeapon.shortSword" })

    // Épée longue
    game.system.CONST.martialTrainingsWeapons.push({ key: "longSword", label: "COFBASE.config.martialTrainingWeapon.longSword" })

    // Épieu
    game.system.CONST.martialTrainingsWeapons.push({ key: "spear", label: "COFBASE.config.martialTrainingWeapon.spear" })

    // Fléau
    game.system.CONST.martialTrainingsWeapons.push({ key: "flail", label: "COFBASE.config.martialTrainingWeapon.flail" })

    // Fléau à deux mains
    game.system.CONST.martialTrainingsWeapons.push({ key: "greatFlail", label: "COFBASE.config.martialTrainingWeapon.greatFlail" })

    // Gourdin
    game.system.CONST.martialTrainingsWeapons.push({ key: "club", label: "COFBASE.config.martialTrainingWeapon.club" })

    // Hache
    game.system.CONST.martialTrainingsWeapons.push({ key: "axe", label: "COFBASE.config.martialTrainingWeapon.axe" })

    // Hache à deux mains
    game.system.CONST.martialTrainingsWeapons.push({ key: "greatAxe", label: "COFBASE.config.martialTrainingWeapon.greatAxe" })

    // Lance
    game.system.CONST.martialTrainingsWeapons.push({ key: "lance", label: "COFBASE.config.martialTrainingWeapon.lance" })

    // Lance de cavalerie
    game.system.CONST.martialTrainingsWeapons.push({ key: "cavalryLance", label: "COFBASE.config.martialTrainingWeapon.cavalryLance" })

    // Marteau
    game.system.CONST.martialTrainingsWeapons.push({ key: "hammer", label: "COFBASE.config.martialTrainingWeapon.hammer" })

    // Masse
    game.system.CONST.martialTrainingsWeapons.push({ key: "mace", label: "COFBASE.config.martialTrainingWeapon.mace" })

    // Pique
    game.system.CONST.martialTrainingsWeapons.push({ key: "pike", label: "COFBASE.config.martialTrainingWeapon.pike" })

    // Rapière
    game.system.CONST.martialTrainingsWeapons.push({ key: "rapier", label: "COFBASE.config.martialTrainingWeapon.rapier" })

    // Stylet
    game.system.CONST.martialTrainingsWeapons.push({ key: "stiletto", label: "COFBASE.config.martialTrainingWeapon.stiletto" })

    // Vivelame
    game.system.CONST.martialTrainingsWeapons.push({ key: "swiftblade", label: "COFBASE.config.martialTrainingWeapon.swiftblade" })

    // Arbalète de poing
    game.system.CONST.martialTrainingsWeapons.push({ key: "handCrossbow", label: "COFBASE.config.martialTrainingWeapon.handCrossbow" })

    // Arbalète légère
    game.system.CONST.martialTrainingsWeapons.push({ key: "lightCrossbow", label: "COFBASE.config.martialTrainingWeapon.lightCrossbow" })

    // Arbalète lourde
    game.system.CONST.martialTrainingsWeapons.push({ key: "heavyCrossbow", label: "COFBASE.config.martialTrainingWeapon.heavyCrossbow" })

    // Arc court
    game.system.CONST.martialTrainingsWeapons.push({ key: "shortBow", label: "COFBASE.config.martialTrainingWeapon.shortBow" })

    // Arc long
    game.system.CONST.martialTrainingsWeapons.push({ key: "longBow", label: "COFBASE.config.martialTrainingWeapon.longBow" })

    // Couteau de lancer
    game.system.CONST.martialTrainingsWeapons.push({ key: "throwingKnife", label: "COFBASE.config.martialTrainingWeapon.throwingKnife" })

    // Dague (version jet)
    game.system.CONST.martialTrainingsWeapons.push({ key: "throwingDagger", label: "COFBASE.config.martialTrainingWeapon.throwingDagger" })

    // Fronde
    game.system.CONST.martialTrainingsWeapons.push({ key: "sling", label: "COFBASE.config.martialTrainingWeapon.sling" })

    // Hachette (version jet)
    game.system.CONST.martialTrainingsWeapons.push({ key: "throwingAxe", label: "COFBASE.config.martialTrainingWeapon.throwingAxe" })

    // Javelot
    game.system.CONST.martialTrainingsWeapons.push({ key: "javelin", label: "COFBASE.config.martialTrainingWeapon.javelin" })

    // Lance (version jet)
    game.system.CONST.martialTrainingsWeapons.push({ key: "throwingSpear", label: "COFBASE.config.martialTrainingWeapon.throwingSpear" })

    // Pétoire
    game.system.CONST.martialTrainingsWeapons.push({ key: "handCannon", label: "COFBASE.config.martialTrainingWeapon.handCannon" })

    // Mousquet
    game.system.CONST.martialTrainingsWeapons.push({ key: "musket", label: "COFBASE.config.martialTrainingWeapon.musket" })
  }

  if (game.system.CONST.martialTrainingsArmors.length == 0) {
    // Tissus matelassés, fourrures
    game.system.CONST.martialTrainingsArmors.push({ key: "paddedClothFur", label: "COFBASE.config.martialTrainingArmor.paddedClothFur" })

    // Cuir simple
    game.system.CONST.martialTrainingsArmors.push({ key: "leather", label: "COFBASE.config.martialTrainingArmor.leather" })

    // Cuir renforcé, broigne
    game.system.CONST.martialTrainingsArmors.push({ key: "studdedLeather", label: "COFBASE.config.martialTrainingArmor.studdedLeather" })

    // Chemise de mailles
    game.system.CONST.martialTrainingsArmors.push({ key: "chainShirt", label: "COFBASE.config.martialTrainingArmor.chainShirt" })

    // Cotte de mailles
    game.system.CONST.martialTrainingsArmors.push({ key: "chainMail", label: "COFBASE.config.martialTrainingArmor.chainMail" })

    // Armure de plaques
    game.system.CONST.martialTrainingsArmors.push({ key: "plateArmor", label: "COFBASE.config.martialTrainingArmor.plateArmor" })

    // Plaque complète
    game.system.CONST.martialTrainingsArmors.push({ key: "fullPlate", label: "COFBASE.config.martialTrainingArmor.fullPlate" })
  }

  if (game.system.CONST.martialTrainingsShields.length == 0) {
    // Petit bouclier
    game.system.CONST.martialTrainingsShields.push({ key: "smallShield", label: "COFBASE.config.martialTrainingShield.smallShield" })

    // Grand bouclier
    game.system.CONST.martialTrainingsShields.push({ key: "largeShield", label: "COFBASE.config.martialTrainingShield.largeShield" })
  }

  // Postures défensives : manœuvre propre à COF2, absente de COC2 et de CTH, donc portée par ce module.
  // Le statut fournit le bonus de DEF, l'entrée defenseStances le bouton de la barre d'outils des fiches.
  if (game.system.CONST.defenseStances.length === 0) {
    CONFIG.statusEffects.push(
      {
        id: "partialDef",
        name: "COFBASE.customStatus.partialDef",
        img: "systems/co2/ui/effects/partialdef.webp",
        changes: [{ key: "system.combat.def.bonuses.effects", mode: 2, value: 3 }],
        description: "COFBASE.customStatus.partialDefDescription",
      },
      {
        id: "fullDef",
        name: "COFBASE.customStatus.fullDef",
        img: "systems/co2/ui/effects/totaldef.webp",
        changes: [{ key: "system.combat.def.bonuses.effects", mode: 2, value: 5 }],
        description: "COFBASE.customStatus.fullDefDescription",
      },
    )

    game.system.CONST.defenseStances.push(
      {
        id: "partialDef",
        icon: "fa-solid fa-shield-halved",
        activateLabel: "COFBASE.customStatus.partialDefActivate",
        deactivateLabel: "COFBASE.customStatus.partialDefDeactivate",
      },
      {
        id: "fullDef",
        icon: "fa-solid fa-shield",
        activateLabel: "COFBASE.customStatus.fullDefActivate",
        deactivateLabel: "COFBASE.customStatus.fullDefDeactivate",
      },
    )
  }

  // Manœuvres de combat (p. 217-218) : le système fournit la fenêtre, le test opposé et la pose des effets, ce module la liste et ses règles.
  // `size` : la différence de taille compte (astérisque du livre). Le format est décrit par le type Maneuver de co2, dans module/helpers/maneuvers.mjs.
  if (game.system.CONST.maneuvers?.length === 0) {
    // État posé par Désarmer : un simple rappel, l'arme reste équipée
    CONFIG.statusEffects.push({
      id: "disarmed",
      name: "COFBASE.customStatus.disarmed",
      img: "icons/svg/sword.svg",
      description: "COFBASE.customStatus.disarmedDescription",
    })

    // Gêné et Distrait portent leur malus : le MJ peut aussi les poser à la main.
    // Le malus d'Acculé dépend de la FOR de l'attaquant : il est porté par l'effet de la manœuvre, l'état n'est qu'un rappel.
    CONFIG.statusEffects.push(
      {
        id: "hindered",
        name: "COFBASE.customStatus.hindered",
        img: "icons/svg/trap.svg",
        changes: ["melee", "ranged", "magic"].map((target) => ({ key: `system.combat.${target}.bonuses.effects`, mode: 2, value: -5 })),
        description: "COFBASE.customStatus.hinderedDescription",
      },
      {
        id: "distracted",
        name: "COFBASE.customStatus.distracted",
        img: "icons/svg/sound.svg",
        changes: [{ key: "system.combat.def.bonuses.effects", mode: 2, value: -5 }],
        skillModifiers: [{ target: "per", value: -10 }],
        description: "COFBASE.customStatus.distractedDescription",
      },
      {
        id: "cornered",
        name: "COFBASE.customStatus.cornered",
        img: "icons/svg/thrust.svg",
        description: "COFBASE.customStatus.corneredDescription",
      },
    )

    game.system.CONST.maneuvers.push(
      {
        id: "distract",
        label: "COFBASE.maneuver.distract",
        effectLabel: "COFBASE.maneuver.distractEffect",
        description: "COFBASE.maneuver.distractDescription",
        img: "systems/co2/ui/effects/surprised.webp",
        ability: "cha",
        effect: { statuses: ["distracted"] },
      },
      {
        id: "hinder",
        label: "COFBASE.maneuver.hinder",
        effectLabel: "COFBASE.maneuver.hinderEffect",
        description: "COFBASE.maneuver.hinderDescription",
        img: "systems/co2/ui/effects/slow.webp",
        choices: [
          { id: "slowed", label: "COFBASE.maneuver.hinderSlowed", statuses: ["slowed"] },
          { id: "attack", label: "COFBASE.maneuver.hinderAttack", statuses: ["hindered"] },
        ],
      },
      {
        id: "push",
        label: "COFBASE.maneuver.push",
        effectLabel: "COFBASE.maneuver.pushEffect",
        description: "COFBASE.maneuver.pushDescription",
        img: "icons/svg/thrust.svg",
        size: true,
        push: { ability: "for", bonus: 3, statuses: ["cornered"] },
      },
      {
        id: "grapple",
        label: "COFBASE.maneuver.grapple",
        effectLabel: "COFBASE.maneuver.grappleEffect",
        description: "COFBASE.maneuver.grappleDescription",
        img: "icons/svg/net.svg",
        modifier: -5,
        size: true,
        effect: { statuses: ["immobilized"], endLabel: "COFBASE.maneuver.release", endBy: "attacker" },
        hold: { ability: "for" },
      },
      {
        id: "disarm",
        label: "COFBASE.maneuver.disarm",
        effectLabel: "COFBASE.maneuver.disarmEffect",
        description: "COFBASE.maneuver.disarmDescription",
        img: "icons/svg/sword.svg",
        modifier: -5,
        size: true,
        effect: { statuses: ["disarmed"], lasting: true, endLabel: "COFBASE.maneuver.pickUp" },
      },
      {
        id: "blind",
        label: "COFBASE.maneuver.blind",
        effectLabel: "COFBASE.maneuver.blindEffect",
        description: "COFBASE.maneuver.blindDescription",
        img: "icons/svg/blind.svg",
        modifier: -5,
        effect: { statuses: ["blind"] },
      },
      {
        id: "overturn",
        label: "COFBASE.maneuver.overturn",
        effectLabel: "COFBASE.maneuver.overturnEffect",
        description: "COFBASE.maneuver.overturnDescription",
        img: "systems/co2/ui/effects/upsidedown.webp",
        modifier: -5,
        quadrupedModifier: -10,
        size: true,
        effect: { statuses: ["overturned"], lasting: true, endLabel: "COFBASE.maneuver.standUp" },
      },
      {
        id: "stun",
        label: "COFBASE.maneuver.stun",
        effectLabel: "COFBASE.maneuver.stunEffect",
        description: "COFBASE.maneuver.stunDescription",
        img: "icons/svg/daze.svg",
        modifier: -10,
        size: true,
        effect: { statuses: ["stun"] },
        knockout: { ability: "con", difficulty: 10, bludgeoningDifficulty: 15 },
      },
    )
  }

  // Récupération rapide et complète : règles propres à COF2, absentes de COC2 et de CTH, donc portées par ce module. 
  // La mécanique reste dans le système (CharacterData#useRecovery), qui manipule des champs du modèle, recharge les capacités et émet les hooks co2.preUseRecovery / co2.postUseRecovery.
  // Seul le déclencheur est ici : les deux boutons de la barre d'outils des fiches.
  if (game.system.CONST.restActions.length === 0) {
    game.system.CONST.restActions.push(
      {
        id: "fastRest",
        icon: "fa-solid fa-mug-saucer",
        label: "CO.ui.fastRest",
        handler: (actor) => actor.system.useRecovery(false),
      },
      {
        id: "fullRest",
        icon: "fa-solid fa-bed",
        label: "CO.ui.fullRest",
        handler: (actor) => actor.system.useRecovery(true),
      },
    )
  }

  // Objets de départ copiés sur tout nouveau personnage : Mains nues et Support sont des objets
  // de COF2, portés par les compendiums de ce module.
  if (game.system.CONST.baseItems.length === 0) {
    game.system.CONST.baseItems.push(
      "Compendium.cof2-base.cof-2-base-items.Item.bwUmODTqsTqPbRr9", // Mains nues
      "Compendium.cof2-base.cof-2-base-items.Item.0PawJrcH7daQ8RoJ", // Support
    )
  }

  // Tags d'équipement : les trois tags existants sont propres à COF2 et ne sont portés que par les
  // compendiums de ce module, c'est donc lui qui les déclare. Le système ne connaît que leurs
  // identifiants, auxquels il ne réagit que si la règle correspondante est activée.
  if (Object.keys(game.system.CONST.EQUIPMENT_TAGS).length === 0) {
    Object.assign(game.system.CONST.EQUIPMENT_TAGS, {
      dmtemporaires: { id: "dmtemporaires", label: "COFBASE.equipment.tags.dmtemporaires" },
      dmtemporairespossibles: { id: "dmtemporairespossibles", label: "COFBASE.equipment.tags.dmtemporairespossibles" },
      legere: { id: "legere", label: "COFBASE.equipment.tags.legere" },
    })
  }

  // Règles propres à COF2, absentes de COC2 et de CTH. Les mécaniques restent dans le système —
  // relance des jets et mise à jour des cartes de chat, récupération, application des dommages —
  // seule leur disponibilité est activée ici.
  Object.assign(game.system.CONST.rules, { luckPoints: true, recoveryPoints: true, tempDamage: true, cof2Critical: true, minDamageAfterDr: true })

  // Assistant de création de personnage : exposé aux macros et aux autres modules, qui peuvent compléter
  // sa configuration au hook `cof2-base.creationSetup` (appelé à la première ouverture).
  game.modules.get("cof2-base").api = { CharacterCreation: CofCharacterCreation, LevelUp: CofLevelUp, LevelHistory: CofLevelHistory, CREATION }
  registerCreationRequests(CofCharacterCreation)

  console.info("COF Livre de base | Fin de l'initialisation du module")
})

Hooks.once("ready", async () => {
  console.info("COF Livre des règles | Module prêt")
})

/*
/* Render Journal Sheet Hook to style the Journal Entry
 */
Hooks.on("renderJournalEntrySheet", (application, element, context, options) => {
  if (application.document.getFlag("cof2-base", "isJournalCOF") === true) {
    element.classList.add("journal-cof-base")
  }
})

/*
 * Passage de niveau et historique des niveaux, à côté du niveau de la fiche de personnage. Les fiches
 * dérivées (coc2-base) ont leur propre progression : elles ne reçoivent pas ces boutons.
 */
Hooks.on("renderCOCharacterSheet", (application, element) => {
  if (application.constructor.name !== "COCharacterSheet") return
  const actor = application.document
  const level = element.querySelector(".sheet-header .level")
  if (!level || level.querySelector(".cof-level-controls") || !application.isEditable) return

  const controls = document.createElement("div")
  controls.className = "cof-level-controls"
  const addButton = (icon, key, onClick) => {
    const button = document.createElement("button")
    button.type = "button"
    button.className = `icon ${icon}`
    button.dataset.tooltip = game.i18n.localize(key)
    button.setAttribute("aria-label", button.dataset.tooltip)
    button.addEventListener("click", onClick)
    controls.append(button)
  }
  addButton("fa-solid fa-arrow-up", "COFBASE.levelup.open", () => CofLevelUp.open(actor))
  if (game.user.isGM) addButton("fa-solid fa-clock-rotate-left", "COFBASE.levelup.history.open", () => CofLevelHistory.open(actor))
  level.append(controls)
})

/*
 * Hook renderCOSidebarMenu
 */
Hooks.on("renderCOSidebarMenu", async (application, html, context, options) => {
  console.log("COF Livre des règles | Ajout du menu dans la barre latérale")
  let element = html.querySelector(".co.support")

  if (element) {
    const renderedHtml = await foundry.applications.handlebars.renderTemplate("modules/cof2-base/templates/sidebar-menu.hbs", {
      user: game.user,
      creationRequests: CofCharacterCreation.canReview ? visibleCreations() : [],
    })

    if (renderedHtml !== "") {
      element.insertAdjacentHTML("afterend", renderedHtml)
      // Le menu est inséré hors des actions de l'application : le bouton porte son propre écouteur.
      html.querySelector(".cof-base [data-cof-action='characterCreation']")?.addEventListener("click", () => CofCharacterCreation.open())
      for (const button of html.querySelectorAll(".cof-base [data-cof-action='reviewCreation']")) {
        button.addEventListener("click", () => CofCharacterCreation.review(button.dataset.userId))
      }
    }
  }
})

/*
 * Armes polyvalentes (co2 2.4.0) : les actions « 1 main » et « 2 mains » de l'Épée bâtarde, de l'Épieu et de la Lance
 * portent désormais les conditions « est tenu à une main » et « est tenu à deux mains ». Les copies de ces armes déjà
 * présentes dans le monde (objets, acteurs, tokens non liés) reçoivent les mêmes conditions, une seule fois par monde.
 * Les actions sont reconnues par leur libellé dans le compendium, et une action qui a déjà une condition de prise en
 * main n'est pas modifiée.
 */
const VERSATILE_WEAPON_SLUGS = ["epee-batarde", "epieu", "lance"]
const GRIP_PREDICATES = ["isWieldedOneHand", "isWieldedTwoHands"]

Hooks.once("init", () => {
  game.settings.register("cof2-base", "versatileGripMigration", { scope: "world", config: false, type: Boolean, default: false })
})

Hooks.once("ready", async () => {
  if (!game.users.activeGM?.isSelf) return
  if (game.settings.get("cof2-base", "versatileGripMigration")) return
  // Système trop ancien pour connaître ces conditions : la migration attendra sa mise à jour
  if (!GRIP_PREDICATES.every((predicate) => predicate in (game.system.CONST.CONDITION_PREDICATES ?? {}))) return
  try {
    const count = await migrateVersatileWeapons()
    await game.settings.set("cof2-base", "versatileGripMigration", true)
    if (count > 0) console.info(`COF Livre des règles | Armes polyvalentes : ${count} arme(s) mise(s) à jour`)
  } catch (error) {
    console.error("COF Livre des règles | Échec de la mise à jour des armes polyvalentes", error)
  }
})

/**
 * Ajoute les conditions de prise en main aux copies des armes polyvalentes du compendium présentes dans le monde.
 * @returns {Promise<number>} Le nombre d'armes mises à jour.
 */
async function migrateVersatileWeapons() {
  const pack = game.packs.get("cof2-base.cof-2-base-items")
  if (!pack) return 0

  // Pour chaque arme du compendium : libellé de l'action → condition de prise en main qu'elle porte
  const index = await pack.getIndex({ fields: ["system.slug"] })
  const references = new Map()
  for (const entry of index.filter((e) => e.type === "equipment" && VERSATILE_WEAPON_SLUGS.includes(e.system?.slug))) {
    const weapon = await pack.getDocument(entry._id)
    const grips = new Map()
    for (const action of weapon.system.actions) {
      const grip = action.conditions.find((c) => GRIP_PREDICATES.includes(c.predicate))
      if (grip) grips.set(action.label, grip.predicate)
    }
    if (grips.size > 0) references.set(weapon.system.slug, grips)
  }
  if (references.size === 0) return 0

  const updatesFor = (items) => {
    const updates = []
    for (const item of items) {
      const grips = item.type === "equipment" ? references.get(item.system.slug) : undefined
      if (!grips || !item.system.usage?.oneHand || !item.system.usage?.twoHand) continue
      const actions = item.system.toObject().actions
      let changed = false
      for (const action of actions) {
        const predicate = grips.get(action.label)
        if (!predicate || action.conditions.some((c) => GRIP_PREDICATES.includes(c.predicate))) continue
        action.conditions.push({ predicate })
        changed = true
      }
      if (changed) updates.push({ _id: item.id, "system.actions": actions })
    }
    return updates
  }

  let count = 0
  const worldUpdates = updatesFor(game.items)
  if (worldUpdates.length > 0) await Item.implementation.updateDocuments(worldUpdates)
  count += worldUpdates.length

  const actors = [...game.actors, ...game.scenes.contents.flatMap((scene) => scene.tokens.filter((token) => !token.actorLink && token.actor).map((token) => token.actor))]
  for (const actor of actors) {
    const updates = updatesFor(actor.items)
    if (updates.length > 0) await actor.updateEmbeddedDocuments("Item", updates)
    count += updates.length
  }
  return count
}

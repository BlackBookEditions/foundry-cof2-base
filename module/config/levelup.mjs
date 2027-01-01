/**
 * Données du passage de niveau, tirées du chapitre 2 « Progression & niveaux » du Livre de base
 * (p. 38 à 43) et du chapitre « Profils hybrides » (p. 176 à 178).
 */

/** Points de capacité gagnés à chaque niveau (p. 39). */
export const POINTS_PER_LEVEL = 2

/** Niveau à partir duquel les valeurs d'attaque cessent d'augmenter (p. 39). */
export const MAX_ATTACK_LEVEL = 10

/** Nombre maximal de voies, en plus de la voie de peuple (p. 42). */
export const MAX_PATHS = 6

/** Nombre de voies d'un profil : les ouvrir toutes interdit le profil hybride (p. 176). */
export const PATHS_PER_PROFILE = 5

/** Niveau minimal d'une voie de prestige (p. 42). */
export const PRESTIGE_LEVEL = 5

/** Nombre de capacités de rang 1 du profil principal acquises au niveau 1, qu'on ne peut pas oublier (p. 43). */
export const STARTING_CAPACITIES = 2

/** INT qui permet d'oublier deux capacités au lieu d'une (p. 43). */
export const FORGET_TWO_INT = 2

/** Slug de la Voie du mage, qui ferme les rangs suivants de la voie de peuple (p. 29). */
export const MAGE_PATH_SLUG = "voie-du-mage"

/** Échanges possibles d'un point de capacité orphelin (p. 40). `path` : le bonus « fiche » qui le reçoit. */
export const ORPHAN_CHOICES = {
  fortune: { id: "fortune", label: "COFBASE.levelup.orphan.fortune", icon: "fa-solid fa-clover", path: "system.resources.fortune.bonuses.sheet", value: 1 },
  recovery: { id: "recovery", label: "COFBASE.levelup.orphan.recovery", icon: "fa-solid fa-mug-saucer", path: "system.resources.recovery.bonuses.sheet", value: 1 },
  hp: { id: "hp", label: "COFBASE.levelup.orphan.hp", icon: "fa-solid fa-heart", path: "system.attributes.hp.bonuses.sheet", value: 2 },
  mana: { id: "mana", label: "COFBASE.levelup.orphan.mana", icon: "fa-solid fa-wand-magic-sparkles", path: "system.resources.mana.bonuses.sheet", value: 2 },
}

/** Dossiers des voies de prestige dans le compendium du module : la famille n'est pas portée par la voie. */
export const PRESTIGE_FOLDERS = {
  tx7Tbw6rGqdJzfxo: "aventurier",
  x5JXJUTbgXSviJCo: "combattant",
  UlfGaFdLKS53BdcR: "mage",
  NAEHpo5UDb0y1DOd: "mystique",
  jfC3XZmhQWsA2KtQ: "generique",
}

/** Flags posés sur le personnage. */
export const FLAGS = { history: "levelHistory", halfHp: "halfHp" }

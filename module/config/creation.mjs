/**
 * Données de l'assistant de création de personnage, tirées du chapitre 1 « Création du
 * personnage » du Livre de base (pages 20 à 37). Tout chiffre de règle lu par l'assistant vient
 * d'ici : ne pas le recopier ailleurs.
 *
 * Cet objet est exposé par `game.modules.get("cof2-base").api.CREATION` et passé au hook
 * `cof2-base.creationSetup` : un autre module peut y ajouter une série de caractéristiques, une
 * langue, un peuple, ou une étape (avec son gabarit `template`).
 */

export const MODULE_ID = "cof2-base"
export const MODULE_PATH = `modules/${MODULE_ID}`

const ITEMS = `Compendium.${MODULE_ID}.cof-2-base-items.Item`
const TABLES = `Compendium.${MODULE_ID}.cof-2-tables-aleatoires.RollTable`

/** Identifiants des caractéristiques, dans l'ordre de la fiche. */
export const ABILITY_IDS = ["agi", "con", "for", "per", "cha", "int", "vol"]

/**
 * Étapes de l'assistant. L'étape 1 du livre (« Rôle ») est une introduction affichée en tête de
 * l'étape Profil ; les étapes 6 à 14 (valeurs calculées) forment le récapitulatif.
 * Une étape ajoutée par un module peut porter `template` (chemin complet de son gabarit).
 */
export const CREATION_STEPS = [
  { id: "profil", label: "COFBASE.creation.steps.profil" },
  { id: "peuple", label: "COFBASE.creation.steps.peuple" },
  { id: "caracteristiques", label: "COFBASE.creation.steps.caracteristiques" },
  { id: "voies", label: "COFBASE.creation.steps.voies" },
  { id: "equipement", label: "COFBASE.creation.steps.equipement" },
  { id: "identite", label: "COFBASE.creation.steps.identite" },
  { id: "recapitulatif", label: "COFBASE.creation.steps.recapitulatif" },
]

/** Les trois séries de valeurs (p. 27). */
export const ABILITY_SERIES = {
  polyvalent: { id: "polyvalent", label: "COFBASE.creation.series.polyvalent", values: [2, 2, 2, 1, 1, 0, -1] },
  expert: { id: "expert", label: "COFBASE.creation.series.expert", values: [3, 2, 1, 1, 0, 0, -1] },
  specialiste: { id: "specialiste", label: "COFBASE.creation.series.specialiste", values: [4, 2, 1, 0, 0, -1, -1] },
}

/** Série de la méthode rapide pour les débutants (p. 28). */
export const QUICK_METHOD_SERIES = "expert"

/** Bornes d'une caractéristique à la création, peuple compris (p. 26-27). */
export const ABILITY_BOUNDS = { min: -2, maxHuman: 4, max: 5 }

/** Échelle des valeurs de caractéristiques (p. 27). */
export const ABILITY_SCALE = [-3, -2, -1, 0, 1, 2, 3, 4, 5].map((value) => ({ value, label: `COFBASE.creation.scale.${value}` }))

/**
 * Familles de profils (p. 23-25 et 30) : PV de base, dé de récupération et avantage de famille.
 * `fortune` : PC en plus ; `recovery` : DR en plus ; `rank2` : une capacité de rang 2 en plus.
 */
export const FAMILIES = {
  aventurier: { id: "aventurier", label: "COFBASE.creation.families.aventurier", hp: 4, recoveryDice: "d8", fortune: 1, recovery: 0, rank2: false },
  combattant: { id: "combattant", label: "COFBASE.creation.families.combattant", hp: 5, recoveryDice: "d10", fortune: 0, recovery: 0, rank2: false },
  mage: { id: "mage", label: "COFBASE.creation.families.mage", hp: 3, recoveryDice: "d6", fortune: 0, recovery: 0, rank2: true },
  mystique: { id: "mystique", label: "COFBASE.creation.families.mystique", hp: 4, recoveryDice: "d8", fortune: 0, recovery: 1, rank2: false },
}

/**
 * Profils, indexés par `system.slug` : caractéristiques clés par ordre d'importance (p. 24-25),
 * caractéristique de magie (p. 27). `alternative` : le druide prend CON ou AGI en troisième.
 */
export const PROFILES = {
  arquebusier: { keyAbilities: ["agi", "int", "con"], magicAbility: null },
  barde: { keyAbilities: ["cha", "agi", "vol"], magicAbility: "cha" },
  rodeur: { keyAbilities: ["agi", "per", "con"], magicAbility: null },
  voleur: { keyAbilities: ["agi", "int", "cha"], magicAbility: null },
  barbare: { keyAbilities: ["for", "con", "agi"], magicAbility: null },
  chevalier: { keyAbilities: ["for", "cha", "con"], magicAbility: null },
  guerrier: { keyAbilities: ["for", "con", "agi"], magicAbility: null },
  ensorceleur: { keyAbilities: ["cha", "vol", "agi"], magicAbility: "cha" },
  forgesort: { keyAbilities: ["int", "vol", "con"], magicAbility: "int" },
  magicien: { keyAbilities: ["int", "vol", "agi"], magicAbility: "int" },
  sorcier: { keyAbilities: ["int", "vol", "con"], magicAbility: "int" },
  druide: { keyAbilities: ["per", "vol", "con"], alternative: "agi", magicAbility: "per" },
  moine: { keyAbilities: ["vol", "per", "agi"], magicAbility: null },
  pretre: { keyAbilities: ["cha", "vol", "for"], magicAbility: "cha" },
}

/**
 * Peuples (p. 25 et 35-36). La clé est reconnue au début du nom slugifié de l'objet peuple, ce qui
 * couvre les trois variantes du demi-elfe. `human` : +1 à l'une des deux plus faibles
 * caractéristiques, et maximum de +4 au lieu de +5.
 */
export const PEOPLES = {
  "demi-elfe": {
    label: "COFBASE.creation.peoples.demiElfe",
    typical: "barde, prêtre",
    startAge: "20+",
    lifespan: 150,
    height: "1,50 m à 1,90 m",
    weight: "40 à 80 kg",
    language: "sylvestre",
  },
  "demi-orc": {
    label: "COFBASE.creation.peoples.demiOrc",
    typical: "barbare, guerrier",
    startAge: "15+",
    lifespan: 60,
    height: "1,70 m à 2,10 m",
    weight: "70 à 150 kg",
    language: "noirParle",
  },
  "elfe-haut": {
    label: "COFBASE.creation.peoples.elfeHaut",
    typical: "barde, magicien, ensorceleur",
    startAge: "80+",
    lifespan: 450,
    height: "1,50 m à 1,80 m",
    weight: "40 à 70 kg",
    language: "sylvestre",
  },
  "elfe-sylvain": {
    label: "COFBASE.creation.peoples.elfeSylvain",
    typical: "druide, rôdeur",
    startAge: "50+",
    lifespan: 350,
    height: "1,40 m à 1,70 m",
    weight: "30 à 60 kg",
    language: "sylvestre",
  },
  gnome: {
    label: "COFBASE.creation.peoples.gnome",
    typical: "forgesort, arquebusier",
    startAge: "40+",
    lifespan: 250,
    height: "1 m à 1,20 m",
    weight: "30 à 50 kg",
    language: "runique",
  },
  halfelin: {
    label: "COFBASE.creation.peoples.halfelin",
    typical: "voleur, rôdeur",
    startAge: "20+",
    lifespan: 150,
    height: "80 cm à 1 m",
    weight: "20 à 30 kg",
    language: "commun",
  },
  humain: {
    label: "COFBASE.creation.peoples.humain",
    typical: "tous",
    startAge: "18+",
    lifespan: 100,
    height: "1,50 m à 2 m",
    weight: "40 à 120 kg",
    language: "commun",
    human: true,
  },
  nain: {
    label: "COFBASE.creation.peoples.nain",
    typical: "guerrier, prêtre",
    startAge: "40+",
    lifespan: 250,
    height: "1,15 m à 1,35 m",
    weight: "50 à 100 kg",
    language: "runique",
  },
}

/**
 * Langues (p. 36). L'argotien compte pour deux langues, sauf pour un voleur ou un barde.
 */
export const LANGUAGES = {
  commun: { id: "commun", label: "COFBASE.creation.languages.commun" },
  sylvestre: { id: "sylvestre", label: "COFBASE.creation.languages.sylvestre" },
  runique: { id: "runique", label: "COFBASE.creation.languages.runique" },
  noirParle: { id: "noirParle", label: "COFBASE.creation.languages.noirParle" },
  draconique: { id: "draconique", label: "COFBASE.creation.languages.draconique" },
  abyssal: { id: "abyssal", label: "COFBASE.creation.languages.abyssal" },
  celestien: { id: "celestien", label: "COFBASE.creation.languages.celestien" },
  argotien: { id: "argotien", label: "COFBASE.creation.languages.argotien", cost: 2, freeFor: ["voleur", "barde"] },
  profond: { id: "profond", label: "COFBASE.creation.languages.profond" },
  aquarien: { id: "aquarien", label: "COFBASE.creation.languages.aquarien" },
}

/** Langue officielle de la région, connue d'office (p. 36). */
export const COMMON_LANGUAGE = "commun"

/** Bourse du sac d'aventurier (p. 31), en pièces d'argent. */
export const PURSE = { formula: "2d6", currency: "sp" }

/** Voie du mage, que les mages peuvent prendre à la place de leur voie de peuple (p. 29). */
export const MAGE_PATH_UUID = `${ITEMS}.4FZ4rwKHS1GGuIa9`

/** Sac d'aventurier : commun à tous les profils, il ne se retire pas de l'équipement de départ. */
export const ADVENTURER_BAG_UUID = `${ITEMS}.gQxhYR1D6Ha05KjQ`

/** Tables de la touche finale (p. 33-35), par champ du brouillon. */
export const FINAL_TOUCH_TABLES = {
  ideal: `${TABLES}.sGkSnq61TcWLOCrz`,
  flaw: `${TABLES}.j7pbl3QhYw12cjQK`,
  origin: `${TABLES}.qCo9Rkps9iUH1FCp`,
  secret1: `${TABLES}.yQ8C89mGBJQWkhFr`,
  secret2: `${TABLES}.vSwDTDDG9BCwV5Wy`,
}

/** Portrait par défaut d'un nouveau personnage. */
export const DEFAULT_IMG = "icons/svg/mystery-man.svg"

/** L'ensemble, tel qu'exposé aux autres modules. */
export const CREATION = {
  ABILITY_IDS,
  CREATION_STEPS,
  ABILITY_SERIES,
  QUICK_METHOD_SERIES,
  ABILITY_BOUNDS,
  ABILITY_SCALE,
  FAMILIES,
  PROFILES,
  PEOPLES,
  LANGUAGES,
  COMMON_LANGUAGE,
  PURSE,
  MAGE_PATH_UUID,
  ADVENTURER_BAG_UUID,
  FINAL_TOUCH_TABLES,
  DEFAULT_IMG,
}

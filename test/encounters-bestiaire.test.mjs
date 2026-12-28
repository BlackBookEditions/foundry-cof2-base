/**
 * RD, résistances, immunités et vulnérabilités des créatures du Bestiaire (p. = page imprimée).
 * Aucun compendium ne contient ces créatures : les défenses sont décrites ici telles qu'il faudrait les saisir sur une fiche.
 * Ces tests vérifient donc que le système sait appliquer les règles du livre, pas une fiche existante.
 */
import test from "node:test"
import { ALL_TYPES, ELEMENTS, NO_POISON, PHYSICAL, assertDamageTaken, each, mergeDamageDefenses } from "./helpers.mjs"

const POISON_IMMUNITY = ["poison", "disease"]
/** RD contre les armes, sauf celles qui ont une des qualités données. Les sorts ne sont jamais des armes. */
const weaponDr = (value, ...bypasses) => ({ drByType: each(PHYSICAL, value), drBypassesByGroup: { physical: ["spell", ...bypasses] } })
const except = (...types) => ELEMENTS.filter((type) => !types.includes(type))

/** Déclare un test. `nonLiving` : créature non vivante ou végétative. */
function creature(name, page, { nonLiving = false, defenses = {}, damage = {}, cases = [] }) {
  test(`Bestiaire p. ${page} : ${name}`, () => {
    const immunities = [...(defenses.immunities ?? []), ...(nonLiving ? POISON_IMMUNITY : [])]
    assertDamageTaken(mergeDamageDefenses({ ...defenses, immunities }), { ...damage, ...(nonLiving ? NO_POISON : {}) }, cases)
  })
}

/* RD due à la taille ou à la peau : contre tous les DM */
const FLAT_DR = [
  ["Gorille géant", 25, 3],
  ["Phasme géant", 28, 3],
  ["Serpent géant mythique", 31, 6],
  ["Diplodocus", 33, 6],
  ["Mammouth", 34, 3],
  ["Ours préhistorique", 34, 3],
  ["Stégosaure", 36, 3],
  ["Cyclope", 64, 6],
  ["Géant des collines", 107, 3],
  ["Géant des montagnes", 107, 6],
  ["Géant bicéphale", 109, 3],
  ["Titan", 176, 6],
  ["Troll des profondeurs", 178, 3],
  ["Paquet de géants des collines", 186, 3],
  ["Paquet d'éléphants", 186, 3],
]
for (const [name, page, dr] of FLAT_DR) creature(name, page, { defenses: { globalDr: dr }, damage: each(ALL_TYPES, 20 - dr) })
creature("Nécrocrâne", 143, { nonLiving: true, defenses: { globalDr: 10 }, damage: each(ALL_TYPES, 10) })
creature("Cristal de nécrocrâne", 144, {
  defenses: { globalDr: 10, immunities: ["spell"] },
  damage: each(ALL_TYPES, 10),
  cases: [
    ["slashing", ["magic"], 10],
    ["fire", ["spell"], 0],
  ],
})

/* RD globale contournée par certaines sources */
creature("Ange", 14, {
  defenses: { globalDr: 11, drBypasses: ["unholy"] },
  damage: each(ALL_TYPES, 9),
  cases: [
    ["slashing", ["magic"], 9],
    ["slashing", ["unholy"], 20],
  ],
})
creature("Archange", 14, { defenses: { globalDr: 15, drBypasses: ["unholy"] }, damage: each(ALL_TYPES, 5), cases: [["necrotic", ["spell", "unholy"], 20]] })
creature("Banshee", 42, {
  nonLiving: true,
  defenses: { globalDr: 10, drBypasses: ["magic"] },
  // Le type sacré vaut une source bénie, pas magique
  damage: each(ALL_TYPES, 10),
  cases: [
    ["slashing", ["magic"], 20],
    ["fire", ["spell"], 20],
  ],
})
for (const [name, page] of [
  ["Chien barghest", 44],
  ["Loup barghest", 45],
  ["Worg barghest", 45],
]) {
  creature(name, page, {
    defenses: { globalDr: 5, drBypasses: ["fire", "blessed"] },
    damage: { ...each(ALL_TYPES, 15), fire: 20, sacred: 20 },
    cases: [
      ["slashing", ["blessed"], 20],
      ["slashing", ["magic"], 15],
    ],
  })
}
creature("Champignon à lames", 52, { nonLiving: true, defenses: { globalDr: 5, drBypasses: ["slashing"] }, damage: { ...each(ALL_TYPES, 15), slashing: 20 } })
creature("Champignon à filaments", 53, { nonLiving: true, defenses: { globalDr: 3, drBypasses: ["slashing"] }, damage: { ...each(ALL_TYPES, 17), slashing: 20 } })
creature("Chevalier des ténèbres", 56, {
  nonLiving: true,
  defenses: { globalDr: 5, drBypasses: ["blessed"], immunities: ["cold"] },
  damage: { ...each(ALL_TYPES, 15), sacred: 20, cold: 0 },
  cases: [
    ["slashing", ["blessed"], 20],
    ["slashing", ["magic"], 15],
  ],
})
creature("Gargouille", 106, { nonLiving: true, defenses: { globalDr: 5, drBypasses: ["bludgeoning"] }, damage: { ...each(ALL_TYPES, 15), bludgeoning: 20 } })
creature("Spectre", 165, {
  nonLiving: true,
  defenses: { globalDr: 7, drBypasses: ["magic", "fire"] },
  damage: { ...each(ALL_TYPES, 13), fire: 20 },
  cases: [
    ["slashing", ["magic"], 20],
    ["cold", ["spell"], 20],
  ],
})
creature("Stique", 168, { defenses: { globalDr: 3, drBypasses: ["piercing"] }, damage: { ...each(ALL_TYPES, 17), piercing: 20 } })
for (const [name, page, dr] of [
  ["Fantôme mineur", 99, 5],
  ["Fantôme", 100, 10],
]) {
  // La RD 5 contre le froid ne s'ajoute pas à la RD globale, mais elle reste active contre le froid magique
  creature(name, page, {
    nonLiving: true,
    defenses: { globalDr: dr, drBypasses: ["magic"], drByType: { cold: 5 }, stackTypedDr: false },
    damage: each(ALL_TYPES, 20 - dr),
    cases: [
      ["slashing", ["magic"], 20],
      ["cold", ["spell"], 15],
    ],
  })
}

/* RD contre les armes */
for (const size of ["petite", "moyenne", "grande", "énorme", "colossale"]) {
  creature(`Arthropode (taille ${size})`, size === "colossale" ? 31 : 30, { defenses: weaponDr(5), damage: each(PHYSICAL, 15), cases: [["slashing", ["magic"], 15]] })
}
creature("Tricératops", 37, { defenses: { drByType: each(PHYSICAL, 3) }, damage: each(PHYSICAL, 17) })
creature("Drortue", 86, { defenses: { drByType: each(PHYSICAL, 6) }, damage: each(PHYSICAL, 14) })
creature("Arme animée", 41, { nonLiving: true, defenses: weaponDr(6), damage: each(PHYSICAL, 14) })
creature("Armure animée", 41, {
  nonLiving: true,
  defenses: { ...weaponDr(6), resistances: ["spell"] },
  damage: each(PHYSICAL, 14),
  cases: [
    ["fire", ["spell"], 10],
    ["bludgeoning", ["spell"], 10],
    ["slashing", ["magic"], 14],
  ],
})
creature("Ombre", 148, { nonLiving: true, defenses: weaponDr(6, "magic"), damage: each(PHYSICAL, 14), cases: [["slashing", ["magic"], 20]] })
for (const name of ["Gobeuse", "Drosera"]) {
  creature(name, 156, { nonLiving: true, defenses: { drByType: each(["piercing", "bludgeoning"], 5) }, damage: each(["piercing", "bludgeoning"], 15) })
}

/* Fées : RD contre les armes, sauf en fer froid dont les DM sont doublés */
for (const [name, page, dr] of [
  ["Dryade", 87, 5],
  ["Farfadet", 102, 5],
  ["Fée", 102, 5],
  ["Licorne majeure", 124, 10],
  ["Nymphe", 146, 5],
  ["Pixie", 155, 5],
]) {
  creature(name, page, {
    defenses: { ...weaponDr(dr, "coldIron"), vulnerabilities: ["coldIron"] },
    damage: each(PHYSICAL, 20 - dr),
    cases: [
      ["slashing", ["coldIron"], 40],
      ["slashing", ["magic"], 20 - dr],
      ["bludgeoning", ["spell"], 20],
    ],
  })
}

/* Lycanthropes sous forme animale ou hybride : RD 5 sauf argent */
for (const [name, page] of [
  ["Loup-garou infecté", 129],
  ["Loup-garou naturel", 129],
  ["Rat-garou", 130],
  ["Ours-garou", 130],
]) {
  creature(name, page, {
    defenses: { globalDr: 5, drBypasses: ["silver"] },
    damage: each(ALL_TYPES, 15),
    cases: [
      ["slashing", ["silver"], 20],
      ["slashing", ["magic"], 15],
    ],
  })
}

/* Démons : RD 10 contre le feu et l'acide (p. 66), RD contre les armes non magiques selon le profil */
const FIENDS = [
  ["Âme damnée", 67, 5],
  ["Vermisseau", 67, 0],
  ["Porcin", 68, 0],
  ["Démon crocodile", 68, 5],
  ["Démon séducteur", 69, 5],
  ["Démon vautour", 70, 5],
  ["Démon crapaud", 70, 10],
  ["Démon insecte", 71, 10],
  ["Démon gorille", 72, 10],
  ["Démon sanglier", 73, 10],
  ["Démon scolopendre", 74, 10],
  ["Seigneur démon", 75, 10],
  ["Paquet de démons", 185, 5],
  ["Diable (variante du démon crocodile)", 66, 5, ["cold", "lightning"]],
]
for (const [name, page, dr, elements = ["fire", "acid"]] of FIENDS) {
  creature(name, page, {
    nonLiving: true,
    defenses: { drByType: { ...each(PHYSICAL, dr), ...each(elements, 10) }, drBypassesByGroup: { physical: ["magic"] } },
    damage: { ...each(PHYSICAL, 20 - dr), ...each(elements, 10) },
    cases: [
      ["slashing", ["magic"], 20],
      [elements[0], ["spell"], 10],
    ],
  })
}

/* Dragons et linnorms : RD de taille et immunité au type du souffle */
const DRAGONS = [
  ["de lave", 79, "fire"],
  ["de glace", 79, "cold"],
  ["de ténèbres", 79, "poison"],
  ["de pestilence", 79, "acid"],
  ["de rubis", 81, "fire"],
  ["des forêts", 81, "poison"],
  ["du désert", 81, "lightning"],
  ["des montagnes", 81, "fire"],
  ["des mers", 81, "acid"],
]
for (const [name, page, breath] of DRAGONS) {
  for (const [age, dr] of [
    ["adulte", 3],
    ["ancien", 6],
  ]) {
    creature(`Dragon ${name} ${age}`, page, { defenses: { globalDr: dr, immunities: [breath] }, damage: { ...each(ALL_TYPES, 20 - dr), [breath]: 0 } })
  }
}
creature("Dragon mort-vivant", 85, { nonLiving: true, defenses: { resistances: ["piercing", "slashing", "cold"] }, damage: each(["piercing", "slashing", "cold"], 10) })
for (const [name, type] of [
  ["des glaces", "cold"],
  ["des forêts", "poison"],
]) {
  creature(`Linnorm ${name}`, 126, { defenses: { globalDr: 6, immunities: [type] }, damage: { ...each(ALL_TYPES, 14), [type]: 0 } })
}

/* Élémentaires : armes non magiques divisées par 2, immunité à leur élément, RD de taille */
const ELEMENTALS = { "d'air": "lightning", "d'eau": "acid", "de feu": "fire", "de terre": "cold" }
for (const [element, immunity] of Object.entries(ELEMENTALS)) {
  for (const [size, page, dr] of [
    ["petit", 92, 0],
    ["moyen", 92, 0],
    ["grand", 92, 3],
    ["énorme", 92, 6],
    ["colossal", 92, 6],
    ["paquet de grands", 186, 3],
  ]) {
    creature(`Élémentaire ${element} (${size})`, page, {
      nonLiving: true,
      defenses: { globalDr: dr, resistances: PHYSICAL, resistanceBypassesByGroup: { physical: ["magic"] }, immunities: [immunity] },
      damage: { ...each(ALL_TYPES, 20 - dr), ...each(PHYSICAL, Math.ceil((20 - dr) / 2)), [immunity]: 0 },
      cases: [["slashing", ["magic"], 20 - dr]],
    })
  }
}
for (const element of ELEMENTS) {
  creature(`Génie et génie majeur (${element})`, 111, {
    nonLiving: true,
    defenses: { immunities: [element], resistances: except(element) },
    damage: { ...each(except(element), 10), [element]: 0 },
  })
  creature(`Destrier des ténèbres (${element})`, 76, { nonLiving: true, defenses: { immunities: [element] }, damage: { [element]: 0 } })
}

/* Golems */
creature("Golem d'argile", 113, {
  nonLiving: true,
  defenses: { resistances: ["fire", "cold", "lightning", "bludgeoning"], immunities: ["acid"] },
  damage: { ...each(["fire", "cold", "lightning", "bludgeoning"], 10), acid: 0 },
})
for (const [name, page, dr] of [
  ["Golem de pierre", 114, 3],
  ["Golem de métal", 114, 6],
]) {
  creature(name, page, { nonLiving: true, defenses: { ...weaponDr(dr), resistances: ELEMENTS }, damage: { ...each(PHYSICAL, 20 - dr), ...each(ELEMENTS, 10) } })
}

/* Géants liés à un élément */
for (const [name, type] of [
  ["Géant des glaces", "cold"],
  ["Géant des volcans", "fire"],
  ["Géant des nuées", "lightning"],
]) {
  creature(name, 108, { defenses: { globalDr: 6, immunities: [type] }, damage: { ...each(ALL_TYPES, 14), [type]: 0 } })
}

/* Morts-vivants */
creature("Guerrier maudit", 116, {
  nonLiving: true,
  defenses: { resistances: ["slashing", "piercing"], resistanceBypassesByGroup: { physical: ["spell"] } },
  damage: each(["slashing", "piercing"], 10),
  cases: [["slashing", ["magic"], 10]],
})
creature("Nécromage", 142, { nonLiving: true, defenses: { drByType: { cold: 5 } }, damage: { cold: 15 } })
creature("Paquet de squelettes", 183, {
  nonLiving: true,
  defenses: { drByType: { cold: 5 }, resistances: ["slashing", "piercing"] },
  damage: { ...each(["slashing", "piercing"], 10), cold: 15 },
})
creature("Paquet de zombies", 184, { nonLiving: true, defenses: { resistances: ["piercing", "bludgeoning"] }, damage: each(["piercing", "bludgeoning"], 10) })

/* Résistances, immunités et vulnérabilités diverses */
creature("Aberratus", 9, { defenses: { resistances: ["bludgeoning"] }, damage: { bludgeoning: 10 } })
creature("Abnormis", 11, { defenses: { immunities: ["lightning"] }, damage: { lightning: 0 } })
creature("Limace électrique", 15, { defenses: { resistances: ["bludgeoning"] }, damage: { bludgeoning: 10 } })
creature("Anguilles", 17, { defenses: { immunities: ["lightning"] }, damage: { lightning: 0 } })
creature("Limace géante", 27, { defenses: { resistances: ["slashing", "fire"] }, damage: each(["slashing", "fire"], 10) })
creature("Molosse des enfers", 59, { nonLiving: true, defenses: { immunities: ["fire"] }, damage: { fire: 0 } })
creature("Grenouillard", 115, { defenses: { immunities: ["acid"] }, damage: { acid: 0 } })
creature("Loup du givre", 127, { defenses: { resistances: ["cold"] }, damage: { cold: 10 } })
creature("Méduse des tunnels", 134, {
  nonLiving: true,
  defenses: { resistances: ["bludgeoning", "piercing"], immunities: ["lightning", "acid"] },
  damage: { ...each(["bludgeoning", "piercing"], 10), ...each(["lightning", "acid"], 0) },
})
for (const [plane, types] of Object.entries({
  brouillard: ["lightning", "acid"],
  boue: ["poison", "acid"],
  vapeur: ["fire", "acid"],
  magma: ["fire", "poison"],
  poussière: ["poison", "lightning"],
  glace: ["cold", "poison"],
})) {
  creature(`Pestif (${plane})`, 151, { defenses: { immunities: types }, damage: each(types, 0) })
}
creature("Phénix", 152, { defenses: { immunities: ["fire"] }, damage: { fire: 0 } })
creature("Physarum", 153, { nonLiving: true, defenses: { immunities: ["acid"], resistances: ["piercing"] }, damage: { acid: 0, piercing: 10 } })
creature("Putride", 157, { defenses: { drByType: each([...ELEMENTS, "poison"], 10) }, damage: each([...ELEMENTS, "poison"], 10) })
creature("Shoggoth", 161, { defenses: { vulnerabilities: ["fire"] }, damage: { fire: 40 } })
creature("Tardigrade", 170, { defenses: { immunities: ELEMENTS }, damage: each(ELEMENTS, 0) })
creature("Trémor du désert", 177, { defenses: { immunities: ["fire"], resistances: ["cold"] }, damage: { fire: 0, cold: 10 } })
creature("Trémor des glaces", 177, { defenses: { immunities: ["cold"], resistances: ["fire"] }, damage: { cold: 0, fire: 10 } })

/* Règles que les fiches ne savent pas encore exprimer */
test.todo("Bestiaire p. 112 : Golems de glace et de bois, DM doublés par les sorts de feu mais pas par un feu ordinaire")
test.todo("Bestiaire p. 113 : Golem d'argile, soigné de 1 PV pour 3 DM d'acide")
test.todo("Bestiaire p. 137 et 139 : Morlock et nains, RD 3 seulement après une attaque réussie ou une blessure")
test.todo("Bestiaire p. 145 : Nuée de bestioles, 1 DM par attaque d'arme réussie")
test.todo("Bestiaire p. 169 : Sylvanien, tous les DM divisés par 2 sauf le feu et les haches")

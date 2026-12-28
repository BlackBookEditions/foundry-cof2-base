/**
 * RD, résistances, immunités et vulnérabilités des rencontres du Livre des règles.
 * Les fiches sont lues dans src/packs, les attendus viennent du livre (p. = page imprimée).
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import yaml from "js-yaml"
import { ALL_TYPES, ENCOUNTERS_DIR, NO_POISON, PHYSICAL, assertDamageTaken, each, mergeDamageDefenses } from "./helpers.mjs"

const encounters = fs
  .readdirSync(ENCOUNTERS_DIR)
  .filter((file) => file.endsWith(".yml"))
  .map((file) => yaml.load(fs.readFileSync(path.join(ENCOUNTERS_DIR, file), "utf8")))
  .filter((doc) => doc.type === "encounter")

/** Modificateurs appliqués à la créature elle-même : ceux des capacités et des actions actives, plus les actions des capacités `activated`. */
function getModifiers(actor, activated = []) {
  return (actor.items ?? [])
    .flatMap(({ name, system }) => [
      ...(system?.modifiers ?? []),
      ...(system?.actions ?? []).filter((action) => action.properties?.enabled || activated.includes(name)).flatMap((action) => action.modifiers ?? []),
    ])
    .filter((modifier) => modifier.apply !== "others")
}

/** Reproduit les défenses calculées par la fiche à partir des données du compendium. */
function getDefenses(actor, activated = []) {
  const { combat, damageTraits: traits } = actor.system
  const modifiers = getModifiers(actor, activated)
  const dr = modifiers.filter((m) => m.subtype === "combat" && m.target === "dr").map((m) => Number(m.value))
  assert.ok(dr.every(Number.isFinite), `${actor.name} : RD non numérique`)
  const targets = (subtype) => modifiers.filter((m) => m.subtype === subtype).map((m) => m.target)
  const hasState = (target) => modifiers.some((m) => m.subtype === "state" && m.target === target)
  return mergeDamageDefenses({
    globalDr: (combat?.dr?.base ?? 0) + dr.reduce((sum, value) => sum + value, 0),
    drByType: combat?.dr?.byType,
    drBypasses: combat?.dr?.bypasses,
    drBypassesByGroup: combat?.dr?.bypassesByGroup,
    stackTypedDr: combat?.dr?.stackTyped ?? true,
    resistances: traits?.resistances?.values,
    resistanceBypasses: traits?.resistances?.bypasses,
    resistanceBypassesByGroup: traits?.resistances?.bypassesByGroup,
    immunities: traits?.immunities?.values,
    immunityBypasses: traits?.immunities?.bypasses,
    immunityBypassesByGroup: traits?.immunities?.bypassesByGroup,
    vulnerabilities: traits?.vulnerabilities?.values,
    modifiers: {
      resistances: targets("damageResistance"),
      immunities: targets("damageImmunity"),
      vulnerabilities: targets("damageVulnerability"),
      hasPoisonImmunityState: hasState("poisonImmunity"),
      hasDiseaseImmunityState: hasState("diseaseImmunity"),
    },
  })
}

const UNDEAD = { ...NO_POISON, cold: 15 }
const SKELETON = { ...UNDEAD, slashing: 10, piercing: 10 }
const ZOMBIE = { ...UNDEAD, piercing: 10, bludgeoning: 10 }
const MUMMY = { ...each(ALL_TYPES, 15), ...NO_POISON, cold: 10, fire: 20 }
const VAMPIRE = { ...each(ALL_TYPES, 10), ...NO_POISON, fire: 20 }

/** Attendus par rencontre : DM subis par type (20 si absent), puis attaques avec qualités. */
const EXPECTED = {
  // Non vivantes, végétatives et démons (p. 260 et 278)
  Abomination: [UNDEAD],
  "Arbre animé": [NO_POISON],
  "Chasseur ailé": [NO_POISON],
  Elémentaire: [NO_POISON],
  Golem: [NO_POISON],
  "Démon invoqué": [
    each(ALL_TYPES, 10),
    [
      ["slashing", ["magic"], 20],
      ["fire", ["spell"], 20],
      ["necrotic", ["magic"], 20],
    ],
  ],
  Démonet: [
    { ...each(PHYSICAL, 15), ...NO_POISON, fire: 10, acid: 10 },
    [
      ["slashing", ["magic"], 20],
      ["fire", ["magic"], 10],
    ],
  ],

  // Morts-vivants (p. 299 et 301)
  Goule: [UNDEAD],
  Zombie: [UNDEAD],
  "Zombie choursette": [
    ZOMBIE,
    [
      ["bludgeoning", ["magic"], 10],
      ["bludgeoning", ["spell"], 20],
    ],
  ],
  "Zombie humain": [
    ZOMBIE,
    [
      ["bludgeoning", ["magic"], 10],
      ["bludgeoning", ["spell"], 20],
    ],
  ],
  Squelette: [
    SKELETON,
    [
      ["slashing", ["magic"], 10],
      ["slashing", ["spell"], 20],
      ["cold", ["spell"], 15],
    ],
  ],
  "Squelette géant": [
    SKELETON,
    [
      ["slashing", ["magic"], 10],
      ["piercing", ["spell"], 20],
    ],
  ],
  Momie: [MUMMY, [["slashing", ["magic"], 15]]],
  "Momie auguste": [MUMMY, [["slashing", ["magic"], 15]]],
  Vampire: [
    VAMPIRE,
    [
      ["slashing", ["silver"], 20],
      ["slashing", ["magic"], 10],
    ],
  ],
  "Vampire ancien": [
    VAMPIRE,
    [
      ["slashing", ["silver"], 20],
      ["slashing", ["magic"], 10],
    ],
  ],
  Vampirien: [{ ...each(ALL_TYPES, 15), ...NO_POISON, fire: 20 }, [["slashing", ["silver"], 20]]],

  // Élémentaires, golem, géant, dragons
  "Elémentaire d'air (Forme de)": [{ ...NO_POISON, lightning: 0 }],
  "Elémentaire d'eau (Forme de)": [{ ...NO_POISON, acid: 0 }],
  "Elémentaire de feu (Forme de)": [{ ...NO_POISON, fire: 0, cold: 10 }],
  "Elémentaire de terre (Forme de)": [NO_POISON],
  "Élémentaire d’eau (grand)": [
    { ...each(ALL_TYPES, 17), ...each(PHYSICAL, 9), ...NO_POISON, acid: 0 },
    [
      ["slashing", ["magic"], 17],
      ["bludgeoning", ["spell"], 17],
    ],
  ],
  "Golem de chair": [{ ...NO_POISON, fire: 10, cold: 10, acid: 10, bludgeoning: 10, lightning: 0 }],
  "Géant du feu": [{ ...each(ALL_TYPES, 14), fire: 0 }],
  "CryoHydre à 10 têtes": [{ cold: 0 }],
  "Dragon des forêts": [{ poison: 0 }],
  Drake: [{ fire: 10 }],

  // Créatures vivantes
  Eléphant: [each(ALL_TYPES, 17)],
  "Eléphant grand mâle": [each(ALL_TYPES, 17)],
  Troll: [each(ALL_TYPES, 17)],
  Licorne: [
    each(PHYSICAL, 15),
    [
      ["slashing", ["coldIron"], 40],
      ["slashing", ["magic"], 15],
      ["slashing", ["spell"], 20],
    ],
  ],
  "Loup (Lycanthrope)": [
    each(PHYSICAL, 15),
    [
      ["slashing", ["silver"], 20],
      ["slashing", ["magic"], 15],
      ["slashing", ["spell"], 20],
    ],
  ],
}

for (const [name, [damage, cases]] of Object.entries(EXPECTED)) {
  test(`Livre de base : ${name}`, () => {
    const actors = encounters.filter((actor) => actor.name === name)
    assert.equal(actors.length, 1, `${name} : une seule rencontre attendue dans src/packs`)
    assertDamageTaken(getDefenses(actors[0]), damage, cases)
  })
}

test("Livre de base : les autres rencontres subissent tous les DM", async (t) => {
  for (const actor of encounters.filter(({ name }) => !(name in EXPECTED))) {
    await t.test(`${actor.name} (${actor._id})`, () => assertDamageTaken(getDefenses(actor), {}))
  }
})

for (const name of ["Chef orc", "Chef Gnoll"]) {
  test(`Livre de base : ${name}, Commandant activé (p. 283 et 294)`, () => {
    const actor = encounters.find((encounter) => encounter.name === name)
    assert.ok(actor, `${name} : rencontre absente de src/packs`)
    assertDamageTaken(getDefenses(actor), {})
    assertDamageTaken(getDefenses(actor, ["Commandant"]), each(ALL_TYPES, 10), [
      ["slashing", ["magic"], 10],
      ["fire", ["spell"], 10],
    ])
  })
}

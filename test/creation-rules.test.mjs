/**
 * Ajustements de peuple de l'assistant de création (Livre des règles, p. 25 à 28).
 */
import test from "node:test"
import assert from "node:assert/strict"
import { peopleAdjustments, splitPeopleModifiers, validPeopleChoices } from "../module/helpers/creation-rules.mjs"

const ability = (target, value, choiceGroup) => ({ subtype: "ability", target, value: String(value), choiceGroup })

test("elfe haut : -1 FOR fixe, +1 CHA ou INT au choix", () => {
  const { fixed, groups } = splitPeopleModifiers([ability("cha", 1, 1), ability("int", 1, 1), ability("for", -1)])
  assert.deepEqual(fixed, { for: -1 })
  assert.deepEqual(peopleAdjustments(fixed, groups, {}), { for: -1 })
  assert.deepEqual(peopleAdjustments(fixed, groups, validPeopleChoices(groups, { g1: "1" })), { for: -1, int: 1 })
})

test("demi-orc : deux groupes, et un choix sur la même caractéristique s'additionne", () => {
  const { fixed, groups } = splitPeopleModifiers([ability("for", 1, 1), ability("con", 1, 1), ability("cha", -1, 2), ability("for", -1, 2)])
  assert.deepEqual(
    groups.map(({ key }) => key),
    ["g1", "g2"],
  )
  assert.deepEqual(peopleAdjustments(fixed, groups, { g1: 0, g2: 3 }), { for: 0 })
})

test("un choix absent, inconnu ou interdit est écarté", () => {
  const { groups } = splitPeopleModifiers([ability("agi", 1, 1), ability("con", 1, 1)])
  assert.deepEqual(validPeopleChoices(groups, { g1: null }), {})
  assert.deepEqual(validPeopleChoices(groups, { g1: "" }), {})
  assert.deepEqual(validPeopleChoices(groups, { g1: 7, g9: 0 }), {})
  assert.deepEqual(validPeopleChoices(groups, { g1: 0 }, ["con"]), {})
  assert.deepEqual(validPeopleChoices(groups, { g1: 1 }, ["con"]), { g1: 1 })
})

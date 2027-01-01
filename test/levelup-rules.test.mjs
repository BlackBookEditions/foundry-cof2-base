/** Passage de niveau : règles du Livre de base, p. 38 à 43 et 176 à 178. */
import assert from "node:assert/strict"
import { test } from "node:test"
import * as Rules from "../module/helpers/levelup-rules.mjs"

const MINIMUM_LEVEL = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 7, 6: 9, 7: 11, 8: 13 }

/** Une voie dont les `learned` premiers rangs sont acquis. */
const path = (id, group, learned, extra = {}) => {
  const first = group === "prestige" ? 4 : 1
  return {
    id,
    group,
    mage: false,
    capacities: Array.from({ length: 5 }, (_, index) => ({ key: `${id}${first + index}`, rank: first + index, cost: Rules.rankCost(first + index), learned: index < learned })),
    ...extra,
  }
}
const situation = (level, paths, extra = {}) => ({ level, available: 0, int: 0, minimumLevel: MINIMUM_LEVEL, start: [], paths, ...extra })
const empty = () => ({ picks: [], forgets: [], orphan: null })

test("Lhagva au niveau 2 : deux rangs 2, pas de rang 3 (p. 40)", () => {
  const s = situation(2, [path("h", "people", 1), path("p", "main", 1), path("r", "main", 1), path("b", "main", 0)])
  let draft = Rules.togglePick(s, empty(), "p2")
  draft = Rules.togglePick(s, draft, "r2")
  assert.deepEqual(draft.picks, ["p2", "r2"])
  assert.equal(Rules.pointBudget(s, draft).remaining, 0)
  assert.equal(Rules.checkPick(s, empty(), "p3").reason, "level")
  assert.deepEqual(Rules.checkPick(s, draft, "b1"), { allowed: false, keys: ["b1"], cost: 1, reason: "points", data: { points: 1 } })
})

test("un rang 2 entraîne le rang 1, et retirer le rang 1 retire le rang 2", () => {
  const s = situation(2, [path("p", "main", 0)])
  const draft = Rules.togglePick(s, empty(), "p2")
  assert.deepEqual(draft.picks, ["p1", "p2"])
  assert.deepEqual(Rules.togglePick(s, draft, "p1").picks, [])
})

test("rang précédent manquant et hors budget", () => {
  const s = situation(3, [path("p", "main", 1)])
  assert.deepEqual(Rules.checkPick(s, empty(), "p3").reason, "previous")
  assert.deepEqual(Rules.checkPick(s, empty(), "p3").data, { rank: 2 })
})

test("la Voie du mage ferme la voie de peuple (p. 29)", () => {
  const s = situation(2, [path("h", "people", 1), path("m", "people", 1, { mage: true })])
  assert.equal(Rules.checkPick(s, empty(), "h2").reason, "magePath")
  assert.equal(Rules.checkPick(s, empty(), "m2").allowed, true)
})

test("oubli : par le haut, sans les rangs de départ ni le rang 1 de peuple (p. 43)", () => {
  const paths = [path("h", "people", 1), path("p", "main", 3), path("r", "main", 1), path("b", "main", 1)]
  const s = situation(5, paths, { start: ["p1", "r1"] })
  assert.equal(Rules.checkForget(s, empty(), "p2").reason, "above")
  assert.equal(Rules.checkForget(s, empty(), "r1").reason, "start")
  assert.equal(Rules.checkForget(s, empty(), "h1").reason, "automatic")
  assert.equal(Rules.checkForget({ ...s, start: null }, empty(), "b1").reason, "startUnknown")
  const draft = Rules.toggleForget(s, empty(), "p3")
  assert.equal(Rules.pointBudget(s, draft).total, 4)
  assert.equal(Rules.checkPick(s, draft, "p3").reason, "forgotten")
  assert.equal(Rules.checkForget(s, draft, "p2").reason, "quota")
  assert.equal(Rules.checkForget({ ...s, int: 2 }, draft, "p2").allowed, true)
})

test("revenir sur un oubli retire les choix devenus trop chers", () => {
  const s = situation(5, [path("p", "main", 3), path("r", "main", 2), path("b", "main", 2)], { start: ["p1", "r1"] })
  let draft = Rules.toggleForget(s, empty(), "p3")
  draft = Rules.togglePick(s, draft, "r3")
  draft = Rules.togglePick(s, draft, "b3")
  assert.deepEqual(draft.picks, ["r3", "b3"])
  assert.deepEqual(Rules.toggleForget(s, draft, "p3").picks, ["r3"])
})

test("point orphelin : seulement si plus rien n'est achetable (p. 40)", () => {
  const s = situation(3, [path("p", "main", 2), path("r", "main", 1)])
  assert.equal(Rules.canTradeOrphan(s, empty()), false)
  const draft = Rules.togglePick(s, empty(), "r2")
  assert.equal(Rules.canTradeOrphan(s, draft), true)
  const traded = Rules.sanitizeDraft(s, { ...draft, orphan: "hp" })
  assert.equal(traded.orphan, "hp")
  assert.equal(Rules.pointBudget(s, traded).remaining, 0)
  assert.equal(Rules.togglePick(s, traded, "r2").orphan, null)
})

test("six voies au plus hors peuple, et pas de profil hybride sur un profil entièrement ouvert", () => {
  const main = ["a", "b", "c", "d", "e"].map((id) => path(id, "main", 1))
  assert.equal(Rules.checkPick(situation(6, [...main, path("x", "second", 0)]), empty(), "x1").reason, "mainProfileFull")
  const s = situation(6, [path("h", "people", 1), ...main.slice(1), path("x", "second", 1), path("y", "second", 1), path("z", "prestige", 0)])
  assert.equal(Rules.checkPick(s, empty(), "z4").reason, "maxPaths")
})

test("prestige : rang 4 dès le niveau 5, pour deux points", () => {
  const s = situation(5, [path("z", "prestige", 0)])
  assert.deepEqual(Rules.togglePick(s, empty(), "z4").picks, ["z4"])
  assert.equal(Rules.checkPick({ ...s, level: 4 }, empty(), "z4").reason, "level")
})

test("PV : Lhagva gagne 5 + 2 et passe de 12 à 19 (p. 39)", () => {
  assert.equal(12 + Rules.singleProfileHp({ family: 5 }) + 2, 19)
  assert.equal(Rules.singleProfileHp({ family: 3, prestige: 4, prestigeCount: 1 }), 4)
})

test("PV d'un profil hybride (p. 177)", () => {
  // Combattant et mage : (5 + 3) / 2.
  assert.deepEqual(Rules.hybridHp([{ points: 1, hp: 5 }, { points: 1, hp: 3 }], 5, false), { gain: 4, half: false })
  // Mage et aventurier : 3,5 arrondi à 3, puis à 4.
  const shares = [{ points: 1, hp: 3 }, { points: 1, hp: 4 }]
  const first = Rules.hybridHp(shares, 3, false)
  assert.deepEqual(first, { gain: 3, half: true })
  assert.deepEqual(Rules.hybridHp(shares, 3, first.half), { gain: 4, half: false })
  assert.deepEqual(Rules.hybridHp([], 5, false), { gain: 5, half: false })
})

test("PM : un par sort, et VOL avec le premier sort (p. 42)", () => {
  assert.equal(Rules.manaAfter({ max: 5, vol: 2, spells: 3, delta: 2 }), 7)
  assert.equal(Rules.manaAfter({ max: 0, vol: 2, spells: 0, delta: 1 }), 3)
  assert.equal(Rules.manaAfter({ max: 3, vol: 2, spells: 1, delta: -1 }), 0)
  assert.equal(Rules.manaAfter({ max: 0, vol: 2, spells: 0, delta: 0 }), 0)
})

test("dé évolutif (p. 43)", () => {
  assert.deepEqual([5, 6, 8, 9, 12, 14, 15].map(Rules.evolvingDie), ["d4", "d6", "d6", "d8", "d10", "d10", "d12"])
})

test("historique : une entrée par niveau, et les niveaux manquants signalés", () => {
  const history = Rules.recordLevel(Rules.recordLevel([{ level: 1 }], { level: 3, date: 1 }), { level: 3, date: 2 })
  assert.deepEqual(history, [{ level: 1 }, { level: 3, date: 2 }])
  assert.deepEqual(Rules.fullHistory(history, 3).map(({ entry }) => !!entry), [true, false, true])
})

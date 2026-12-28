/**
 * Outils communs aux tests des défenses. Le calcul est celui du système co2 (module/helpers/damage-rules.mjs), sans Foundry.
 * Par défaut le système est cherché à côté du module, dans `Data/systems/co2` ; sinon, indiquer son chemin dans CO2_PATH.
 */
import assert from "node:assert/strict"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const moduleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const systemRoot = process.env.CO2_PATH ? path.resolve(process.env.CO2_PATH) : path.resolve(moduleRoot, "../../systems/co2")
const importSystem = (file) => import(pathToFileURL(path.join(systemRoot, file)).href)

const { computeEffectiveDamage, mergeDamageDefenses } = await importSystem("module/helpers/damage-rules.mjs")
const { DAMAGE_TYPES } = await importSystem("module/config/damage.mjs")

export { mergeDamageDefenses }
export const ENCOUNTERS_DIR = path.join(moduleRoot, "src/packs/cof-2-base-encounters")
export const ALL_TYPES = Object.keys(DAMAGE_TYPES)

/** Chaque attaque de test inflige 20 DM avant les défenses. */
export const RAW_DAMAGE = 20

/**
 * Construit un attendu : la même valeur pour plusieurs types de dommages.
 * @param {string[]} types
 * @param {number} value
 * @returns {Record<string, number>}
 */
export const each = (types, value) => Object.fromEntries(types.map((type) => [type, value]))

export const PHYSICAL = ["slashing", "piercing", "bludgeoning"]
export const ELEMENTS = ["fire", "cold", "acid", "lightning"]

/** Créatures non vivantes et végétatives : immunisées aux DM de poison et de maladie. */
export const NO_POISON = each(["poison", "disease"], 0)

/**
 * Vérifie les DM subis pour tous les types de dommages : un type absent de `expected` doit infliger les 20 DM.
 * @param {object} defenses Défenses issues de `mergeDamageDefenses`
 * @param {Record<string, number>} expected DM attendus par type, sans qualité
 * @param {Array<[string, string[], number]>} [cases] Attaques avec qualités : [type, qualités, DM attendus]
 */
export function assertDamageTaken(defenses, expected, cases = []) {
  const unknown = [...Object.keys(expected), ...cases.map(([type]) => type)].filter((type) => !ALL_TYPES.includes(type))
  assert.deepEqual(unknown, [], "type de dommages inconnu")
  const plain = ALL_TYPES.map((type) => [type, [], expected[type] ?? RAW_DAMAGE])
  for (const [damageType, qualities, value] of [...plain, ...cases]) {
    const { finalDamage } = computeEffectiveDamage({
      parts: [{ total: RAW_DAMAGE, damageType, qualities }],
      defenses,
      cof2Critical: true,
      minDamageAfterDr: true,
    })
    assert.equal(finalDamage, value, [damageType, ...qualities].join(" + "))
  }
}

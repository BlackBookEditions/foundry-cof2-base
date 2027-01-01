import { MODULE_ID } from "../config/creation.mjs"
import { FLAGS } from "../config/levelup.mjs"
import { recordLevel } from "./levelup-rules.mjs"

/**
 * Historique des niveaux d'un personnage, dans le flag `cof2-base.levelHistory` : une entrée par niveau.
 * Les noms et images sont recopiés, pour rester lisibles quand une capacité ou une voie a été supprimée.
 */

/** @returns {Object[]} Les entrées enregistrées, par niveau croissant. */
export function getLevelHistory(actor) {
  return actor.getFlag(MODULE_ID, FLAGS.history) ?? []
}

/** L'historique du personnage complété d'une entrée, à écrire dans le flag. */
export function withLevelEntry(actor, entry) {
  return recordLevel(getLevelHistory(actor), { date: Date.now(), user: game.user.name, ...entry })
}

/** Ce qu'on garde d'un objet : son nom et son image. */
export function snapshotItem(item) {
  return item ? { name: item.name, img: item.img } : null
}

/**
 * Ce qu'on garde d'une capacité embarquée.
 * @param {Item} capacity
 * @param {Object} [extra] Champs en plus, comme `start`.
 */
export function snapshotCapacity(capacity, extra = {}) {
  const path = capacity.system.path ? fromUuidSync(capacity.system.path) : null
  return { id: capacity.id, name: capacity.name, img: capacity.img, rank: capacity.system.rank, path: path?.name ?? "", spell: !!capacity.system.properties?.spell, ...extra }
}

/** Les deux capacités de rang 1 du profil principal acquises au niveau 1, ou `null` si elles ne sont pas connues. */
export function getStartingCapacities(actor) {
  const first = getLevelHistory(actor).find((entry) => entry.level === 1)
  return first ? first.learned.filter((capacity) => capacity.start).map((capacity) => capacity.id) : null
}

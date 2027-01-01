/**
 * Règles de la création de personnage, en fonctions pures (aucun appel à Foundry) : affectation des
 * séries de caractéristiques, bornes, langues, aperçu des valeurs calculées.
 */

/**
 * Compte les occurrences de chaque valeur d'une liste.
 * @param {number[]} values
 * @returns {Map<number, number>}
 */
function countValues(values) {
  const counts = new Map()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return counts
}

/**
 * Les valeurs de la série encore libres, compte tenu des affectations déjà faites.
 * @param {number[]} series Les sept valeurs de la série.
 * @param {Object<string, number|null>} assigned Valeur affectée par caractéristique (`null` = aucune).
 * @returns {Map<number, number>} Valeur → nombre d'exemplaires restants.
 */
export function remainingValues(series, assigned) {
  const remaining = countValues(series)
  for (const value of Object.values(assigned)) {
    if (value === null || value === undefined) continue
    remaining.set(value, (remaining.get(value) ?? 0) - 1)
  }
  return remaining
}

/**
 * Une affectation est complète quand chaque caractéristique a reçu une valeur et que les valeurs
 * affectées sont exactement celles de la série.
 * @param {number[]} series
 * @param {Object<string, number|null>} assigned
 * @param {string[]} abilityIds
 */
export function isAssignmentComplete(series, assigned, abilityIds) {
  if (!series?.length) return false
  if (abilityIds.some((id) => assigned[id] === null || assigned[id] === undefined)) return false
  return [...remainingValues(series, assigned).values()].every((count) => count === 0)
}

/**
 * Affectation de la méthode rapide (p. 28) : les trois plus fortes valeurs de la série dans les
 * caractéristiques clés du profil, dans l'ordre ; les autres restent à affecter.
 * @param {number[]} series
 * @param {string[]} keyAbilities
 * @param {string[]} abilityIds
 * @returns {Object<string, number|null>}
 */
export function quickAssignment(series, keyAbilities, abilityIds) {
  const sorted = [...series].sort((a, b) => b - a)
  const assigned = Object.fromEntries(abilityIds.map((id) => [id, null]))
  keyAbilities.slice(0, 3).forEach((id, index) => (assigned[id] = sorted[index]))
  return assigned
}

/**
 * Sépare les ajustements d'un peuple en ajustements fixes et en groupes de choix, comme le fait la
 * fenêtre de choix du système (`choiceGroup` > 0 : un seul ajustement du groupe s'applique).
 * @param {{subtype: string, target: string, value: string, choiceGroup?: number}[]} modifiers
 * @returns {{fixed: Object<string, number>, groups: {key: string, options: {index: number, target: string, value: number}[]}[]}}
 *   `index` est la position de l'ajustement dans `modifiers`.
 */
export function splitPeopleModifiers(modifiers = []) {
  const fixed = {}
  const groups = new Map()
  for (const [index, modifier] of modifiers.entries()) {
    if (modifier.subtype !== "ability") continue
    const value = Number(modifier.value) || 0
    if (modifier.choiceGroup > 0) {
      if (!groups.has(modifier.choiceGroup)) groups.set(modifier.choiceGroup, [])
      groups.get(modifier.choiceGroup).push({ index, target: modifier.target, value })
    } else {
      fixed[modifier.target] = (fixed[modifier.target] ?? 0) + value
    }
  }
  return { fixed, groups: [...groups].map(([group, options]) => ({ key: `g${group}`, options })) }
}

/**
 * Ne garde que les choix d'ajustement encore valables.
 * @param {{key: string, options: {index: number, target: string}[]}[]} groups
 * @param {Object<string, number|string>} choices Index de l'ajustement choisi, par groupe.
 * @param {string[]|null} allowed Caractéristiques permises (les plus faibles pour l'humain), ou `null`.
 * @returns {Object<string, number>}
 */
export function validPeopleChoices(groups, choices = {}, allowed = null) {
  const valid = {}
  for (const { key, options } of groups) {
    if ([null, undefined, ""].includes(choices?.[key])) continue
    const option = options.find(({ index }) => index === Number(choices[key]))
    if (option && (!allowed || allowed.includes(option.target))) valid[key] = option.index
  }
  return valid
}

/**
 * L'ajustement total de chaque caractéristique : les ajustements fixes et les choix faits.
 * @param {Object<string, number>} fixed
 * @param {{key: string, options: {index: number, target: string, value: number}[]}[]} groups
 * @param {Object<string, number>} choices
 * @returns {Object<string, number>}
 */
export function peopleAdjustments(fixed, groups, choices) {
  const total = { ...fixed }
  for (const { key, options } of groups) {
    const option = options.find(({ index }) => index === choices[key])
    if (option) total[option.target] = (total[option.target] ?? 0) + option.value
  }
  return total
}

/**
 * Les deux caractéristiques les plus faibles, pour le +1 de l'humain (p. 28). En cas d'égalité
 * au-delà de la deuxième place, toutes les caractéristiques à égalité sont proposées.
 * @param {Object<string, number|null>} values
 * @returns {string[]}
 */
export function weakestAbilities(values) {
  const entries = Object.entries(values).filter(([, value]) => value !== null && value !== undefined)
  if (entries.length < 2) return []
  const sorted = entries.map(([, value]) => value).sort((a, b) => a - b)
  const threshold = sorted[1]
  return entries.filter(([, value]) => value <= threshold).map(([id]) => id)
}

/**
 * Les caractéristiques hors bornes après application des ajustements fixes du peuple.
 * @param {Object<string, number|null>} values Valeurs finales connues.
 * @param {{min: number, max: number}} bounds
 * @returns {string[]}
 */
export function outOfBounds(values, bounds) {
  return Object.entries(values)
    .filter(([, value]) => value !== null && value !== undefined && (value < bounds.min || value > bounds.max))
    .map(([id]) => id)
}

/**
 * Coût d'une langue pour un profil donné.
 * @param {{cost?: number, freeFor?: string[]}} language
 * @param {string} profileSlug
 */
export function languageCost(language, profileSlug) {
  if (!language?.cost) return 1
  return language.freeFor?.includes(profileSlug) ? 1 : language.cost
}

/**
 * Nombre de langues supplémentaires : une par point d'INT positif (p. 36).
 * @param {number} int
 */
export function languageBudget(int) {
  return Math.max(0, int ?? 0)
}

/**
 * Aperçu des valeurs calculées au niveau 1 (p. 30-32), avant capacités et armure.
 * @param {Object<string, number>} abilities Valeurs finales.
 * @param {{hp: number, recoveryDice: string, fortune: number, recovery: number}} family
 * @param {number} spells Nombre de sorts appris.
 */
export function previewValues(abilities, family, spells) {
  const level = 1
  const value = (id) => abilities[id] ?? 0
  return {
    hp: 2 * (family?.hp ?? 0) + value("con"),
    recovery: { count: Math.max(0, 2 + value("con") + (family?.recovery ?? 0)), dice: family?.recoveryDice ?? "" },
    fortune: 2 + value("cha") + (family?.fortune ?? 0),
    mana: spells > 0 ? value("vol") + spells : 0,
    init: 10 + value("per"),
    def: 10 + value("agi"),
    melee: level + value("for"),
    ranged: level + value("agi"),
    magic: level + value("vol"),
  }
}

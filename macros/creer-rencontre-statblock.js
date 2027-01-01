/**
 * Macro de script Foundry (système co2) : créer un acteur « rencontre » à partir d'un statblock COF2 collé.
 *
 * Usage : créer une macro de type « Script », y coller tout ce fichier, l'exécuter, coller UN statblock du livre
 * dans la fenêtre, cliquer sur « Créer ».
 *
 * Format attendu (Bestiaire COF2) :
 *   Aigle commun
 *   | NC 1/2
 *   taille petite                       (ou « créature humanoïde · taille grande »)
 *   AGI +3* CON +2 FOR -3 PER +4* CHA +0 INT -4 VOL +0        (* = dé bonus)
 *   S Défense 13
 *   V Points de vigueur 3
 *   I Initiative 16
 *   Serres +3 · DM 1d4
 *   Vol rapide :
 *   La créature obtient une action de mouvement…
 *
 * Les capacités sont reprises du compendium cof2-base.cof-2-base-items quand leur nom existe, sinon créées en texte.
 * Le même fichier est chargeable sous node (`require`) pour tester `parseStatblock` hors Foundry.
 */

const PACK_ID = "cof2-base.cof-2-base-items"
const CAPACITY_FOLDERS = ["Capacités des rencontres", "Capacité de base"]
const ABILITIES = ["for", "agi", "con", "per", "cha", "int", "vol"]
const SIZES = { "très petite": "verySmall", minuscule: "tiny", petite: "small", moyenne: "medium", grande: "large", énorme: "huge", colossale: "colossal" }

// #region Analyse du texte (pure, sans API Foundry)

const NC_LINE_RE = /^(?:(.*?)\s*\|\s*)?NC\s*(\d+(?:\s*\/\s*\d+)?)\b/
const ABILITY_RE = /\b(FOR|AGI|CON|PER|CHA|INT|VOL)\s*([+\-−–]\s*\d+)\s*(\*)?/g
const DEF_RE = /(?:^|\s)(?:S\s+)?(?:D[ée]fense|DEF)\s*:?\s*(\d+)/i
const HP_RE = /(?:^|\s)(?:V\s+)?(?:Points? de (?:vigueur|vie)|PV)\s*:?\s*(\d+)/i
const INIT_RE = /(?:^|\s)(?:I\s+)?(?:Initiative|Init\.?)\s*:?\s*(\d+)/i
const ATTACK_RE = /^(.+?)\s+([+\-−–]\s*\d+)\s*(?:[·•|]\s*)?(?:DM\s*(.*))?$/
const DAMAGE_RE = /^((?:\d*d\d+°?|\d+)(?:\s*[+\-]\s*(?:\d*d\d+°?|\d+))*)\s*(.*)$/i
const TITLE_RE = /^([A-ZÀ-ÖØ-Þ][^:.!?\[@]{0,60}?)\s*:\s*(.*)$/

const ACRONYMS = new Set(["DM", "PV", "RD", "DEF", "NC", "PJ", "FOR", "AGI", "CON", "PER", "CHA", "INT", "VOL"])

/** « ARAIGNÉE GÉANTE » → « Araignée géante » ; un texte déjà en casse mixte est laissé tel quel. */
function tidyCase(text) {
  if (/[a-zà-öø-ÿ]/.test(text)) return text
  const words = text.split(" ").map((w) => (ACRONYMS.has(w) || /^\(.\)$/.test(w) ? w : w.toLowerCase()))
  return words.join(" ").replace(/^./, (c) => c.toUpperCase())
}

/** Retire les lettres isolées laissées par les pictogrammes du PDF (« W W ARAIGNÉE ») puis normalise la casse. */
const cleanName = (raw) => tidyCase(raw.replace(/^(?:[A-Z]\s+)+(?=\S{2,})/, "").trim())

const toSigned = (str) => str.replace(/[−–]/g, "-").replace(/\s+/g, "")

/**
 * Analyse un statblock COF2 collé.
 * @param {string} text Le texte du statblock
 * @returns {{name:string, nc:number, category:string, size:string, abilities:object, def:number, hp:number, init:number, dr:number,
 *   notes:string[], attacks:object[], capacities:{name:string,text:string}[], warnings:string[], errors:string[]}}
 */
function parseStatblock(text) {
  const warnings = []
  const errors = []
  let lines = String(text ?? "")
    .split(/\r?\n/)
    .map((l) => l.replace(/[\u00a0\t]+/g, " ").replace(/ {2,}/g, " ").replace(/[\u2010-\u2012\u2212]/g, "-").trim())
    .filter(Boolean)

  const result = { name: "", nc: 0, category: "living", size: "medium", abilities: {}, def: null, hp: null, init: null, dr: 0, notes: [], attacks: [], capacities: [], warnings, errors }

  // 1. Ligne « | NC x » : le nom est avant sur la même ligne, ou sur la ligne précédente
  const ncIndex = lines.findIndex((l) => NC_LINE_RE.test(l))
  if (ncIndex < 0) {
    errors.push("Ligne « NC » introuvable : le collage ne ressemble pas à un statblock COF2.")
    return result
  }
  const ncMatch = lines[ncIndex].match(NC_LINE_RE)
  const inlineName = ncMatch[1]?.trim()
  const nameLine = inlineName || lines[ncIndex - 1]
  if (!nameLine) errors.push("Nom de la créature introuvable (attendu juste avant la ligne « NC »).")
  result.name = cleanName(nameLine ?? "")
  const skipped = inlineName ? ncIndex : ncIndex - 1
  if (skipped > 0) warnings.push(`${skipped} ligne(s) avant le nom ignorée(s).`)
  const [num, den] = ncMatch[2].split("/").map((n) => Number(n.trim()))
  result.nc = den ? num / den : num

  // 2. Un deuxième statblock collé par erreur : on s'arrête avant son nom
  lines = lines.slice(ncIndex + 1)
  const nextNc = lines.findIndex((l) => NC_LINE_RE.test(l))
  if (nextNc >= 0) {
    const inline = NC_LINE_RE.exec(lines[nextNc])[1]?.trim()
    lines.length = inline ? nextNc : Math.max(0, nextNc - 1)
    warnings.push("Plusieurs statblocks détectés : seul le premier est importé.")
  }

  // 3. En-tête : caractéristiques, défense, PV, initiative, catégorie/taille, jusqu'à ce que tout soit lu
  const headerDone = () => ABILITIES.every((a) => a in result.abilities) && result.def !== null && result.hp !== null && result.init !== null
  let i = 0
  for (; i < lines.length && !headerDone(); i++) {
    const line = lines[i]
    let matched = false
    for (const m of line.matchAll(ABILITY_RE)) {
      result.abilities[m[1].toLowerCase()] = { base: Number(toSigned(m[2])), superior: !!m[3] }
      matched = true
    }
    for (const [re, key] of [[DEF_RE, "def"], [HP_RE, "hp"], [INIT_RE, "init"]]) {
      const m = line.match(re)
      if (!m) continue
      result[key] = Number(m[1])
      matched = true
      // Suite éventuelle : « (RD 5) » = réduction des DM ; toute autre parenthèse ou « à 100 » n'est pas modélisée
      const tail = line.slice(m.index + m[0].length).match(/^\s*(\(\s*RD\s*(\d+)\s*\)|\([^)]*\)|à\s*\d+)/i)
      if (tail?.[2]) result.dr = Number(tail[2])
      else if (tail) warnings.push(`« ${m[0].trim()} ${tail[1]} » : seule la première valeur (${m[1]}) est retenue.`)
    }
    if (matched) continue
    if (/(^|·\s*)(créature|taille)\b/i.test(line)) {
      if (/non[- ]vivant/i.test(line)) result.category = "undead"
      else if (/humano/i.test(line)) result.category = "humanoid"
      else if (/v[ée]g[ée]tal|plante/i.test(line)) result.category = "plant"
      const size = line.match(/taille\s+(très petite|minuscule|petite|moyenne|grande|énorme|colossale)/i)
      if (size) result.size = SIZES[size[1].toLowerCase()]
      continue
    }
    if (parseAttackLine(line) || matchTitle(line)) break
    result.notes.push(line)
  }
  for (const a of ABILITIES) if (!(a in result.abilities)) errors.push(`Caractéristique ${a.toUpperCase()} introuvable.`)
  if (result.def === null) errors.push("Défense introuvable.")
  if (result.hp === null) errors.push("Points de vigueur introuvables.")
  if (result.init === null) errors.push("Initiative introuvable.")

  // 4. Corps : attaques (avant la première capacité) puis capacités « Titre : texte »
  let current = null
  for (; i < lines.length; i++) {
    const line = lines[i]
    const last = result.attacks.at(-1)
    if (!current && last && (last.extra.match(/\(/g)?.length ?? 0) > (last.extra.match(/\)/g)?.length ?? 0)) {
      last.extra = `${last.extra} ${line}`
      continue
    }
    const attack = current ? null : parseAttackLine(line)
    if (attack) {
      result.attacks.push(attack)
      continue
    }
    // Un titre sans texte réclame la ligne suivante comme texte, même si elle ressemble à un titre
    const title = current && !current.text ? null : matchTitle(line)
    if (title) {
      current = title
      result.capacities.push(current)
    } else if (current) {
      current.text = current.text ? `${current.text} ${line}` : line
    } else {
      warnings.push(`Ligne non reconnue : « ${line} »`)
    }
  }
  if (!result.attacks.length) warnings.push("Aucune attaque reconnue.")
  return result
}

/**
 * @param {string} line
 * @returns {{name:string, kind:"melee"|"ranged"|"magic", bonus:string, damage:string, extra:string, range:number|null}|null}
 */
function parseAttackLine(line) {
  const m = line.match(ATTACK_RE)
  if (!m) return null
  const name = m[1].trim()
  const rangeMatch = name.match(/\((?:portée\s*)?(\d+)\s*m\)/i)
  const range = rangeMatch ? Number(rangeMatch[1]) : null
  let kind = "melee"
  if (/^attaque magique/i.test(name)) kind = "magic"
  else if (range || /^attaque à distance/i.test(name)) kind = "ranged"
  const dm = m[3]?.trim() ? m[3].trim().match(DAMAGE_RE) : null
  return { name, kind, bonus: toSigned(m[2]), damage: dm ? dm[1].replace(/\s+/g, "") : "", extra: dm ? dm[2].trim() : (m[3]?.trim() ?? ""), range }
}

/**
 * @param {string} line
 * @returns {{name:string, text:string}|null}
 */
function matchTitle(line) {
  const m = line.match(TITLE_RE)
  if (!m || m[1].trim().split(/\s+/).length > 7) return null
  return { name: tidyCase(m[1].trim()), text: m[2].trim() }
}

// #endregion

// #region Compendium de capacités

const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
const stripParens = (s) => s.replace(/\([^)]*\)\s*$/, "").trim()

/**
 * Construit la fonction de correspondance nom → capacité du compendium.
 * Nom identique d'abord (dossier prioritaire en cas de doublon), puis nom sans paramètre final (« Charge (15) » → « Charge (13) »),
 * accepté seulement s'il est sans ambiguïté (« Résistance » ne doit pas devenir « Résistance (Golem) » au hasard).
 * @param {{_id:string, name:string, folder:string}[]} entries Capacités candidates
 * @param {string} [priorityFolderId] Dossier à préférer entre homonymes
 * @returns {(name:string) => {entry:object, approximate:boolean}|{ambiguous:string[]}|null}
 */
function makeCapacityMatcher(entries, priorityFolderId) {
  const exact = new Map()
  const loose = new Map()
  const add = (map, key, entry) => map.set(key, [...(map.get(key) ?? []), entry])
  for (const entry of entries) {
    add(exact, normalize(entry.name), entry)
    add(loose, normalize(stripParens(entry.name)), entry)
  }
  return (name) => {
    const same = exact.get(normalize(name))
    if (same) return { entry: same.find((e) => e.folder === priorityFolderId) ?? same[0], approximate: false }
    const near = loose.get(normalize(stripParens(name)))
    if (!near) return null
    return near.length === 1 ? { entry: near[0], approximate: true } : { ambiguous: near.map((e) => e.name) }
  }
}

/**
 * Charge les capacités de créatures du compendium (dossiers « Capacités des rencontres » et « Capacité de base » uniquement :
 * ce sont les seuls que le bestiaire utilise, les capacités de voies de PJ n'ont rien à faire sur un monstre).
 * @returns {Promise<{pack:object, match:ReturnType<typeof makeCapacityMatcher>}|null>} null si le compendium est absent
 */
async function buildCapacityResolver() {
  const pack = game.packs.get(PACK_ID)
  if (!pack) return null
  const index = await pack.getIndex({ fields: ["folder"] })
  const folderIds = new Set(pack.folders.filter((f) => CAPACITY_FOLDERS.includes(f.name)).map((f) => f.id))
  const priority = pack.folders.find((f) => f.name === CAPACITY_FOLDERS[0])?.id
  const entries = index.filter((e) => e.type === "capacity" && folderIds.has(e.folder))
  return { pack, match: makeCapacityMatcher(entries, priority) }
}

// #endregion

// #region Création dans Foundry

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const paragraph = (s) => (s ? `<p>${esc(s)}</p>` : "")

function buildAttackData(atk) {
  const actionType = { melee: "melee", ranged: "ranged", magic: "magical" }[atk.kind]
  return {
    name: atk.name,
    type: "attack",
    img: "icons/svg/sword.svg",
    system: {
      description: paragraph(atk.extra),
      subtype: atk.kind,
      learned: true,
      properties: { spell: false, reloadable: false },
      range: atk.range ? { value: atk.range, unit: "m" } : { value: null, unit: "" },
      actions: [
        {
          indice: 0,
          label: "",
          chatFlavor: "",
          type: actionType,
          img: "icons/svg/d20-highlight.svg",
          properties: { activable: true, enabled: false, temporary: false, visible: false },
          conditions: [{ predicate: "isOwned" }],
          resolvers: [
            {
              type: "attack",
              skill: { formula: atk.bonus, crit: "20", difficulty: "@cible.def" },
              dmg: { formula: atk.damage },
              target: { type: "none", number: 0, scope: "all" },
            },
          ],
          modifiers: [],
        },
      ],
    },
  }
}

/**
 * Crée l'acteur `encounter` et ses items.
 * @param {ReturnType<typeof parseStatblock>} parsed
 * @returns {Promise<{actor:Actor, warnings:string[]}>}
 */
async function createEncounter(parsed) {
  const warnings = [...parsed.warnings]

  const actor = await Actor.create({
    name: parsed.name,
    type: "encounter",
    system: {
      abilities: Object.fromEntries(ABILITIES.map((a) => [a, parsed.abilities[a]])),
      attributes: { nc: parsed.nc, hp: { base: parsed.hp, value: parsed.hp } },
      combat: { def: { base: parsed.def }, init: { base: parsed.init }, dr: { base: parsed.dr } },
      details: { category: parsed.category, size: parsed.size, notes: { public: parsed.notes.map(paragraph).join("") } },
    },
    prototypeToken: { disposition: CONST.TOKEN_DISPOSITIONS.HOSTILE },
  })

  // Attaques : créées d'un bloc, puis on recâble la `source` de leurs actions sur l'UUID définitif
  if (parsed.attacks.length) {
    const created = await actor.createEmbeddedDocuments("Item", parsed.attacks.map(buildAttackData))
    await actor.updateEmbeddedDocuments(
      "Item",
      created.map((item) => ({ _id: item.id, "system.actions": item.toObject().system.actions.map((a) => ({ ...a, source: item.uuid })) })),
    )
  }

  // Capacités : celles du compendium via addCapacity (recâble sources/modifiers), les autres en texte
  const resolver = await buildCapacityResolver()
  if (!resolver && parsed.capacities.length) warnings.push(`Compendium ${PACK_ID} introuvable : capacités créées en texte seul.`)
  const textOnly = []
  for (const cap of parsed.capacities) {
    const hit = resolver?.match(cap.name)
    if (hit?.entry) {
      const doc = await resolver.pack.getDocument(hit.entry._id)
      await actor.addCapacity(doc, null)
      if (hit.approximate) warnings.push(`« ${cap.name} » : reprise de « ${hit.entry.name} » du compendium, vérifier le paramètre.`)
    } else {
      if (hit?.ambiguous) warnings.push(`« ${cap.name} » : plusieurs capacités du compendium correspondent (${hit.ambiguous.join(", ")}), créée en texte.`)
      else if (resolver) warnings.push(`« ${cap.name} » : absente du compendium, créée en texte.`)
      textOnly.push({ name: cap.name, type: "capacity", system: { description: paragraph(cap.text), learned: true, path: null } })
    }
  }
  if (textOnly.length) await actor.createEmbeddedDocuments("Item", textOnly)

  return { actor, warnings }
}

async function main() {
  const { DialogV2 } = foundry.applications.api
  if (!Actor.canUserCreate(game.user)) return ui.notifications.error("Vous n'avez pas la permission de créer des acteurs.")

  const text = await DialogV2.prompt({
    window: { title: "Créer une rencontre depuis un statblock", icon: "fa-solid fa-dragon" },
    position: { width: 640 },
    content: `<div class="form-group stacked">
      <label>Collez un statblock du Bestiaire COF2</label>
      <textarea name="statblock" rows="18" style="width:100%;font-family:monospace" autofocus></textarea>
    </div>`,
    ok: { label: "Créer", icon: "fa-solid fa-check", callback: (event, button) => button.form.elements.statblock.value },
    rejectClose: false,
  })
  if (!text?.trim()) return

  const parsed = parseStatblock(text)
  if (parsed.errors.length) {
    return DialogV2.prompt({
      window: { title: "Statblock illisible", icon: "fa-solid fa-triangle-exclamation" },
      content: `<p>Rien n'a été créé :</p><ul>${parsed.errors.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>`,
      ok: { label: "Fermer" },
      rejectClose: false,
    })
  }

  try {
    const { actor, warnings } = await createEncounter(parsed)
    ui.notifications.info(`Rencontre « ${actor.name} » créée.`)
    actor.sheet.render(true)
    if (warnings.length) {
      console.warn("Statblock | avertissements", warnings)
      await DialogV2.prompt({
        window: { title: `${actor.name} : à vérifier`, icon: "fa-solid fa-triangle-exclamation" },
        content: `<ul>${warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>`,
        ok: { label: "Fermer" },
        rejectClose: false,
      })
    }
  } catch (err) {
    console.error(err)
    ui.notifications.error(`Création impossible : ${err.message}`)
  }
}

// #endregion

if (typeof game === "undefined") module.exports = { parseStatblock, parseAttackLine, matchTitle, makeCapacityMatcher }
else main()

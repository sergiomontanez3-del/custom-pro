// Importar y exportar la lista de precios del catálogo desde CSV o Excel (.xlsx).
// Funciones puras (sin pantalla) para poder probarlas: leer tabla → emparejar con el catálogo → vista previa.
import JSZip from 'jszip'
import { STAGES } from './data'

// ---------- Lectura de archivos ----------
export function parseCSV(text) {
  const t = text.replace(/^\ufeff/, '')
  const first = t.split(/\r?\n/, 1)[0] || ''
  const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0]
  const rows = []; let row = [], cur = '', q = false
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += ch }
    else if (ch === '"' && cur === '') q = true // solo abre comillas al inicio de la celda: 92-5/8" en medio es una pulgada
    else if (ch === delim) { row.push(cur); cur = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = '' }
    else cur += ch
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row) }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''))
}

const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const colIdx = (ref) => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1 }

/** Primera hoja de un .xlsx → matriz de celdas (texto o número). Maneja textos compartidos y en línea. */
export async function parseXLSX(buf) {
  const z = await JSZip.loadAsync(buf)
  const names = Object.keys(z.files)
  const sheetName = names.filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]))[0]
  if (!sheetName) throw new Error('No encontré una hoja en el archivo de Excel.')
  const shared = []
  if (z.files['xl/sharedStrings.xml']) {
    const x = await z.file('xl/sharedStrings.xml').async('string')
    for (const m of x.matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(unesc([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')))
  }
  const xml = await z.file(sheetName).async('string')
  const rows = []
  for (const rm of xml.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)) {
    const row = []
    for (const cm of rm[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1], body = cm[2] || ''
      const ref = attrs.match(/r="([A-Z]+\d+)"/)?.[1]; const type = attrs.match(/t="(\w+)"/)?.[1]
      let v = ''
      if (type === 'inlineStr') v = unesc([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(''))
      else { const raw = body.match(/<v>([\s\S]*?)<\/v>/)?.[1]; if (raw !== undefined) v = type === 's' ? shared[+raw] ?? '' : type === 'str' || type === 'b' || type === 'e' ? unesc(raw) : Number(raw) }
      if (ref) row[colIdx(ref)] = v
    }
    rows.push(Array.from(row, (c) => (c === undefined ? '' : c)))
  }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''))
}

export async function readTable(file) {
  if (file.size > 5e6) throw new Error('El archivo es muy grande (máximo 5 MB). Sube solo la lista de precios.')
  const name = (file.name || '').toLowerCase()
  if (name.endsWith('.xlsx')) return parseXLSX(await file.arrayBuffer())
  if (name.endsWith('.xls')) throw new Error('Guarda el archivo como .xlsx o .csv y vuelve a subirlo (el formato .xls antiguo no se lee).')
  return parseCSV(await file.text())
}

// ---------- Números y textos ----------
/** "$1,234.56", "1.234,56", "1 234,56", "12,5" → número; vacío o ilegible → null. */
export function parsePrice(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : null
  let s = String(v ?? '').replace(/[^\d.,-]/g, '')
  if (!/\d/.test(s) || s.includes('-')) return null
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.')
  if (lc >= 0 && ld >= 0) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  else if (lc >= 0) s = /,\d{1,2}$/.test(s) && s.split(',').length === 2 ? s.replace(',', '.') : s.replace(/,/g, '')
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? n : null
}
export const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

const HEAD = {
  key: ['codigo', 'clave', 'key', 'id', 'code'],
  sku: ['sku', 'item', 'part', 'parte', 'modelo', 'model', 'upc'],
  name: ['nombre', 'material', 'descripcion', 'description', 'producto', 'product', 'name', 'articulo', 'nombre es', 'nombre espanol'],
  name_en: ['name en', 'nombre en', 'english', 'ingles', 'nombre ingles'],
  price: ['precio', 'price', 'costo', 'cost', 'unit price', 'precio unitario', 'unitario', 'cad'],
  unit: ['unidad', 'unit', 'uom', 'um'],
  supplier: ['proveedor', 'supplier', 'vendor', 'tienda', 'store'],
  stage: ['etapa', 'stage', 'fase'],
}
/** Detecta la fila de encabezados y qué columna es cuál. */
export function detectColumns(rows) {
  for (let r = 0; r < Math.min(rows.length, 6); r++) {
    const cols = {}
    rows[r].forEach((h, i) => {
      const n = norm(h)
      for (const [k, syn] of Object.entries(HEAD)) if (!(k in cols) && syn.includes(n)) cols[k] = i
    })
    if ('price' in cols && ('name' in cols || 'key' in cols || 'sku' in cols)) return { head: r, cols }
  }
  return null
}
const stageFrom = (v) => {
  if (v === '' || v == null) return null
  if (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) < STAGES.length && String(v).trim() !== '') return Number(v)
  const n = norm(v); const i = STAGES.findIndex((s) => s.slice(0, 2).some((x) => norm(x) === n)); return i >= 0 ? i : null
}

/**
 * Empareja filas del archivo con el catálogo: por código, luego SKU, luego nombre (es o en).
 * → { updates, adds, skipped }: nada se guarda aquí; es la vista previa que el administrador confirma.
 */
export function matchRows(rows, cat) {
  const d = detectColumns(rows)
  if (!d) return { error: 'No encontré columnas de nombre (o código) y de precio. Usa los encabezados "Nombre" y "Precio".', updates: [], adds: [], skipped: [] }
  const { head, cols } = d
  const byKey = new Map(cat.map((m) => [norm(m.key), m]))
  const bySku = new Map(cat.filter((m) => m.sku).map((m) => [norm(m.sku), m]))
  const byName = new Map(); cat.forEach((m) => { byName.set(norm(m.name_es), m); byName.set(norm(m.name_en), m) })
  const out = { updates: [], adds: [], skipped: [] }; const seen = new Set()
  rows.slice(head + 1).forEach((r, i) => {
    const line = head + i + 2
    const get = (k) => (k in cols ? r[cols[k]] : '')
    const name = String(get('name')).trim(), key = String(get('key')).trim(), sku = String(get('sku')).trim()
    const price = parsePrice(get('price'))
    if (!name && !key && !sku) return
    if (price === null) { out.skipped.push({ line, label: name || key || sku, why: 'Precio vacío o ilegible' }); return }
    const m = (key && byKey.get(norm(key))) || (sku && bySku.get(norm(sku))) || (name && byName.get(norm(name))) || (get('name_en') && byName.get(norm(get('name_en'))))
    const extra = { unit: String(get('unit')).trim(), supplier: String(get('supplier')).trim(), sku, stage: stageFrom(get('stage')) }
    if (m) {
      if (seen.has(m.id || m.key)) { out.skipped.push({ line, label: name || key, why: 'Repetido en el archivo (se usa la primera fila)' }); return }
      seen.add(m.id || m.key)
      out.updates.push({ m, old: Number(m.price) || 0, price, same: Math.abs((Number(m.price) || 0) - price) < 0.005, extra, line })
    } else if (name) {
      out.adds.push({ name, name_en: String(get('name_en')).trim() || name, price, extra, line })
    } else out.skipped.push({ line, label: key || sku, why: 'No existe en tu catálogo y no trae nombre' })
  })
  return out
}

/** Filas listas para guardar en `materials` (upsert por company_id + key). */
export function buildUpserts({ updates, adds, company_id, defaultStage, existingKeys }) {
  const rows = updates.map(({ m, price, extra }) => ({
    company_id, key: m.key, name_es: m.name_es, name_en: m.name_en,
    unit: extra.unit || m.unit || '', stage: m.stage ?? 0, price,
    supplier: extra.supplier || m.supplier || null, sku: extra.sku || m.sku || null,
  }))
  const used = new Set(existingKeys)
  adds.forEach((a) => {
    const base = 'c_' + (norm(a.name).replace(/ /g, '_').slice(0, 40) || 'item'); let k = base, n = 2
    while (used.has(k)) k = base + '_' + n++
    used.add(k)
    rows.push({ company_id, key: k, name_es: a.name, name_en: a.name_en, unit: a.extra.unit || '', stage: a.extra.stage ?? defaultStage, price: a.price, supplier: a.extra.supplier || null, sku: a.extra.sku || null })
  })
  return rows
}

/** Catálogo actual → filas para exportar (CSV/Excel) y volver a importar. */
export function catalogRows(cat, lang = 'es') {
  const es = lang === 'es'
  const head = es ? ['Código', 'Nombre', 'Name EN', 'Unidad', 'Precio', 'Proveedor', 'SKU', 'Etapa'] : ['Code', 'Name', 'Name EN', 'Unit', 'Price', 'Supplier', 'SKU', 'Stage']
  return [head, ...cat.map((m) => [m.key, m.name_es, m.name_en, m.unit || '', Number(m.price) || 0, m.supplier || '', m.sku || '', STAGES[m.stage]?.[es ? 0 : 1] || ''])]
}

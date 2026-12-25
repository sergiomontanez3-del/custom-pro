// Lógica pura de Proveedores, Inventario y Cronograma (sin React ni red), para poder probarla aparte.
import { detectColumns, norm, parsePrice } from './pricelist'
import { dayNum } from './tasklogic'

const arr = (x) => (Array.isArray(x) ? x : []).filter((v) => v && typeof v === 'object')
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
const r3 = (n) => Math.round(n * 1000) / 1000

// ---------- Proveedores ----------
export function filterSuppliers(list, { province = '', q = '' } = {}) {
  const k = norm(q)
  return arr(list)
    .filter((s) => (!province || s.province === province)
      && (!k || norm([s.name, s.city, s.categories, s.notes].join(' ')).includes(k)))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'))
}
export const countByProvince = (list) => arr(list).reduce((m, s) => ((m[s.province] = (m[s.province] || 0) + 1), m), {})

/** Filas de un CSV/XLSX → artículos de catálogo en centavos. Nada se guarda aquí. */
export function catalogFromRows(rows) {
  const d = detectColumns(rows)
  if (!d) return { error: 'No encontré columnas de nombre y de precio. Usa los encabezados "Nombre" y "Precio".', items: [], skipped: [] }
  const { head, cols } = d
  const out = { items: [], skipped: [] }
  const seen = new Set()
  rows.slice(head + 1).forEach((r, i) => {
    const line = head + i + 2
    const get = (k) => (k in cols ? String(r[cols[k]] ?? '').trim() : '')
    const name = (get('name') || get('sku') || get('key')).slice(0, 200)
    if (!name && !get('price')) return
    const price = parsePrice(get('price'))
    if (!name) { out.skipped.push({ line, label: '', why: 'Sin nombre' }); return }
    if (price === null) { out.skipped.push({ line, label: name, why: 'Precio vacío o ilegible' }); return }
    if (price > 1000000) { out.skipped.push({ line, label: name, why: 'Precio demasiado alto' }); return }
    const unit = get('unit').slice(0, 30), sku = get('sku').slice(0, 60)
    const k = norm(name) + '|' + norm(unit)
    if (seen.has(k)) { out.skipped.push({ line, label: name, why: 'Repetido en el archivo (se usa la primera fila)' }); return }
    seen.add(k)
    out.items.push({ name, unit, sku, price_cents: Math.round(price * 100) })
  })
  return out
}

/** Une los artículos de todos los proveedores por nombre+unidad y marca el más barato. */
export function comparePrices(items, suppliers, { province = '', q = '' } = {}) {
  const sup = new Map(arr(suppliers).map((s) => [s.id, s]))
  const k = norm(q)
  const groups = new Map()
  arr(items).forEach((it) => {
    const s = sup.get(it.supplier_id)
    if (!s || (province && s.province !== province)) return
    if (k && !norm(it.name).includes(k)) return
    const key = norm(it.name) + '|' + norm(it.unit)
    if (!groups.has(key)) groups.set(key, { name: it.name, unit: it.unit || '', offers: [] })
    groups.get(key).offers.push({ supplier: s, item: it, price_cents: Math.max(0, Math.round(num(it.price_cents))) })
  })
  return [...groups.values()].map((g) => {
    g.offers.sort((a, b) => a.price_cents - b.price_cents)
    const best = g.offers[0].price_cents
    const worst = g.offers[g.offers.length - 1].price_cents
    return { ...g, best, saving: worst - best, offers: g.offers.map((o) => ({ ...o, isBest: o.price_cents === best && g.offers.length > 1 })) }
  }).sort((a, b) => b.offers.length - a.offers.length || a.name.localeCompare(b.name, 'es'))
}
export const supplierText = (s, lang = 'es') => [s.name, s.city, s.phone, s.email, s.website].filter(Boolean).join(' · ')

// ---------- Inventario ----------
/** out = en cero · low = en o bajo el mínimo · ok */
export function stockState(it) {
  const q = num(it?.qty), m = num(it?.min_qty)
  if (q <= 0) return 'out'
  if (m > 0 && q <= m) return 'low'
  return 'ok'
}
export const lowStock = (items) => arr(items).filter((i) => stockState(i) !== 'ok')
/** Cuánto comprar para quedar en el doble del mínimo (o 1 si no hay mínimo). */
export const suggestQty = (it) => {
  const m = num(it?.min_qty)
  return r3(Math.max(m > 0 ? m * 2 - num(it?.qty) : 1, 0))
}
export function validMove(it, delta, reason) {
  const d = num(delta)
  if (!(d !== 0)) return 'Escribe una cantidad'
  if (reason === 'in' && d < 0) return 'Una entrada debe ser positiva'
  if (reason === 'out' && d > 0) return 'Una salida debe ser negativa'
  if (num(it?.qty) + d < 0) return 'Existencias insuficientes'
  return ''
}
export const fmtQty = (n) => { const v = r3(num(n)); return Number.isInteger(v) ? String(v) : String(v) }
/** ¿Ya hay una tarea de compra abierta para este artículo? Evita duplicar. */
export const hasOpenBuy = (tasks, item) =>
  arr(tasks).some((t) => t.kind === 'buy' && t.status !== 'done' && t.material_key === 'stock:' + item.id)
export function stockText(items, lang = 'es', company = '') {
  const es = lang !== 'en'
  const head = es ? `Inventario bajo${company ? ' · ' + company : ''}` : `Low stock${company ? ' · ' + company : ''}`
  return [head, ...lowStock(items).map((i) => `• ${i.name}: ${fmtQty(i.qty)}${i.unit ? ' ' + i.unit : ''} (${es ? 'mínimo' : 'min'} ${fmtQty(i.min_qty)})`)].join('\n')
}

// ---------- Cronograma ----------
export const validPhase = (f) => {
  const a = dayNum(f?.start_date), b = dayNum(f?.end_date)
  if (!String(f?.name || '').trim()) return 'Escribe el nombre de la fase'
  if (a == null || b == null) return 'Fechas inválidas'
  if (b < a) return 'La fecha final no puede ser antes de la inicial'
  return ''
}
export function phaseProgress(phase, tasks) {
  const mine = arr(tasks).filter((t) => t.phase_id === phase.id)
  const done = mine.filter((t) => t.status === 'done').length
  return { total: mine.length, done, pct: mine.length ? Math.round((done / mine.length) * 100) : 0 }
}
/** done | late | active | upcoming */
export function phaseStatus(phase, tasks, today) {
  const p = phaseProgress(phase, tasks)
  const t = dayNum(today), a = dayNum(phase.start_date), b = dayNum(phase.end_date)
  if (p.total > 0 && p.done === p.total) return 'done'
  if (b != null && t != null && b < t) return 'late'
  if (a != null && t != null && a <= t) return 'active'
  return 'upcoming'
}
/** Barras para la línea de tiempo: left/width en % sobre el rango de todas las fases. */
export function timeline(phases, today) {
  const ok = arr(phases).filter((p) => dayNum(p.start_date) != null && dayNum(p.end_date) != null && dayNum(p.end_date) >= dayNum(p.start_date))
  if (!ok.length) return { bars: [], todayPct: null, from: null, to: null }
  const t = dayNum(today)
  const min = Math.min(...ok.map((p) => dayNum(p.start_date)), t ?? Infinity)
  const max = Math.max(...ok.map((p) => dayNum(p.end_date)), t ?? -Infinity)
  const span = Math.max(1, max - min + 1)
  const bars = ok.sort((a, b) => dayNum(a.start_date) - dayNum(b.start_date) || dayNum(a.end_date) - dayNum(b.end_date)).map((p) => {
    const l = dayNum(p.start_date) - min, w = dayNum(p.end_date) - dayNum(p.start_date) + 1
    return { phase: p, left: (l / span) * 100, width: Math.max((w / span) * 100, 1.5) }
  })
  return { bars, todayPct: t == null ? null : ((t - min + 0.5) / span) * 100, span }
}
/** Tarea con fecha fuera de su fase (aviso, no error). */
export function outsidePhase(task, phase) {
  const d = dayNum(task?.due_date)
  if (d == null || !phase) return false
  return d < dayNum(phase.start_date) || d > dayNum(phase.end_date)
}
export const phasesOf = (phases, projectId) => arr(phases).filter((p) => p.project_id === projectId).sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)))

// Lógica pura de Pendientes y Cobros (sin React ni red), para poder probarla aparte.
// Dinero en centavos enteros: nunca se suman decimales.

export const KINDS = ['work', 'deliver', 'buy']

// Listas defensivas: ignora entradas que no sean objetos (datos corruptos no deben romper la pantalla)
const arr = (x) => (Array.isArray(x) ? x : []).filter((v) => v && typeof v === 'object')

const pad = (n) => String(n).padStart(2, '0')
export const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const dayNum = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '')
  if (!m) return null
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3])
  const chk = new Date(ms) // rechaza fechas imposibles como 2026-02-30
  if (chk.getUTCFullYear() !== +m[1] || chk.getUTCMonth() !== +m[2] - 1 || chk.getUTCDate() !== +m[3]) return null
  return Math.round(ms / 86400000)
}
export const daysUntil = (due, today) => {
  const a = dayNum(due), b = dayNum(today)
  return a == null || b == null ? null : a - b
}

// overdue | today | soon (1–3 días) | later | none
export function dueState(due, today = todayStr()) {
  const d = daysUntil(due, today)
  if (d == null) return 'none'
  if (d < 0) return 'overdue'
  if (d === 0) return 'today'
  return d <= 3 ? 'soon' : 'later'
}

export const GROUPS = ['overdue', 'today', 'soon', 'later', 'none', 'done']

// Agrupa tareas: vencidas, hoy, próximas, más adelante, sin fecha y hechas. Dentro de cada grupo, por fecha.
export function groupTasks(tasks, today = todayStr()) {
  const g = Object.fromEntries(GROUPS.map((k) => [k, []]))
  for (const t of arr(tasks)) {
    if (t.status === 'done') g.done.push(t)
    else g[dueState(t.due_date, today)].push(t)
  }
  const byDue = (a, b) => String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')) || String(a.created_at || '').localeCompare(String(b.created_at || ''))
  GROUPS.forEach((k) => g[k].sort(k === 'done' ? (a, b) => String(b.done_at || '').localeCompare(String(a.done_at || '')) : byDue))
  return g
}

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()
const q3 = (n) => Math.round((Number(n) || 0) * 1000) // cantidades a milésimas, sin error de coma flotante

// Lista de compras consolidada: junta las tareas "buy" abiertas del mismo material y suma cantidades.
export function buyList(tasks) {
  const map = new Map()
  for (const t of arr(tasks)) {
    if (t.kind !== 'buy' || t.status === 'done') continue
    const key = t.material_key ? 'k:' + t.material_key + '|' + norm(t.unit) : 't:' + norm(t.title) + '|' + norm(t.unit)
    let r = map.get(key)
    if (!r) { r = { key, title: t.title, unit: t.unit || '', q3: 0, projects: new Set(), ids: [], due: null }; map.set(key, r) }
    r.q3 += q3(t.qty)
    if (t.project_name) r.projects.add(t.project_name)
    r.ids.push(t.id)
    if (t.due_date && (!r.due || t.due_date < r.due)) r.due = t.due_date
  }
  return [...map.values()]
    .map((r) => ({ key: r.key, title: r.title, unit: r.unit, qty: r.q3 / 1000, projects: [...r.projects].sort(), ids: r.ids, due: r.due }))
    .sort((a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999')) || a.title.localeCompare(b.title))
}

const fmtQty = (n) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 1000) / 1000))

export function buyListText(list, lang = 'es', company = '') {
  const head = lang === 'en' ? 'Shopping list' : 'Lista de compras'
  const lines = arr(list).map((r) => `☐ ${r.title}${r.qty ? ' — ' + fmtQty(r.qty) + (r.unit ? ' ' + r.unit : '') : ''}${(r.projects || []).length ? ' (' + r.projects.join(', ') + ')' : ''}`)
  return [company ? `${head} · ${company}` : head, ...lines].join('\n')
}

// Material por llevar: agrupado por obra.
export function deliverByProject(tasks) {
  const m = new Map()
  for (const t of arr(tasks)) {
    if (t.kind !== 'deliver' || t.status === 'done') continue
    const k = t.project_name || ''
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(t)
  }
  return [...m.entries()].map(([project, items]) => ({ project, items })).sort((a, b) => a.project.localeCompare(b.project))
}

export function deliverText(groups, lang = 'es', company = '') {
  const head = lang === 'en' ? 'Materials to deliver' : 'Materiales por llevar'
  const out = [company ? `${head} · ${company}` : head]
  for (const g of arr(groups)) {
    out.push('', `📍 ${g.project || (lang === 'en' ? 'No job assigned' : 'Sin obra asignada')}`)
    for (const t of arr(g.items)) out.push(`☐ ${t.title}${t.qty ? ' — ' + fmtQty(Number(t.qty)) + (t.unit ? ' ' + t.unit : '') : ''}${t.due_date ? ' (' + t.due_date + ')' : ''}`)
  }
  return out.join('\n')
}

// ---------- Cobros (centavos enteros) ----------
export const cents = (n) => {
  const v = Math.round((Number(n) || 0) * 100)
  return Number.isFinite(v) ? v : 0
}
export const recvPaidC = (r) => (Array.isArray(r?.payments) ? r.payments : []).reduce((a, p) => a + Math.max(0, cents(p?.amount)), 0)
export const recvBalanceC = (r) => Math.max(0, cents(r?.amount) - recvPaidC(r))
export function recvState(r, today = todayStr()) {
  if (cents(r?.amount) > 0 && recvBalanceC(r) === 0) return 'paid'
  if (cents(r?.amount) === 0) return 'paid'
  const s = dueState(r?.due_date, today)
  return s === 'overdue' ? 'overdue' : s === 'today' ? 'today' : 'pending'
}
export function recvSummary(list, today = todayStr()) {
  let out = 0, over = 0, nOver = 0, nOpen = 0, paid = 0
  for (const r of arr(list)) {
    paid += recvPaidC(r)
    const st = recvState(r, today)
    if (st === 'paid') continue
    nOpen++
    out += recvBalanceC(r)
    if (st === 'overdue') { over += recvBalanceC(r); nOver++ }
  }
  return { outstanding: out / 100, overdue: over / 100, collected: paid / 100, nOpen, nOverdue: nOver }
}

const moneyTxt = (n, lang) => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(n)

// Mensaje cortés para recordar un pago a un cliente.
export function collectionMessage(r, lang = 'es', company = '', today = todayStr()) {
  r = r && typeof r === 'object' ? r : {}
  company = String(company || '')
  const bal = recvBalanceC(r) / 100
  const over = recvState(r, today) === 'overdue'
  const what = r.concept || r.project_name || ''
  const name = r.client || ''
  if (lang === 'en') {
    return `Hello ${name},\n\nThis is a friendly reminder that the balance of ${moneyTxt(bal, 'en')}${what ? ' for ' + what : ''} ${over ? 'was due on ' + r.due_date : r.due_date ? 'is due on ' + r.due_date : 'is pending'}.\n\nPlease let me know if you have any questions or if you already sent it.\n\nThank you,\n${company}`.trim()
  }
  return `Hola ${name},\n\nLe escribo para recordarle amablemente que el saldo de ${moneyTxt(bal, 'es')}${what ? ' por ' + what : ''} ${over ? 'venció el ' + r.due_date : r.due_date ? 'vence el ' + r.due_date : 'está pendiente'}.\n\nSi tiene alguna duda o ya realizó el pago, por favor avíseme.\n\nGracias,\n${company}`.trim()
}

// ---------- Recordatorios ----------
const mine = (t, me) => !t.assigned_to || t.assigned_to === me

// Conteos para la insignia y el aviso. Tareas: abiertas, vencidas o de hoy, mías o de todo el equipo.
// Cobros (solo admin): saldo pendiente vencido o con vencimiento hoy.
export function reminderItems(tasks, recv, me, admin, today = todayStr()) {
  const tOver = [], tToday = []
  for (const t of arr(tasks)) {
    if (t.status === 'done' || !mine(t, me)) continue
    const s = dueState(t.due_date, today)
    if (s === 'overdue') tOver.push(t)
    else if (s === 'today') tToday.push(t)
  }
  const rOver = [], rToday = []
  if (admin) {
    for (const r of arr(recv)) {
      const s = recvState(r, today)
      if (s === 'overdue') rOver.push(r)
      else if (s === 'today') rToday.push(r)
    }
  }
  return { tOver, tToday, rOver, rToday, badge: tOver.length + tToday.length + rOver.length + rToday.length }
}

// Duplicado: ya existe una tarea de compra abierta para la misma obra y material
export const isDupBuy = (tasks, projectId, materialKey) =>
  arr(tasks).some((t) => t.kind === 'buy' && t.status !== 'done' && t.material_key === materialKey && (t.project_id || null) === (projectId || null))

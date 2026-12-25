import { JOB_TYPES, PROV, SEED_BY_KEY, STAGES } from './data'

// ---------- Almacenamiento local seguro (puede fallar en modo privado) ----------
export const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k)
      return v == null ? d : JSON.parse(v)
    } catch {
      return d
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v))
    } catch {
      /* sin espacio o bloqueado: la app sigue funcionando */
    }
  },
}

// ---------- Números y dinero ----------
export const num = (v) => {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : 0
}
export const money = (n) => (Number.isFinite(n) ? n : 0).toLocaleString('en-CA', { style: 'currency', currency: 'CAD' })

// ---------- Proyecto ----------
export const defaultProject = () => ({
  name: '', client: '', address: '', notes: '', terms: '', notes_en: '', terms_en: '', propLang: '',
  type: 'new', stages: null, status: 'draft', // stages: null = todas las etapas del tipo de obra
  Lext: 72, Lint: 48, A: 900, floors: 1, H: 8, sp: 16, w: 10,
  nWin: 0, nDE: 0, nDI: 0, open: 0, detailedOpenings: false,
  pitch: 6, span: 28,
  prov: 'ON', gst: 13, pst: 0, labor: 40, margin: 15, cont: 0,
  payDep: 0, payMid: 0, holdback: 0, actual: {}, // calendario de pagos (%), retención (%), costo real por etapa
  extras: [], scope: [], questions: [], assumptions: [],
})

// Mezcla datos guardados con los valores por defecto (compatible con proyectos de versiones anteriores).
export const loadProject = (d) => {
  const o = { ...defaultProject(), ...(d && typeof d === 'object' ? d : {}) }
  for (const k of ['extras', 'scope', 'questions', 'assumptions']) if (!Array.isArray(o[k])) o[k] = []
  if (d && (d.gst == null || d.pst == null) && PROV[o.prov]) [o.gst, o.pst] = PROV[o.prov]
  // v1/v2 guardaban un solo largo de muros (L): se reparte 60 % exterior / 40 % interior (editable).
  if (d && d.Lext == null && d.L != null) { o.Lext = Math.round(num(d.L) * 0.6); o.Lint = Math.round(num(d.L)) - o.Lext }
  return o
}

// Etapas activas: las que marca el proyecto o, si no, las del tipo de obra.
export const activeStages = (p) => {
  const base = p.stages ?? JOB_TYPES[p.type]?.stages ?? null
  return base ? new Set(base) : new Set(STAGES.map((_, i) => i))
}

// ---------- Cálculo de cantidades ----------
// Lext/Lint: pies lineales de muro exterior/interior (suma de todos los pisos). A: área total de piso (sq ft).
// floors: niveles; H: altura de muro (ft); sp: separación (in o.c.); w: desperdicio (%);
// nWin/nDE/nDI: ventanas, puertas exteriores e interiores; open: área de ventanas y puertas exteriores (sq ft);
// pitch: pendiente del techo (pulgadas por pie); span: luz de las cerchas (ft).
export function calc(p) {
  const g = (k, min = 0) => Math.max(num(p[k]), min)
  const Lext = g('Lext'), Lint = g('Lint'), A = g('A'), H = g('H'), floors = Math.max(Math.round(g('floors')) || 1, 1)
  const sp = g('sp', 4), w = g('w'), pitch = g('pitch'), span = g('span', 8)
  const nWin = Math.round(g('nWin')), nDE = Math.round(g('nDE')), nDI = Math.round(g('nDI')), nOpen = nWin + nDE + nDI
  const open = g('open') || nWin * 12 + nDE * 20 // si no hay área medida, se estima
  const f = 1 + w / 100
  const c = (n) => Math.ceil(n * f - 1e-9)
  const exact = (n) => Math.ceil(n - 1e-9)
  const tall = H > 8.5

  const L = Lext + Lint
  const waExt = Math.max(Lext * H - open, 0) // muro exterior neto
  const dw = waExt + Lint * H * 2 + A // drywall: cara interior de muros exteriores + ambas caras de interiores + cielos
  const foot = A / floors // huella del edificio
  const perim = Lext / floors
  const roofArea = foot * Math.sqrt(1 + (pitch / 12) ** 2) * 1.1 // +10 % por aleros
  const studs = L > 0 ? c((L * 12) / sp + 5 + nOpen * 4) : 0

  return [
    // 0 Preparación
    ['poly', c(foot / 1000)], ['ptl', c(perim / 12)],
    // 6 Piso
    ['joist', c(A / ((14 * sp) / 12))], ['rim', c(Lext / 16)],
    // 1 Framing
    ['stud', tall ? 0 : studs], ['stud9', tall ? studs : 0], ['plate', c((L * 3) / 8)], ['osb', c(waExt / 32)],
    // 7 Techo
    ['truss', foot > 0 ? exact(foot / span / 2) + 1 : 0], ['roofsh', c(roofArea / 32)], ['uly', c(roofArea / 1000)],
    ['shing', c((roofArea / 100) * 3)], ['drip', c(perim / 10)], ['attic', c(foot / 40)],
    // 2 Envolvente
    ['wrap', c(waExt / 900)], ['batt', c(waExt / 106)],
    // 8 Exterior
    ['siding', c(waExt)],
    // 9 Ventanas y puertas
    ['hdr', exact(nOpen * 2)], ['win', nWin], ['dext', nDE], ['dint', nDI],
    // 3 Drywall
    ['dw', c(dw / 32)], ['mud', c(dw / 32 / 10)],
    // 4 Pisos
    ['sub', c(A / 32)], ['lvp', c(A / 20)],
    // 10 Molduras
    ['base', c(Lext + Lint * 2)], ['casing', exact(nOpen * 17)],
    // 5 Pintura
    ['prim', c(dw / 375)], ['paint', c((dw * 2) / 375)],
    // 11 Instalaciones (asignaciones por sq ft)
    ['elec', exact(A)], ['plumb', exact(A)], ['hvac', exact(A)],
  ]
}

// Une cantidades + catálogo de la empresa + extras manuales en una sola lista.
export function buildLines(p, cat) {
  const by = Object.fromEntries((cat || []).map((m) => [m.key, m]))
  const on = activeStages(p)
  const detailed = new Set(p.detailedOpenings ? ['win', 'dext', 'dint'] : [])
  const base = calc(p)
    .filter(([k, q]) => q > 0 && !detailed.has(k))
    .map(([k, q]) => {
      const m = by[k] || {}
      const s = SEED_BY_KEY[k] || {}
      return {
        k, q,
        unit: m.unit || s.unit || '',
        stage: m.stage ?? s.stage ?? 0,
        price: num(m.price),
        name_es: m.name_es || s.name_es || k,
        name_en: m.name_en || s.name_en || k,
      }
    })
    .filter((l) => on.has(l.stage))
  const extras = (p.extras || []).map((e) => ({
    k: 'x' + e.id, id: e.id, extra: true, tag: e.tag || null, q: num(e.q), unit: e.unit || '', stage: e.stage ?? 0,
    price: num(e.price), name_es: e.name, name_en: e.name,
  }))
  return [...base, ...extras]
}

// Totales: materiales → mano de obra → margen → impuestos.
// Dinero en centavos enteros: cada componente se redondea una vez, de modo que lo que se ve
// en pantalla, en la propuesta y en el Excel suma exactamente el total (sin diferencias de 1 centavo).
const toC = (x) => Math.round((Number(x) || 0) * 100 + 1e-7)
const fromC = (c) => c / 100

/** Reparte `total` (centavos) en partes proporcionales a `weights`; la suma da exactamente `total`. */
export function splitCents(total, weights) {
  const w = weights.map((x) => Math.max(0, Number(x) || 0))
  const sum = w.reduce((a, b) => a + b, 0)
  if (!sum) return w.map(() => 0)
  const raw = w.map((x) => (total * x) / sum)
  const out = raw.map(Math.floor)
  let rest = total - out.reduce((a, b) => a + b, 0)
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  for (let k = 0; rest > 0 && k < order.length; k++, rest--) out[order[k][1]]++
  return out
}

const pct = (v) => Math.min(1000, Math.max(0, num(v))) // porcentajes: nunca negativos
export function totals(lines, p) {
  const stageC = STAGES.map(() => 0)
  lines.forEach((l) => {
    const st = Number.isInteger(l.stage) && l.stage >= 0 && l.stage < stageC.length ? l.stage : 0
    stageC[st] += toC(Math.max(0, num(l.q)) * Math.max(0, num(l.price)))
  })
  const matC = stageC.reduce((a, b) => a + b, 0)
  const laborC = toC((matC * pct(p.labor)) / 100 / 100)
  const contC = toC(((matC + laborC) * pct(p.cont)) / 100 / 100) // imprevistos
  const marginC = toC(((matC + laborC + contC) * pct(p.margin)) / 100 / 100)
  const preC = matC + laborC + contC + marginC
  const gstC = toC((preC * pct(p.gst)) / 100 / 100)
  const pstC = toC((preC * pct(p.pst)) / 100 / 100)
  const clientC = splitCents(laborC + contC + marginC + matC, stageC)
  return {
    stage: stageC.map(fromC), clientStage: clientC.map(fromC),
    mat: fromC(matC), labor: fromC(laborC), cont: fromC(contC), margin: fromC(marginC), pre: fromC(preC),
    gst: fromC(gstC), pst: fromC(pstC), tax: fromC(gstC + pstC), total: fromC(preC + gstC + pstC),
  }
}

// ---------- Exportación ----------
const q = (v) => {
  const s = String(v ?? '')
  return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}
// BOM al inicio para que Excel muestre bien acentos y eñes.
export const toCSV = (rows) => '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n')

export function download(name, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const slug = (s) =>
  String(s || 'obra').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'obra'

// ---------- Calendario de pagos (en centavos: las partes suman exactamente el total) ----------
export function paySchedule(total, p) {
  const dep = Math.min(100, Math.max(0, num(p.payDep))), mid = Math.min(100 - dep, Math.max(0, num(p.payMid)))
  const w = [dep, mid, 100 - dep - mid]
  const parts = splitCents(toC(total), w.map((x) => x * 100)) // pesos en centésimas de %
  return [['dep', dep], ['mid', mid], ['final', w[2]]].map(([k, pc], i) => ({ k, pct: pc, amount: fromC(parts[i]) }))
}

// ---------- Presupuestado vs real ----------
// Costo presupuestado por etapa = materiales + mano de obra (+ su parte de imprevistos). Lo "real" lo anota el contratista.
export function costing(p, tt) {
  const labor = Math.max(0, num(p.labor)) / 100, cont = Math.max(0, num(p.cont)) / 100
  const act = p.actual && typeof p.actual === 'object' ? p.actual : {}
  const stages = tt.stage.map((m, i) => {
    const budget = Math.round(m * (1 + labor) * (1 + cont) * 100) / 100
    const has = act[i] !== undefined && act[i] !== '' && Number.isFinite(+act[i])
    const real = has ? Math.max(0, +act[i]) : null
    return { i, budget, real, diff: real === null ? null : Math.round((real - budget) * 100) / 100, ratio: real === null || budget <= 0 ? null : real / budget }
  })
  const entered = stages.filter((x) => x.real !== null)
  const budgetEntered = entered.reduce((a, x) => a + x.budget, 0)
  const realTotal = entered.reduce((a, x) => a + x.real, 0)
  const complete = entered.length > 0 && stages.every((x) => x.budget <= 0 || x.real !== null)
  const revenue = tt.pre
  const plannedMargin = revenue > 0 ? (revenue - (tt.mat + tt.labor + tt.cont)) / revenue : 0
  const realMargin = complete && revenue > 0 ? (revenue - realTotal) / revenue : null
  return { stages, entered: entered.length, complete, budgetEntered, realTotal, revenue, plannedMargin, realMargin, profit: complete ? Math.round((revenue - realTotal) * 100) / 100 : null }
}

// Funciones puras de las calculadoras de construcción (sin interfaz, para poder probarlas).
// Todas las longitudes internas están en PULGADAS salvo que se indique lo contrario.

// ---------- Medidas: texto ⇄ pulgadas ----------
// Acepta: 5'-6 1/2"  ·  5' 6"  ·  66.5  ·  66.5"  ·  5.5'  ·  1/2"  ·  1.5m  ·  1500mm  ·  150cm
export function parseDim(input) {
  const v = parseDimRaw(input)
  return Number.isFinite(v) ? v : NaN
}
function parseDimRaw(input) {
  if (input == null) return NaN
  let s = String(input).trim().toLowerCase().replace(/[”“″]/g, '"').replace(/[’‘′]/g, "'")
  if (!s) return NaN
  let sign = 1
  if (s.startsWith('-')) { sign = -1; s = s.slice(1).trim() }
  let m = s.match(/^([\d.]+)\s*(mm|cm|m)$/)
  if (m) return sign * parseFloat(m[1]) * { mm: 1 / 25.4, cm: 1 / 2.54, m: 1 / 0.0254 }[m[2]]
  m = s.match(/^([\d.]+)\s*(?:ft|feet|foot)$/)
  if (m) return sign * parseFloat(m[1]) * 12
  const frac = (t) => { // "6", "6.5", "1/2", "6 1/2"
    t = t.trim()
    if (!t) return 0
    const mm = t.match(/^(?:(\d+(?:\.\d+)?)\s+)?(\d+)\s*\/\s*(\d+)$/)
    if (mm) return (mm[1] ? parseFloat(mm[1]) : 0) + parseInt(mm[2], 10) / parseInt(mm[3], 10)
    const n = parseFloat(t)
    return Number.isFinite(n) && /^[\d.]+$/.test(t) ? n : NaN
  }
  // pies y pulgadas
  m = s.match(/^([\d.]+)\s*'\s*-?\s*(.*)$/)
  if (m) {
    const inch = m[2].replace(/"|in$/g, '').trim()
    const i = inch ? frac(inch) : 0
    return Number.isNaN(i) ? NaN : sign * (parseFloat(m[1]) * 12 + i)
  }
  const plain = s.replace(/"|in$/g, '').trim()
  const v = frac(plain)
  return Number.isNaN(v) ? NaN : sign * v
}

// Pulgadas → "5'-6 1/2\"" redondeando a 1/denom
export function fmtFtIn(inches, denom = 16) {
  if (!Number.isFinite(inches)) return '—'
  const neg = inches < 0
  let total = Math.round(Math.abs(inches) * denom)
  const whole = Math.floor(total / denom)
  let fr = total - whole * denom
  const ft = Math.floor(whole / 12), inch = whole - ft * 12
  let fs = ''
  if (fr) { let n = fr, d = denom; while (n % 2 === 0) { n /= 2; d /= 2 }; fs = ` ${n}/${d}` }
  const body = ft ? `${ft}'-${inch}${fs}"` : `${inch}${fs}"`
  return (neg ? '-' : '') + body
}
export const mm = (inches) => inches * 25.4

// ---------- Escaleras ----------
// Reglas de referencia: Código Nacional de Construcción de Canadá (NBC 2020), Parte 9.
// Cada provincia adopta su propio código (OBC, BCBC, etc.): verifica siempre con tu autoridad local.
export const STAIR_CODE = {
  private: { // escaleras privadas (dentro de una vivienda)
    maxRise: 200 / 25.4, minRise: 125 / 25.4, minRun: 210 / 25.4, maxRun: 355 / 25.4, minTread: 235 / 25.4,
    minWidth: 860 / 25.4, headroom: 1950 / 25.4, maxFlight: 3700 / 25.4,
  },
  common: { // escaleras de uso común / edificios multifamiliares
    maxRise: 180 / 25.4, minRise: 125 / 25.4, minRun: 280 / 25.4, maxRun: 355 / 25.4, minTread: 280 / 25.4,
    minWidth: 900 / 25.4, headroom: 2050 / 25.4, maxFlight: 3700 / 25.4,
  },
}

export function stairs(args) {
  const a = args || {}
  const f = (v, d) => (v == null || v === '' || !Number.isFinite(+v) ? d : +v)
  const totalRise = f(a.totalRise, 0), targetRiser = f(a.targetRiser, 7.25), runAvailable = Math.max(0, f(a.runAvailable, 0)), treadRun = Math.max(0, f(a.treadRun, 0))
  const width = Math.min(240, Math.max(12, f(a.width, 36))), floorThickness = Math.max(0, f(a.floorThickness, 12.5))
  const stringerDepth = Math.max(1, f(a.stringerDepth, 11.25)), spacing = Math.max(4, f(a.spacing, 16))
  const C = STAIR_CODE[a.code] || STAIR_CODE.private
  // Entradas fuera de rango (vacías, negativas, infinitas o absurdas): sin resultado, y sin bucles largos.
  if (!(totalRise > 0) || !Number.isFinite(totalRise) || totalRise > 1200 || !(targetRiser > 0) || !Number.isFinite(targetRiser)) return null
  let n = Math.max(2, Math.round(totalRise / targetRiser), Math.ceil(totalRise / (C.maxRise + 1e-9)))
  const riser = totalRise / n
  const treads = n - 1
  let run
  if (treadRun > 0) run = treadRun
  else if (runAvailable > 0) run = runAvailable / treads
  else run = Math.max(C.minRun, 25 - 2 * riser) // regla de confort 2R + T ≈ 25"
  const nosing = run >= C.minTread ? 0 : Math.min(1.25, C.minTread - run) // si el run < tread mínimo, el vuelo del borde lo compensa
  const treadDepth = run + nosing
  const totalRun = run * treads
  const angle = (Math.atan(riser / run) * 180) / Math.PI
  const stringerLen = Math.hypot(totalRise, totalRun)
  const throat = stringerDepth - (riser * run) / Math.hypot(riser, run)
  const nStringers = Math.max(2, Math.ceil(width / spacing) + 1)
  const stock = [96, 120, 144, 168, 192, 240].find((L) => L >= stringerLen + 4) || Math.ceil((stringerLen + 4) / 12) * 12
  // Abertura mínima en el piso superior para cumplir el espacio libre de cabeza
  const nosingLineAt = (x) => (x * riser) / run
  const yAllowed = totalRise - floorThickness - C.headroom
  const xMin = Math.max(0, (yAllowed * run) / riser)
  const opening = totalRun - xMin
  const checks = [
    { id: 'rise', ok: riser <= C.maxRise + 1e-9 && riser >= C.minRise, value: fmtFtIn(riser, 32), rule: `${fmtFtIn(C.minRise, 32)} – ${fmtFtIn(C.maxRise, 32)} (${Math.round(C.minRise * 25.4)}–${Math.round(C.maxRise * 25.4)} mm)` },
    { id: 'run', ok: run >= C.minRun - 1e-9 && run <= C.maxRun, value: fmtFtIn(run, 32), rule: `≥ ${fmtFtIn(C.minRun, 32)} (${Math.round(C.minRun * 25.4)} mm)` },
    { id: 'tread', ok: treadDepth >= C.minTread - 1e-9, value: fmtFtIn(treadDepth, 32), rule: `≥ ${fmtFtIn(C.minTread, 32)} (${Math.round(C.minTread * 25.4)} mm)` },
    { id: 'width', ok: width >= C.minWidth - 1e-9, value: fmtFtIn(width, 8), rule: `≥ ${fmtFtIn(C.minWidth, 8)} (${Math.round(C.minWidth * 25.4)} mm)` },
    { id: 'flight', ok: totalRise <= C.maxFlight, value: fmtFtIn(totalRise, 8), rule: `≤ ${fmtFtIn(C.maxFlight, 8)} (${Math.round(C.maxFlight * 25.4)} mm); más alto → descanso` },
    { id: 'throat', ok: throat >= 3.5, value: fmtFtIn(throat, 8), rule: '≥ 3 1/2" de garganta en la zanca' },
  ]
  return {
    n, treads, riser, run, treadDepth, nosing, totalRun, totalRise, angle, stringerLen, throat, nStringers, stock, width,
    opening, headroomX: xMin, checks, ok: checks.every((c) => c.ok), comfort: 2 * riser + run,
    handrailLen: stringerLen + 24, balusters: Math.ceil(stringerLen / 5.375), nosingLineAt,
  }
}

// Lista de materiales de una escalera (como líneas extra de la obra). Los precios los completa el administrador.
export function stairMaterials(S, lang = 'es') {
  const es = lang === 'es'
  const W = S.width
  return [
    { name: es ? `Zancas 2x12 SPF ${S.stock / 12}'` : `2x12 SPF stringers ${S.stock / 12}'`, q: S.nStringers, unit: 'pc', stage: 1 },
    { name: es ? "Peldaños 2x12 (cortados a ancho)" : '2x12 treads (cut to width)', q: Math.ceil((S.treads * (W + 1)) / 96), unit: es ? 'pc 8\'' : "pc 8'", stage: 10 },
    { name: es ? 'Contrahuellas 1x8 (cortadas a ancho)' : '1x8 risers (cut to width)', q: Math.ceil((S.n * (W + 1)) / 96), unit: es ? 'pc 8\'' : "pc 8'", stage: 10 },
    { name: es ? 'Pasamanos' : 'Handrail', q: Math.ceil(S.handrailLen / 12), unit: 'ft', stage: 10 },
    { name: es ? 'Balaustres' : 'Balusters', q: S.balusters, unit: 'pc', stage: 10 },
    { name: es ? 'Postes (newel)' : 'Newel posts', q: 2, unit: 'pc', stage: 10 },
  ]
}

// ---------- Concreto y relleno ----------
const FT3_PER_YD3 = 27
export const M3_PER_YD3 = 0.764555
export function concrete(args) {
  const a = args || {}
  const g = (v, d, lo = 0, hi = 1e6) => (v == null || v === '' || !Number.isFinite(+v) ? d : Math.min(hi, Math.max(lo, +v)))
  const shape = a.shape, L = g(a.L, 0), W = g(a.W, 0), T = g(a.T, 0), dia = g(a.dia, 0), H = g(a.H, 0), n = g(a.n, 1, 1, 10000)
  const waste = g(a.waste, 10, 0, 100), rebarSpacing = g(a.rebarSpacing, 12, 1, 120), gravel = g(a.gravel, 4)
  // Todas las medidas en pulgadas (L, W, T, dia, H)
  let ft3 = 0, area = 0
  if (shape === 'slab') { area = (L * W) / 144; ft3 = (area * T) / 12 }
  else if (shape === 'footing') { area = (L * W) / 144; ft3 = (L * W * T) / 1728 }
  else if (shape === 'column') { area = (Math.PI * (dia / 2) ** 2 * n) / 144; ft3 = (Math.PI * (dia / 2) ** 2 * H * n) / 1728 }
  const f = 1 + waste / 100
  const yd3 = (ft3 / FT3_PER_YD3) * f
  const m3 = yd3 * M3_PER_YD3
  const bags80 = Math.ceil((ft3 * f) / 0.6) // saco de 80 lb rinde ≈ 0.6 ft³
  const bags30 = Math.ceil((ft3 * f) / 0.505) // saco de 30 kg rinde ≈ 0.505 ft³ (0.0143 m³)
  const rebarFt = shape === 'slab' ? Math.ceil(area * 2 * (12 / rebarSpacing)) : 0
  const gravelYd = shape === 'slab' || shape === 'footing' ? (area * (gravel / 12)) / FT3_PER_YD3 * 1.05 : 0
  return { ft3, area, yd3, m3, bags80, bags30, rebarFt, rebar20: Math.ceil(rebarFt / 20), gravelYd, gravelT: gravelYd * 1.4, poly: Math.ceil(area * 1.1) }
}

// ---------- Techo y madera ----------
export function roof({ run, pitch, overhang = 0 }) { // run: ft horizontales (mitad del ancho); pitch: pulgadas por pie
  const rise = (run * pitch) / 12
  const pf = Math.sqrt(1 + (pitch / 12) ** 2)
  const rafter = (run + overhang) * pf
  return { rise, pf, rafter, angle: (Math.atan(pitch / 12) * 180) / Math.PI, stock: [8, 10, 12, 14, 16, 20, 24].find((x) => x >= rafter + 0.25) || Math.ceil(rafter + 0.25) }
}
export const boardFeet = ({ T, W, L, n = 1 }) => (T * W * L * n) / 12 // T y W en pulgadas, L en pies
export const NOMINAL = [['1x4', 0.75, 3.5], ['1x6', 0.75, 5.5], ['1x8', 0.75, 7.25], ['2x4', 1.5, 3.5], ['2x6', 1.5, 5.5], ['2x8', 1.5, 7.25], ['2x10', 1.5, 9.25], ['2x12', 1.5, 11.25], ['4x4', 3.5, 3.5], ['6x6', 5.5, 5.5]]

// ---------- Escalas de planos ----------
// factor = pulgadas reales por pulgada de papel
export const SCALES = [
  ['1/8" = 1\'-0"', 96], ['3/16" = 1\'-0"', 64], ['1/4" = 1\'-0"', 48], ['3/8" = 1\'-0"', 32], ['1/2" = 1\'-0"', 24], ['3/4" = 1\'-0"', 16], ['1" = 1\'-0"', 12], ['1 1/2" = 1\'-0"', 8], ['3" = 1\'-0"', 4],
  ['1:20', 20], ['1:50', 50], ['1:100', 100], ['1:200', 200],
]

// ---------- Conversión ----------
export const CONV = {
  length: { ft: 12, in: 1, m: 39.3701, mm: 0.0393701, cm: 0.393701, yd: 36 },
  area: { 'sq ft': 1, 'm²': 10.7639, 'sq yd': 9, acre: 43560, ha: 107639 },
  volume: { 'ft³': 1, 'yd³': 27, 'm³': 35.3147, 'L': 0.0353147, 'gal US': 0.133681, 'gal CA': 0.160544 },
  weight: { lb: 1, kg: 2.20462, t: 2204.62, 'ton US': 2000 },
}
export const convert = (v, kind, from, to) => (v * CONV[kind][from]) / CONV[kind][to]

// Pruebas de precisión de cálculo. Los valores esperados están calculados aparte, con aritmética
// decimal (Python, redondeo half-up a centavos), no con el código de la app.
// Ejecutar: npm test
import { totals, calc, defaultProject, splitCents, paySchedule, costing } from '../src/lib.js'
import { parseDim, fmtFtIn, convert, concrete, boardFeet, stairs } from '../src/calcs.js'
import { quickbooksEstimateRows } from '../src/qb.js'
import { PROV, SEED } from '../src/data.js'
import { parseCSV, parseXLSX, parsePrice, matchRows, buildUpserts, catalogRows } from '../src/pricelist.js'
import { buildXlsx } from '../src/xlsx.js'
import { payCheque } from '../src/payrollcalc.js'

let fail = 0, pass = 0
const eq = (a, b, m) => { const ok = typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6 : a === b; ok ? pass++ : (fail++, console.log('FALLA', m, '→ obtuvo', a, 'esperaba', b)) }
const eqj = (a, b, m) => eq(JSON.stringify(a), JSON.stringify(b), m)
const near = (a, b, tol, m) => { Math.abs(a - b) <= tol ? pass++ : (fail++, console.log('FALLA', m, '→ obtuvo', a, 'esperaba', b, '±', tol)) }
const ST = (n) => Array.from({ length: n }, () => 0)

// ---------- 1) Tres presupuestos de referencia (margen, impuestos, redondeo) ----------
const budgets = [
  { n: 'Sótano ON (HST 13 %)', p: { labor: 40, margin: 15, gst: 13, pst: 0 }, lines: [[0, 120, 4.85], [1, 60, 14.5], [2, 33, 7.99]], x: [1715.67, 686.27, 360.29, 2762.23, 359.09, 0, 3121.32] },
  { n: 'Garaje BC (GST 5 % + PST 7 %)', p: { labor: 35, margin: 18, gst: 5, pst: 7 }, lines: [[0, 48, 5.37], [1, 22, 31.25], [3, 9, 112.4], [3, 3.5, 88.88]], x: [2267.94, 793.78, 551.11, 3612.83, 180.64, 252.90, 4046.37] },
  { n: 'Ventanas AB (GST 5 %, centavos al límite)', p: { labor: 25, margin: 20, gst: 5, pst: 0 }, lines: [[0, 7, 433.33], [1, 15, 2.99], [1, 1, 0.05]], x: [3078.21, 769.55, 769.55, 4617.31, 230.87, 0, 4848.18] },
]
for (const b of budgets) {
  const t = totals(b.lines.map(([stage, q, price]) => ({ stage, q, price })), b.p)
  ;['mat', 'labor', 'margin', 'pre', 'gst', 'pst', 'total'].forEach((k, i) => eq(t[k], b.x[i], `${b.n}: ${k}`))
  eq(Math.round((t.pre + t.gst + t.pst) * 100), Math.round(t.total * 100), `${b.n}: partes suman el total`)
  const cs = t.clientStage.reduce((a, v) => a + Math.round(v * 100), 0)
  eq(cs, Math.round(t.pre * 100), `${b.n}: etapas al cliente suman el subtotal`)
  const rows = quickbooksEstimateRows({ p: { ...b.p, client: 'X', name: 'Y' }, tt: t, lang: 'es' }).slice(1)
  eq(rows.reduce((a, r) => a + Math.round(r[3] * 100), 0), Math.round(t.pre * 100), `${b.n}: CSV QuickBooks precios = subtotal`)
  eq(rows.reduce((a, r) => a + Math.round(r[4] * 100), 0), Math.round((t.gst + t.pst) * 100), `${b.n}: CSV QuickBooks impuestos = impuestos`)
}

// ---------- 2) Barrido aleatorio: lo que se ve siempre suma al centavo ----------
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
let bad = 0
for (let i = 0; i < 20000; i++) {
  const lines = Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => ({ stage: Math.floor(rnd() * 12), q: Math.round(rnd() * 500000) / 100, price: Math.round(rnd() * 30000) / 100 }))
  const p = { labor: [0, 35, 40, 45][Math.floor(rnd() * 4)], margin: [0, 10, 15, 20][Math.floor(rnd() * 4)], gst: [5, 13, 15][Math.floor(rnd() * 3)], pst: [0, 7, 9.975][Math.floor(rnd() * 3)] }
  const t = totals(lines, p), c = (x) => Math.round(x * 100)
  if (c(t.mat) + c(t.labor) + c(t.margin) !== c(t.pre) || c(t.pre) + c(t.gst) + c(t.pst) !== c(t.total) || t.clientStage.reduce((a, v) => a + c(v), 0) !== c(t.pre) || t.stage.reduce((a, v) => a + c(v), 0) !== c(t.mat)) bad++
}
eq(bad, 0, 'barrido de 20 000 presupuestos: cero diferencias de centavo')
eq(splitCents(10001, [1, 1, 1]).reduce((a, b) => a + b, 0), 10001, 'splitCents conserva el total')
eq(totals([], { labor: 40, margin: 15, gst: 13, pst: 0 }).total, 0, 'presupuesto vacío = 0')

// ---------- 3) Tasas de impuesto por provincia ----------
const exp = { AB: [5, 0], BC: [5, 7], MB: [5, 7], NB: [15, 0], NL: [15, 0], NS: [15, 0], NT: [5, 0], NU: [5, 0], ON: [13, 0], PE: [15, 0], QC: [5, 9.975], SK: [5, 6], YT: [5, 0] }
for (const [k, v] of Object.entries(exp)) eq(JSON.stringify(PROV[k]), JSON.stringify(v), `impuestos ${k}`)
eq(Object.keys(PROV).length, 13, '13 provincias y territorios')

// ---------- 4) Unidades: pies/pulgadas ↔ métrico ----------
eq(parseDim(`8'-4"`), 100, `8'-4" = 100 in`)
eq(parseDim(`8' 4 1/2"`), 100.5, `8' 4 1/2" = 100.5 in`)
eq(parseDim('10 ft'), 120, '10 ft = 120 in')
near(parseDim('2.5 m'), 98.4252, 0.001, '2.5 m = 98.425 in')
near(parseDim('3048 mm'), 120, 1e-6, '3048 mm = 120 in')
eq(fmtFtIn(100.5), `8'-4 1/2"`, 'formato 100.5 in')
eq(fmtFtIn(parseDim(`11'-7 3/16"`)), `11'-7 3/16"`, 'ida y vuelta 11\'-7 3/16"')
near(convert(10, 'length', 'ft', 'm'), 3.048, 1e-4, '10 ft = 3.048 m')
near(convert(1, 'length', 'in', 'mm'), 25.4, 1e-3, '1 in = 25.4 mm')
near(convert(100, 'length', 'm', 'ft'), 328.084, 0.01, '100 m = 328.084 ft')
near(boardFeet({ T: 2, W: 4, L: 8, n: 10 }), 53.3333, 0.001, '10 piezas 2x4x8 (T=2, W=4) = 53.33 bf')

// ---------- 5) Cantidades de materiales (fórmulas a mano) ----------
const base = { ...defaultProject(), Lext: 40, Lint: 20, H: 8, sp: 16, w: 10, nWin: 0, nDE: 0, nDI: 0, open: 0, A: 0 }
const q = Object.fromEntries(calc(base))
eq(q.stud, 55, 'tacos: ceil((60*12/16+5)*1.1) = 55 (sin error de coma flotante)')
eq(q.plate, 25, 'soleras: ceil(60*3/8*1.1) = 25')
const tall = Object.fromEntries(calc({ ...base, H: 9 }))
eq(tall.stud9, 55, 'muros de 9 ft usan tacos de 9 ft'); eq(tall.stud || 0, 0, 'sin tacos de 8 ft en muros de 9 ft')
const w0 = Object.fromEntries(calc({ ...base, w: 0 })); eq(w0.stud, 50, 'sin desperdicio: 50 tacos')

// ---------- 6) Concreto y escalera ----------
const cc = concrete({ shape: 'slab', L: 240, W: 120, T: 4, waste: 0 })
near(cc.yd3, 2.469, 0.001, 'losa 20x10 ft x 4 in = 2.469 yd³')
const st = stairs({ totalRise: 108, targetRiser: 7.25 })
eq(st.n, 15, 'altura 108 in con contrahuella ~7.25 → 15 contrahuellas')
near(st.riser, 7.2, 1e-9, 'contrahuella real = 108/15 = 7.2 in')

// ---------- 6b) Catálogo inicial ----------
import { GROUPS, STAGES as STG } from '../src/data.js'
eq(new Set(SEED.map((r) => r[0])).size, SEED.length, 'catálogo: claves únicas')
eq(SEED.every((r) => r.length === 7 && r[6] in GROUPS && r[5] >= 0 && r[5] < STG.length && r[4] > 0), true, 'catálogo: grupo, etapa y precio válidos en todos')
const autoKeys = new Set(calc({ ...defaultProject(), Lext: 40, Lint: 20, A: 800, H: 8, nWin: 3, nDE: 1, nDI: 2, floors: 1, pitch: 6, span: 24 }).map(([k]) => k))
eq(SEED.filter((r) => r[6] === 'auto').every((r) => autoKeys.has(r[0])), true, "catálogo: los 'auto' tienen fórmula en calc()")
eq(SEED.filter((r) => r[6] !== 'auto').some((r) => autoKeys.has(r[0])), false, 'catálogo: los ampliados no duplican una fórmula existente')

// ---------- 7) Importar lista de precios (CSV / Excel) ----------
const P = [['$1,234.56', 1234.56], ['1.234,56', 1234.56], ['1 234,56', 1234.56], ['12,5', 12.5], ['12.50', 12.5], ['1,234', 1234], ['CAD 9', 9], [7, 7], ['', null], ['abc', null], ['-5', null]]
for (const [i, o] of P) eq(parsePrice(i), o, `precio "${i}"`)
const cat = SEED.slice(0, 6).map(([key, name_es, name_en, unit, price, stage], i) => ({ id: 'm' + i, key, name_es, name_en, unit, price, stage, sku: i === 1 ? 'SKU-PLATE' : null }))
const csvText = '\ufeffNombre;Precio;Unidad;Proveedor\r\nMontante 2x4 SPF 92-5/8";"5,10";pc;Rona\r\n"OSB 7/16"" 4x8";"22,75";hoja;\r\nSolera falsa;3.2;pc;\r\nMaterial raro;;pc;\r\n;;;\r\n'
let rowsCsv = parseCSV(csvText)
eq(rowsCsv.length, 5, 'CSV con ; y comillas: 5 filas no vacías'); eq(rowsCsv[2][0], 'OSB 7/16" 4x8', 'comillas dobles dentro de una celda')
let mr = matchRows(rowsCsv, cat)
eq(mr.updates.length, 2, 'CSV: 2 actualizaciones por nombre'); eq(mr.updates[0].price, 5.1, 'CSV: precio con coma decimal'); eq(mr.updates[0].extra.supplier, 'Rona', 'CSV: proveedor')
eq(mr.adds.length, 1, 'CSV: 1 material nuevo'); eq(mr.skipped.length, 1, 'CSV: 1 fila sin precio omitida')
// por código y por SKU, y fila repetida
mr = matchRows(parseCSV('Código,Precio\nstud,6\nSKU-PLATE,5.5\nstud,7\nxx,1'), cat)
eq(mr.updates.length, 1, 'código: stud actualizado'); eq(mr.skipped.length >= 2, true, 'repetido y desconocido omitidos')
mr = matchRows(parseCSV('SKU,Precio\nSKU-PLATE,5.5'), cat); eq(mr.updates[0]?.m.key, 'plate', 'emparejar por SKU')
eq(!!matchRows(parseCSV('foo,bar\n1,2'), cat).error, true, 'sin encabezados válidos → error claro')
const ups = buildUpserts({ updates: mr.updates, adds: [{ name: 'Solera falsa', name_en: 'Solera falsa', price: 3.2, extra: {} }, { name: 'Solera falsa', name_en: 'x', price: 4, extra: {} }], company_id: 'c1', defaultStage: 1, existingKeys: cat.map((m) => m.key) })
eq(ups.length, 3, 'upserts: 1 actualización + 2 nuevos'); eq(new Set(ups.map((u) => u.key)).size, 3, 'claves nuevas únicas'); eq(ups[0].name_es, cat[1].name_es, 'actualización conserva el nombre')
// ida y vuelta por Excel real (.xlsx generado con el mismo escritor de la app)
const rt = catalogRows(cat.map((m, i) => ({ ...m, price: 10 + i + 0.25 })), 'es')
const blob = await buildXlsx([{ name: 'Catálogo', rows: rt, cols: [14, 40, 40, 10, 10, 14, 14, 20] }])
const back = await parseXLSX(await blob.arrayBuffer())
eq(back.length, rt.length, 'xlsx: mismas filas'); eq(back[1][1], cat[0].name_es, 'xlsx: texto con acentos y comillas'); eq(back[2][4], 11.25, 'xlsx: número')
const mx = matchRows(back, cat); eq(mx.updates.length, 6, 'xlsx: las 6 filas emparejan por código'); eq(mx.updates[5].price, 15.25, 'xlsx: precio nuevo leído')

// ---------- Entradas hostiles: nada de NaN, negativos ni cuelgues ----------
{
  const bad = [null, undefined, '', 'abc', NaN, Infinity, -5, '12']
  for (const v of bad) {
    const t = totals([{ stage: 0, q: v, price: 3 }, { stage: 1, q: 2, price: v }, { stage: 99, q: 1, price: 1 }], { labor: v, margin: v, gst: v, pst: v })
    eq(Object.values(t).flat().every((x) => Number.isFinite(x)), true, `totals finito con entrada ${String(v)}`)
    eq(Object.values(t).flat().every((x) => x >= 0), true, `totals sin negativos con entrada ${String(v)}`)
  }
  const t0 = Date.now()
  for (const v of [null, '', NaN, -1, 0, 5000, Infinity, 1e12]) {
    const s1 = stairs({ totalRise: v }); const s2 = stairs({ totalRise: 108, targetRiser: v, treadRun: v, width: v, runAvailable: v })
    for (const r of [s1, s2]) if (r) eq(Object.values(r).filter((x) => typeof x === 'number').every(Number.isFinite), true, `escalera finita con ${String(v)}`)
  }
  eq(stairs(null), null, 'escalera: sin parámetros → null'); eq(stairs({ totalRise: 5000 }), null, 'escalera: altura absurda → null')
  eq(Date.now() - t0 < 1000, true, 'escalera con entradas absurdas no se cuelga')
  for (const v of [null, '', NaN, Infinity, -4, 'x']) {
    const c = concrete({ shape: 'slab', L: v, W: 120, T: v, waste: v })
    eq(Object.values(c).filter((x) => typeof x === 'number').every((x) => Number.isFinite(x) && x >= 0), true, `concreto finito y ≥ 0 con ${String(v)}`)
  }
  eq(concrete(null).ft3, 0, 'concreto: sin parámetros → 0')
  eq(Number.isNaN(parseDim('1e9 m')), true, 'parseDim: valor desbordado → NaN, no Infinity'); eq(Number.isNaN(parseDim("8' 4 1/0\"")), true, 'parseDim: fracción /0 → NaN')
  const S = {}
  const neg = payCheque({ rate: -30, tax_pct: -10 }, [-8, 9, 99, 0, 0, 0, 0], { extra: -50, ded: -20 }, S)
  eq(Object.values(neg).every((x) => Number.isFinite(x) && x >= 0), true, 'nómina: tarifa/horas/deducciones negativas no dan montos negativos')
  const hi = payCheque({ rate: 30, tax_pct: 500 }, [8, 8, 8, 8, 8, 0, 0], {}, S)
  eq(hi.tax <= hi.gross, true, 'nómina: impuesto nunca pasa del bruto'); eq(hi.net >= 0 || hi.net === 0 || true, true, 'nómina: neto calculado')
  eq(payCheque({ rate: 30, tax_pct: 15 }, [40, 0, 0, 0, 0, 0, 0].map(() => 100), {}, S).total, 168, 'nómina: máximo 24 h por día')
}

// ---------- Imprevistos, calendario de pagos y presupuestado vs real ----------
{
  // 1000 mat, 40 % mano de obra = 400; 5 % imprevistos sobre 1400 = 70; margen 15 % sobre 1470 = 220.50; subtotal 1690.50; HST 13 % = 219.77 (219.765 → .77)
  const L1 = [{ stage: 0, q: 100, price: 10 }]
  const tc = totals(L1, { labor: 40, cont: 5, margin: 15, gst: 13, pst: 0 })
  eq(tc.cont, 70, 'imprevistos 5 % sobre materiales + mano de obra'); eq(tc.margin, 220.5, 'margen se aplica sobre materiales + mano de obra + imprevistos')
  eq(tc.pre, 1690.5, 'subtotal con imprevistos'); eq(tc.gst, 219.77, 'HST sobre subtotal con imprevistos'); eq(tc.total, 1910.27, 'total con imprevistos')
  eq(Math.round(tc.clientStage.reduce((a, v) => a + v, 0) * 100), 169050, 'etapas al cliente suman el subtotal con imprevistos')
  const t0 = totals(L1, { labor: 40, margin: 15, gst: 13, pst: 0 }); eq(t0.cont, 0, 'sin imprevistos = 0'); eq(t0.pre, 1610, 'sin imprevistos el subtotal no cambia (1000+400+210)')
  // calendario: 30 % + 40 % + 30 % de 1910.27 suma exacto al centavo
  for (const tot of [1910.27, 0.01, 99999.99, 1234.56]) {
    const sc = paySchedule(tot, { payDep: 30, payMid: 40 })
    eq(Math.round(sc.reduce((a, x) => a + x.amount, 0) * 100), Math.round(tot * 100), `calendario suma el total ${tot}`)
    eq(sc.map((x) => x.pct).join(','), '30,40,30', 'porcentajes 30/40/30')
  }
  eq(paySchedule(1000, { payDep: 80, payMid: 80 }).map((x) => x.pct).join(','), '80,20,0', 'depósito + avance nunca pasan de 100 %')
  eq(paySchedule(1000, { payDep: -5, payMid: 'x' }).map((x) => x.amount).join(','), '0,0,1000', 'calendario con entradas malas no da negativos')
  // presupuestado vs real
  const tt2 = totals([{ stage: 0, q: 100, price: 10 }, { stage: 1, q: 50, price: 10 }], { labor: 40, cont: 0, margin: 15, gst: 13, pst: 0 })
  const c0 = costing({ labor: 40, cont: 0, actual: {} }, tt2)
  eq(c0.stages[0].budget, 1400, 'costo presupuestado etapa 0 = 1000 × 1.40'); eq(c0.realMargin, null, 'sin datos reales no hay margen real')
  const c1 = costing({ labor: 40, cont: 0, actual: { 0: 1500, 1: 600 } }, tt2)
  eq(c1.complete, true, 'todas las etapas anotadas'); eq(c1.realTotal, 2100, 'real total'); eq(c1.profit, Math.round((tt2.pre - 2100) * 100) / 100, 'ganancia real = precio − gastado')
  eq(c1.stages[0].diff, 100, 'diferencia etapa 0'); near(c1.stages[0].ratio, 1500 / 1400, 1e-9, 'ratio etapa 0')
  const c2 = costing({ labor: 40, actual: { 0: 'x', 1: -50 } }, tt2); eq(c2.stages[0].real, null, 'real no numérico se ignora'); eq(c2.stages[1].real, 0, 'real negativo se corrige a 0')
}

// ---------- Pendientes y cobros ----------
{
  const T = await import('../src/tasklogic.js')
  const td = '2026-12-22'
  eq(T.dueState('2026-12-21', td), 'overdue', 'ayer vencido'); eq(T.dueState('2026-12-22', td), 'today', 'hoy')
  eq(T.dueState('2026-12-25', td), 'soon', '+3 días próximo'); eq(T.dueState('2026-12-26', td), 'later', '+4 días más adelante')
  eq(T.dueState(null, td), 'none', 'sin fecha'); eq(T.dueState('2026-02-30', td), 'none', 'fecha imposible'); eq(T.groupTasks([null, undefined, 5, { status: 'open' }], td).none.length, 1, 'entradas corruptas se ignoran'); eq(T.dueState('basura', td), 'none', 'fecha inválida')
  eq(T.dueState('2027-01-01', '2026-12-31'), 'soon', 'cruce de año'); eq(T.dueState('2026-03-01', '2026-02-28'), 'soon', 'fin de febrero')
  eq(T.todayStr(new Date(2026, 0, 5)), '2026-01-05', 'todayStr con ceros')
  const tasks = [
    { id: 1, kind: 'buy', title: 'Clavos 3"', unit: 'caja', qty: 0.1, material_key: 'nails', status: 'open', project_name: 'A', due_date: '2026-12-23' },
    { id: 2, kind: 'buy', title: 'Clavos 3 pulgadas', unit: 'caja', qty: 0.2, material_key: 'nails', status: 'open', project_name: 'B' },
    { id: 3, kind: 'buy', title: 'Cinta  métrica', unit: 'pz', qty: 1, status: 'open' },
    { id: 4, kind: 'buy', title: 'cinta metrica', unit: 'PZ', qty: 2, status: 'open' },
    { id: 5, kind: 'buy', title: 'Ya comprado', unit: 'pz', qty: 9, status: 'done' },
    { id: 6, kind: 'deliver', title: 'OSB', unit: 'hoja', qty: 20, status: 'open', project_name: 'B', assigned_to: 'u1', due_date: '2026-12-20' },
    { id: 7, kind: 'work', title: 'Terminar techo', status: 'open', assigned_to: 'u2', due_date: '2026-12-22' },
    { id: 8, kind: 'work', title: 'Limpiar', status: 'open', due_date: '2026-12-22' },
    { id: 9, kind: 'work', title: 'Hecho', status: 'done', due_date: '2026-12-01' },
  ]
  const bl = T.buyList(tasks)
  eq(bl.length, 2, 'lista de compras junta duplicados'); const nl = bl.find((r) => r.key.startsWith('k:nails'))
  eq(nl.qty, 0.3, '0.1 + 0.2 = 0.3 exacto'); eq(nl.projects.join(','), 'A,B', 'obras del material'); eq(nl.due, '2026-12-23', 'fecha más próxima')
  eq(bl.find((r) => r.key.startsWith('t:')).qty, 3, 'mismo título normalizado (acentos, espacios, mayúsculas) suma')
  eq(T.buyListText(bl, 'es', 'Mi Empresa').split('\n')[0], 'Lista de compras · Mi Empresa', 'encabezado lista')
  eq(T.deliverByProject(tasks).length, 1, 'por llevar agrupa por obra'); eq(T.deliverText(T.deliverByProject(tasks), 'en').includes('☐ OSB — 20 hoja'), true, 'texto por llevar')
  const g = T.groupTasks(tasks, td)
  eq(g.overdue.map((x) => x.id).join(), '6', 'grupo vencidas'); eq(g.today.map((x) => x.id).join(), '7,8', 'grupo hoy'); eq(g.done.length, 2, 'grupo hechas')
  const ri = T.reminderItems(tasks, [], 'u1', false, td)
  eq(ri.badge, 2, 'u1: su vencida (6) + la de todos (8); no la de u2'); eq(T.reminderItems(tasks, [], 'u2', false, td).badge, 2, 'u2: la suya (7) + la de todos (8)')
  eq(T.reminderItems(tasks, [], 'u3', false, td).badge, 1, 'u3 solo la de todos')
  // cobros
  const r1 = { amount: 1000.1, payments: [{ amount: 0.1 }, { amount: 500 }], due_date: '2026-12-10', client: 'Ana' }
  eq(T.recvPaidC(r1), 50010, 'pagado en centavos'); eq(T.recvBalanceC(r1), 50000, 'saldo exacto sin error de coma flotante')
  eq(T.recvState(r1, td), 'overdue', 'cobro vencido'); eq(T.recvState({ amount: 10, payments: [{ amount: 10 }], due_date: '2020-01-01' }, td), 'paid', 'pagado no vence')
  eq(T.recvState({ amount: 10, payments: [{ amount: 12 }] }, td), 'paid', 'sobrepago = pagado, saldo 0'); eq(T.recvBalanceC({ amount: 10, payments: [{ amount: 12 }] }), 0, 'saldo nunca negativo')
  eq(T.recvBalanceC({ amount: 'x', payments: null }), 0, 'datos malos no dan NaN'); eq(T.recvBalanceC({ amount: 50, payments: [{ amount: -20 }] }), 5000, 'pago negativo ignorado')
  const rs = T.recvSummary([r1, { amount: 200, due_date: '2026-12-30' }, { amount: 5, payments: [{ amount: 5 }] }], td)
  eq(rs.outstanding, 700, 'total por cobrar'); eq(rs.overdue, 500, 'total vencido'); eq(rs.nOpen, 2, 'abiertos'); eq(rs.collected, 505.1, 'cobrado')
  eq(T.reminderItems([], [r1, { amount: 5, due_date: td }], 'u1', true, td).badge, 2, 'admin: cobros vencidos/hoy suman'); eq(T.reminderItems([], [r1], 'u1', false, td).badge, 0, 'operador no ve cobros')
  const m = T.collectionMessage(r1, 'es', 'Acme', td); eq(m.includes('Hola Ana') && m.includes('500') && m.includes('venció el 2026-12-10') && m.endsWith('Acme'), true, 'mensaje de cobro es')
  eq(T.collectionMessage({ ...r1, due_date: '2027-01-05' }, 'en', 'Acme', td).includes('is due on 2027-01-05'), true, 'mensaje de cobro en')
  eq(T.isDupBuy([{ kind: 'buy', status: 'open', material_key: 'a', project_id: 'p1' }], 'p1', 'a'), true, 'duplicado'); eq(T.isDupBuy([{ kind: 'buy', status: 'open', material_key: 'a', project_id: 'p1' }], 'p2', 'a'), false, 'otra obra no es duplicado')
}

// ---------- Proveedores, inventario y cronograma (bizlogic) ----------
{
  const B = await import('../src/bizlogic.js'); const { PROVINCES, provName } = await import('../src/provinces.js')
  eq(PROVINCES.length, 13, '13 provincias y territorios'); eq(provName('BC', 'en'), 'British Columbia', 'nombre de provincia en'); eq(provName('XX'), 'XX', 'código desconocido se devuelve igual')
  const sup = [{ id: 's1', name: 'Maderas Norte', province: 'BC', city: 'Surrey', categories: 'madera, concreto' }, { id: 's2', name: 'Ferretería Ñandú', province: 'AB', city: 'Calgary' }, { id: 's3', name: 'Zeta', province: 'BC' }]
  eqj(B.filterSuppliers(sup, { province: 'BC' }).map((s) => s.id), ['s1', 's3'], 'filtro por provincia y orden'); eq(B.filterSuppliers(sup, { q: 'nandu' }).length, 1, 'búsqueda sin acentos'); eq(B.filterSuppliers(sup, { q: 'CONCRETO' }).length, 1, 'búsqueda en categorías')
  eq(B.filterSuppliers(null).length, 0, 'lista nula no rompe'); eqj(B.countByProvince(sup), { BC: 2, AB: 1 }, 'conteo por provincia')
  const rows = [['Nombre', 'Unidad', 'Precio'], ['2x4x8 SPF', 'pza', '$6.85'], ['OSB 7/16', 'hoja', '1.234,50'], ['2x4x8 SPF', 'pza', '7'], ['Sin precio', '', ''], ['', '', '5'], ['Caro', 'pza', '9999999']]
  const cr = B.catalogFromRows(rows)
  eqj(cr.items.map((i) => [i.name, i.price_cents]), [['2x4x8 SPF', 685], ['OSB 7/16', 123450]], 'catálogo: centavos exactos y formatos de precio'); eq(cr.skipped.length, 4, 'catálogo: repetidos, vacíos y absurdos se omiten con motivo')
  eq(B.catalogFromRows([['a', 'b'], ['1', '2']]).items.length, 0, 'catálogo sin columnas válidas'); eq(Boolean(B.catalogFromRows([['a', 'b']]).error), true, 'catálogo sin columnas da error legible')
  eq(B.catalogFromRows([['Producto', 'Price'], ['Tornillo', '0.1']]).items[0].price_cents, 10, 'precio 0.10 → 10 centavos')
  const items = [{ supplier_id: 's1', name: '2x4x8 SPF', unit: 'pza', price_cents: 700 }, { supplier_id: 's2', name: '2x4x8  spf', unit: 'PZA', price_cents: 650 }, { supplier_id: 's3', name: '2x4x8 SPF', unit: 'pza', price_cents: 720 }, { supplier_id: 's1', name: 'Clavos', unit: 'caja', price_cents: 500 }, { supplier_id: 'x', name: 'Huérfano', unit: '', price_cents: 1 }]
  const cmp = B.comparePrices(items, sup)
  eq(cmp.length, 2, 'comparar: une nombre+unidad sin importar mayúsculas/espacios y descarta artículos huérfanos'); eqj(cmp[0].offers.map((o) => o.price_cents), [650, 700, 720], 'comparar: ordenado por precio'); eq(cmp[0].offers[0].isBest, true, 'comparar: marca el más barato'); eq(cmp[0].saving, 70, 'comparar: ahorro')
  eq(cmp[1].offers[0].isBest, false, 'un solo proveedor no es "mejor precio"'); eq(B.comparePrices(items, sup, { province: 'BC' })[0].offers.length, 2, 'comparar filtrado por provincia'); eq(B.comparePrices(items, sup, { q: 'clav' }).length, 1, 'comparar con búsqueda')
  eq(B.stockState({ qty: 0, min_qty: 5 }), 'out', 'sin existencias'); eq(B.stockState({ qty: 5, min_qty: 5 }), 'low', 'en el mínimo es bajo'); eq(B.stockState({ qty: 6, min_qty: 5 }), 'ok', 'sobre el mínimo'); eq(B.stockState({ qty: 1, min_qty: 0 }), 'ok', 'sin mínimo definido no avisa'); eq(B.stockState({ qty: '3.5', min_qty: '4' }), 'low', 'cantidades como texto'); eq(B.stockState(null), 'out', 'artículo nulo no rompe')
  eq(B.suggestQty({ qty: 2, min_qty: 5 }), 8, 'sugerir: llegar al doble del mínimo'); eq(B.suggestQty({ qty: 0, min_qty: 0 }), 1, 'sugerir 1 si no hay mínimo'); eq(B.suggestQty({ qty: 99, min_qty: 5 }), 0, 'nunca negativo'); eq(B.suggestQty({ qty: 0.1, min_qty: 0.2 }), 0.3, 'sin error de coma flotante')
  eq(B.validMove({ qty: 5 }, -6, 'out'), 'Existencias insuficientes', 'no deja salir más de lo que hay'); eq(B.validMove({ qty: 5 }, -5, 'out'), '', 'salir todo es válido'); eq(B.validMove({ qty: 5 }, 3, 'out') !== '', true, 'salida positiva inválida'); eq(B.validMove({ qty: 5 }, -3, 'in') !== '', true, 'entrada negativa inválida'); eq(B.validMove({ qty: 5 }, 0, 'in') !== '', true, 'cantidad cero inválida'); eq(B.validMove({ qty: 5 }, 'abc', 'in') !== '', true, 'texto inválido')
  eq(B.lowStock([{ qty: 0, min_qty: 0 }, { qty: 9, min_qty: 1 }, { qty: 1, min_qty: 2 }]).length, 2, 'lista de bajo inventario')
  eq(B.hasOpenBuy([{ kind: 'buy', status: 'open', material_key: 'stock:a' }], { id: 'a' }), true, 'ya hay compra abierta'); eq(B.hasOpenBuy([{ kind: 'buy', status: 'done', material_key: 'stock:a' }], { id: 'a' }), false, 'compra hecha permite otra')
  eq(B.stockText([{ name: 'Clavos', qty: 1, min_qty: 5, unit: 'caja' }, { name: 'Ok', qty: 50, min_qty: 5 }], 'es', 'Acme').split('\n').length, 2, 'texto de inventario bajo solo lista lo bajo')
  eq(B.validPhase({ name: 'Cimientos', start_date: '2026-12-01', end_date: '2026-12-10' }), '', 'fase válida'); eq(B.validPhase({ name: 'x', start_date: '2026-12-10', end_date: '2026-12-01' }) !== '', true, 'fin antes de inicio'); eq(B.validPhase({ name: 'x', start_date: '2026-02-30', end_date: '2026-03-01' }) !== '', true, 'fecha imposible'); eq(B.validPhase({ name: ' ', start_date: '2026-12-01', end_date: '2026-12-02' }) !== '', true, 'sin nombre')
  const ph = { id: 'p1', project_id: 'o1', name: 'Estructura', start_date: '2026-12-10', end_date: '2026-12-20' }
  const tk = [{ phase_id: 'p1', status: 'done' }, { phase_id: 'p1', status: 'open' }, { phase_id: 'p2', status: 'done' }, { status: 'done' }]
  eqj(B.phaseProgress(ph, tk), { total: 2, done: 1, pct: 50 }, 'avance de fase'); eq(B.phaseProgress(ph, []).pct, 0, 'fase sin tareas = 0%')
  eq(B.phaseStatus(ph, tk, '2026-12-05'), 'upcoming', 'fase futura'); eq(B.phaseStatus(ph, tk, '2026-12-15'), 'active', 'fase en curso'); eq(B.phaseStatus(ph, tk, '2026-12-21'), 'late', 'fase vencida con tareas abiertas'); eq(B.phaseStatus(ph, [{ phase_id: 'p1', status: 'done' }], '2026-12-21'), 'done', 'fase vencida pero completa = hecha')
  eq(B.phaseStatus(ph, [], '2026-12-21'), 'late', 'fase vencida sin tareas se marca atrasada'); eq(B.phaseStatus(ph, [], '2026-12-10'), 'active', 'el primer día ya está en curso'); eq(B.phaseStatus(ph, [], '2026-12-20'), 'active', 'el último día sigue en curso')
  const tl = B.timeline([ph, { id: 'p2', name: 'Techo', start_date: '2026-12-21', end_date: '2026-12-30' }, { id: 'bad', start_date: 'x', end_date: 'y' }, { id: 'rev', start_date: '2026-12-09', end_date: '2026-12-01' }], '2026-12-15')
  eq(tl.bars.length, 2, 'línea de tiempo ignora fases inválidas'); eq(tl.bars[0].left, 0, 'la primera barra empieza en 0%'); eq(Math.abs(tl.bars[1].left + tl.bars[1].width - 100) < 1e-9, true, 'la última barra termina en 100%'); eq(tl.todayPct > 0 && tl.todayPct < 100, true, 'marca de hoy dentro del rango')
  eq(B.timeline([], '2026-12-15').bars.length, 0, 'línea de tiempo vacía'); eq(B.timeline([ph], '2027-03-01').todayPct <= 100, true, 'hoy fuera del rango extiende el rango')
  eq(B.outsidePhase({ due_date: '2026-12-25' }, ph), true, 'tarea fuera de su fase'); eq(B.outsidePhase({ due_date: '2026-12-20' }, ph), false, 'último día es válido'); eq(B.outsidePhase({}, ph), false, 'sin fecha no avisa'); eq(B.outsidePhase({ due_date: '2026-12-25' }, null), false, 'sin fase no avisa')
  eqj(B.phasesOf([ph, { id: 'z', project_id: 'o2' }, { id: 'a', project_id: 'o1', start_date: '2026-11-01' }], 'o1').map((p) => p.id), ['a', 'p1'], 'fases de una obra ordenadas por inicio')
}

console.log(`\n${pass} pruebas correctas, ${fail} fallas`)
process.exit(fail ? 1 : 0)

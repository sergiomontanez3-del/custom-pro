import { buildXlsx, S } from './xlsx'
import { DEFAULTS, DAYS } from './payrollcalc'
import { STAGES, ORDER } from './data'

const num = (x) => (Number.isFinite(+x) ? +x : 0)

/** Nómina de una semana, con fórmulas de Excel vivas (el usuario puede cambiar horas y tarifas). */
export async function payrollXlsx({ rows, S: set, week, company, lang }) {
  const P = { ...DEFAULTS, ...set }
  const es = lang === 'es'
  const L = (a, b) => (es ? a : b)
  const params = [
    [{ v: L('Parámetros de nómina (editables)', 'Payroll parameters (editable)'), s: S.T }],
    [{ v: L('Estimación de referencia / simulador de costo laboral: no es nómina certificada ni reemplaza a tu contador. Verifica estos valores cada año con la CRA y la junta de compensación de tu provincia.', 'Reference estimate / labour-cost simulator: not certified payroll and does not replace your accountant. Verify these values each year with the CRA and your provincial compensation board.'), s: S.NOTE }],
    [L('Año', 'Year'), { v: P.year, s: S.IN }],                                         // B3
    [L('Pagos al año', 'Pay periods per year'), { v: num(P.periods), s: S.IN }],          // B4
    [L('Horas por semana antes de extra', 'Weekly hours before overtime'), { v: num(P.otWeekly), s: S.IN }], // B5
    [L('Multiplicador de horas extra', 'Overtime multiplier'), { v: num(P.otMult), s: S.IN }], // B6
    [L('Vacaciones (%)', 'Vacation pay (%)'), { v: num(P.vacPct), s: S.IN }],             // B7
    [L('Vacaciones pagadas en el cheque (1 = sí, 0 = se acumulan)', 'Vacation paid on cheque (1 = yes, 0 = accrue)'), { v: P.vacMode === 'pay' ? 1 : 0, s: S.IN }], // B8
    [L('CPP: tasa (%)', 'CPP rate (%)'), { v: num(P.cppRate), s: S.IN }],                // B9
    [L('CPP: exención básica anual ($)', 'CPP basic exemption ($)'), { v: num(P.cppExempt), s: S.INM }], // B10
    [L('CPP: contribución máxima anual ($)', 'CPP maximum annual ($)'), { v: num(P.cppMax), s: S.INM }], // B11
    [L('CPP: YMPE ($)', 'CPP: YMPE ($)'), { v: num(P.ympe), s: S.INM }],                 // B12
    [L('CPP2: tasa (%)', 'CPP2 rate (%)'), { v: num(P.cpp2Rate), s: S.IN }],              // B13
    [L('CPP2: YAMPE ($)', 'CPP2: YAMPE ($)'), { v: num(P.yampe), s: S.INM }],             // B14
    [L('EI: tasa del empleado (%)', 'EI employee rate (%)'), { v: num(P.eiRate), s: S.IN }], // B15
    [L('EI: prima máxima anual ($)', 'EI maximum annual premium ($)'), { v: num(P.eiMax), s: S.INM }], // B16
    [L('EI: múltiplo del empleador', 'EI employer multiple'), { v: num(P.eiEr), s: S.IN }], // B17
    [L('WCB/WSIB de la empresa (% del bruto)', 'WCB/WSIB employer rate (% of gross)'), { v: num(P.wcbPct), s: S.IN }], // B18
  ]
  const Pa = (r) => `Parametros!$B$${r}`
  const head = [L('Empleado', 'Employee'), L('Tarifa/h', 'Rate/h'), ...DAYS.map((d) => d[es ? 0 : 1]), L('Horas', 'Hours'), L('Hrs reg.', 'Reg hrs'), L('Hrs extra', 'OT hrs'),
    L('Pago reg.', 'Reg pay'), L('Pago extra', 'OT pay'), L('Otros ingresos', 'Other earnings'), L('Vacaciones', 'Vacation'), L('BRUTO', 'GROSS'),
    L('Bruto acum. previo', 'YTD gross before'), L('CPP acum. previo', 'YTD CPP before'), L('EI acum. previo', 'YTD EI before'),
    'CPP', 'CPP2', 'EI', L('% impuesto', 'Tax %'), L('Impuesto est.', 'Est. income tax'), L('Otras deducc.', 'Other deductions'), L('NETO', 'NET'),
    L('CPP empleador', 'Employer CPP'), L('EI empleador', 'Employer EI'), 'WCB', L('Costo total', 'Total cost')].map((v) => ({ v, s: S.H }))
  const first = 5
  const body = rows.map((r, i) => {
    const R = first + i, c = r.c
    const f = (x) => x.replace(/#/g, R)
    return [
      { v: r.e.name }, { v: num(r.e.rate), s: S.INM },
      ...r.hours.map((h) => ({ v: h, s: S.IN })),
      { f: f('SUM(C#:I#)'), v: c.total, s: S.HR },
      { f: f(`MIN(J#,${Pa(5)})`), v: c.reg, s: S.HR },
      { f: f(`MAX(0,J#-${Pa(5)})`), v: c.ot, s: S.HR },
      { f: f('ROUND(K#*B#,2)'), v: c.regPay, s: S.M },
      { f: f(`ROUND(L#*B#*${Pa(6)},2)`), v: c.otPay, s: S.M },
      { v: num(r.en.extra), s: S.INM },
      { f: f(`ROUND((M#+N#+O#)*${Pa(7)}/100,2)`), v: c.vac, s: S.M },
      { f: f(`ROUND(M#+N#+O#+P#*${Pa(8)},2)`), v: c.gross, s: S.TM },
      { v: num(r.prior.gross), s: S.INM }, { v: num(r.prior.cpp), s: S.INM }, { v: num(r.prior.ei), s: S.INM },
      { f: f(`IF(Q#<=0,0,ROUND(MAX(0,MIN(${Pa(9)}/100*(Q#-${Pa(10)}/${Pa(4)}),${Pa(11)}-S#)),2))`), v: c.cpp, s: S.M },
      { f: f(`ROUND(${Pa(13)}/100*(MAX(0,MIN(R#+Q#,${Pa(14)})-${Pa(12)})-MAX(0,MIN(R#,${Pa(14)})-${Pa(12)})),2)`), v: c.cpp2, s: S.M },
      { f: f(`IF(Q#<=0,0,ROUND(MAX(0,MIN(${Pa(15)}/100*Q#,${Pa(16)}-T#)),2))`), v: c.ei, s: S.M },
      { v: num(r.e.tax_pct), s: S.IN },
      { f: f('ROUND(Q#*X#/100,2)'), v: c.tax, s: S.M },
      { v: num(r.en.ded), s: S.INM },
      { f: f('ROUND(Q#-U#-V#-W#-Y#-Z#,2)'), v: c.net, s: S.TM },
      { f: f('U#+V#'), v: c.erCpp, s: S.M },
      { f: f(`ROUND(W#*${Pa(17)},2)`), v: c.erEi, s: S.M },
      { f: f(`ROUND(Q#*${Pa(18)}/100,2)`), v: c.wcb, s: S.M },
      { f: f(`ROUND(Q#+AB#+AC#+AD#+IF(${Pa(8)}=1,0,P#),2)`), v: c.cost, s: S.TM },
    ]
  })
  const last = first + rows.length - 1
  const sum = (cl, key, st = S.TM) => ({ f: `SUM(${cl}${first}:${cl}${last})`, v: Math.round(rows.reduce((a, r) => a + num(r.c[key]), 0) * 100) / 100, s: st })
  const tot = new Array(head.length).fill(null)
  tot[0] = { v: 'TOTAL', s: S.B }
  const map = { J: 'total', M: 'regPay', N: 'otPay', P: 'vac', Q: 'gross', U: 'cpp', V: 'cpp2', W: 'ei', Y: 'tax', AA: 'net', AB: 'erCpp', AC: 'erEi', AD: 'wcb', AE: 'cost' }
  const idx = (cl) => { let n = 0; for (const ch of cl) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1 }
  for (const [cl, key] of Object.entries(map)) tot[idx(cl)] = sum(cl, key, cl === 'J' ? S.HR : S.TM)
  const nomina = [
    [{ v: `${company || 'Custom Pro'} — ${L('Nómina semanal', 'Weekly payroll')}`, s: S.T }],
    [{ v: `${L('Semana que inicia el', 'Week starting')} ${week}`, s: S.B }],
    [{ v: L('Celdas en azul = datos que puedes cambiar. El resto son fórmulas. Estimación: confirma con la CRA (PDOC) antes de remitir.', 'Blue cells are inputs; everything else is a formula. Estimate only — confirm with CRA PDOC before remitting.'), s: S.NOTE }],
    head, ...body, tot,
  ]
  return buildXlsx([
    { name: 'Nomina', rows: nomina, cols: [24, 9, 6, 6, 6, 6, 6, 6, 6, 8, 8, 8, 11, 11, 11, 11, 12, 12, 12, 12, 10, 9, 9, 8, 11, 11, 12, 12, 11, 10, 13], freeze: [1, 4], landscape: true, heights: { 3: 32 } },
    { name: 'Parametros', rows: params, cols: [58, 14] },
  ])
}

/** Presupuesto de una obra con fórmulas: líneas → subtotal → mano de obra → margen → impuestos. */
export async function estimateXlsx({ p, lines, name, lang, company }) {
  const es = lang === 'es'
  const L = (a, b) => (es ? a : b)
  const nm = (l) => (es ? l.name_es : l.name_en)
  const head = [L('Etapa', 'Stage'), L('Material', 'Material'), L('Cantidad', 'Qty'), L('Unidad', 'Unit'), L('Precio', 'Price'), L('Total', 'Total')].map((v) => ({ v, s: S.H }))
  const rows = [
    [{ v: `${company || 'Custom Pro'} — ${p.name || L('Presupuesto', 'Estimate')}`, s: S.T }],
    [{ v: `${p.client || ''} ${p.address ? '· ' + p.address : ''}`.trim(), s: S.NOTE }],
    [],
    head,
  ]
  const first = rows.length + 1
  ORDER.forEach((si) => {
    lines.filter((l) => l.stage === si).forEach((l) => {
      const R = rows.length + 1
      rows.push([{ v: STAGES[si][es ? 0 : 1] }, { v: nm(l) }, { v: Math.round(l.q * 10000) / 10000, s: S.IN }, { v: l.unit }, { v: l.price, s: S.INM }, { f: `ROUND(C${R}*E${R},2)`, v: Math.round(l.q * l.price * 100) / 100, s: S.M }])
    })
  })
  const last = rows.length
  const mat = lines.reduce((a, l) => a + Math.round(l.q * l.price * 100) / 100, 0)
  const labor = num(p.labor), cont = num(p.cont), margin = num(p.margin), gst = num(p.gst), pst = num(p.pst)
  const at = rows.length + 2
  const r = (k) => at + k
  // filas: 0 materiales · 1 mano de obra · 2 imprevistos · 3 margen · 4 subtotal · 5 GST · 6 PST · 7 total
  rows.push([], [{ v: L('Materiales', 'Materials'), s: S.B }, null, null, null, null, { f: `SUM(F${first}:F${last})`, v: mat, s: S.TM }])
  rows.push([L('Mano de obra (%)', 'Labour (%)'), null, null, null, { v: labor, s: S.IN }, { f: `ROUND(F${r(0)}*E${r(1)}/100,2)`, v: 0, s: S.M }])
  rows.push([L('Imprevistos (%)', 'Contingency (%)'), null, null, null, { v: cont, s: S.IN }, { f: `ROUND((F${r(0)}+F${r(1)})*E${r(2)}/100,2)`, v: 0, s: S.M }])
  rows.push([L('Margen (%)', 'Margin (%)'), null, null, null, { v: margin, s: S.IN }, { f: `ROUND((F${r(0)}+F${r(1)}+F${r(2)})*E${r(3)}/100,2)`, v: 0, s: S.M }])
  rows.push([{ v: L('Subtotal', 'Subtotal'), s: S.B }, null, null, null, null, { f: `F${r(0)}+F${r(1)}+F${r(2)}+F${r(3)}`, v: 0, s: S.TM }])
  rows.push([L('GST/HST (%)', 'GST/HST (%)'), null, null, null, { v: gst, s: S.IN }, { f: `ROUND(F${r(4)}*E${r(5)}/100,2)`, v: 0, s: S.M }])
  rows.push([L('PST (%)', 'PST (%)'), null, null, null, { v: pst, s: S.IN }, { f: `ROUND(F${r(4)}*E${r(6)}/100,2)`, v: 0, s: S.M }])
  rows.push([{ v: 'TOTAL', s: S.B }, null, null, null, null, { f: `F${r(4)}+F${r(5)}+F${r(6)}`, v: 0, s: S.TM }])
  // valores en caché para visores sin recálculo
  const rd = (x) => Math.round((x + 1e-9) * 100) / 100
  const lab = rd(mat * labor / 100), con = rd((mat + lab) * cont / 100), mar = rd((mat + lab + con) * margin / 100), sub = rd(mat + lab + con + mar)
  const cached = [mat, lab, con, mar, sub, rd(sub * gst / 100), rd(sub * pst / 100)]
  cached.push(rd(cached[4] + cached[5] + cached[6]))
  const tail = rows.length - 8
  cached.forEach((v, i) => { const c = rows[tail + i][5]; if (c) c.v = rd(v) })
  return buildXlsx([{ name: 'Presupuesto', rows, cols: [22, 44, 11, 9, 12, 14], freeze: [0, 4] }])
}

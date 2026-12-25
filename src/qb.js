// Exportadores CSV compatibles con QuickBooks (etapa 1 de la hoja de ruta: sin API ni costo mensual).
// Son funciones puras: reciben datos y devuelven filas, para poder probarlas sin pantalla.
import { splitCents, toCSV } from './lib'
import { ORDER, STAGES } from './data'
import { DAYS, addDays, n } from './payrollcalc'

const cents = (x) => Math.round((Number(x) || 0) * 100)

/**
 * Propuesta → una fila por etapa. Cantidad 1, precio = monto al cliente (ya con mano de obra y margen,
 * sin exponer precios unitarios). La suma de precios = subtotal; la suma de impuestos = GST/HST + PST.
 * Columnas de QuickBooks primero: Cliente, Concepto, Cantidad, Precio, Impuestos.
 */
export function quickbooksEstimateRows({ p, tt, lang = 'es' }) {
  const L = lang === 'es' ? 0 : 1
  const stages = ORDER.map((i) => ({ name: STAGES[i][L], amt: tt.clientStage[i] })).filter((r) => r.amt > 0)
  const preC = cents(tt.pre)
  const prices = splitCents(preC, stages.map((s) => s.amt))
  const taxC = cents(tt.pre * (Number(p.gst) + Number(p.pst)) / 100)
  const taxes = splitCents(taxC, prices)
  const rate = Number(p.gst || 0) + Number(p.pst || 0)
  const head = lang === 'es'
    ? ['Cliente', 'Concepto', 'Cantidad', 'Precio', 'Impuestos', 'Tasa de impuesto (%)', 'Referencia']
    : ['Customer', 'Description', 'Quantity', 'Price', 'Tax', 'Tax rate (%)', 'Reference']
  const ref = (p.name || '').trim()
  const rows = stages.map((s, i) => [p.client || '', s.name, 1, (prices[i] / 100).toFixed(2), (taxes[i] / 100).toFixed(2), rate, ref])
  return [head, ...rows]
}

/** Nómina → una fila por empleado por día con horas. Nombre de empleado, Fecha, Horas. */
export function quickbooksHoursRows({ rows, week, lang = 'es' }) {
  const head = lang === 'es' ? ['Nombre de empleado', 'Fecha', 'Horas'] : ['Employee name', 'Date', 'Hours']
  const out = []
  rows.forEach((r) => {
    r.hours.forEach((h, i) => { if (n(h) > 0) out.push([r.e.name, addDays(week, i), Math.round(n(h) * 100) / 100]) })
  })
  return [head, ...out]
}

/** Resumen por empleado para el contador. */
export function payrollSummaryRows({ rows, week, lang = 'es' }) {
  const es = lang === 'es'
  const head = es
    ? ['Nombre de empleado', 'Semana', 'Horas', 'Horas extra', 'Bruto', 'CPP', 'CPP2', 'EI', 'Impuesto estimado', 'Otras deducciones', 'Neto', 'Costo total empleador']
    : ['Employee name', 'Week', 'Hours', 'Overtime hours', 'Gross', 'CPP', 'CPP2', 'EI', 'Estimated tax', 'Other deductions', 'Net', 'Total employer cost']
  const f = (x) => (Math.round(n(x) * 100) / 100).toFixed(2)
  return [head, ...rows.map((r) => [r.e.name, week, r.c.total, r.c.ot, f(r.c.gross), f(r.c.cpp), f(r.c.cpp2), f(r.c.ei), f(r.c.tax), f(r.c.ded), f(r.c.net), f(r.c.cost)])]
}

export { splitCents }
export const csv = toCSV
export { DAYS }

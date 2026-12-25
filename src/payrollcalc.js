// Cálculo de nómina semanal para Canadá (estimado).
// No es un sistema de nómina certificado: los parámetros son editables y deben verificarse cada año
// (CRA: canada.ca → "Payroll Deductions Online Calculator"). Quebec (QPP/QPIP) no está soportado.

export const DEFAULTS = {
  year: 2026,
  periods: 52,            // pagos al año (nómina semanal)
  otWeekly: 44,           // horas semanales antes de horas extra
  otMult: 1.5,
  vacPct: 4,              // % de vacaciones (4% = 2 semanas; 6% tras 5 años en la mayoría de provincias)
  vacMode: 'pay',         // 'pay' = se paga en cada cheque · 'accrue' = se acumula
  cppRate: 5.95, cppExempt: 3500, cppMax: 4230.45, ympe: 74600,
  cpp2Rate: 4, yampe: 85000,
  eiRate: 1.63, eiMax: 1123.07, eiEr: 1.4,
  wcbPct: 0,              // tarifa de WCB/WSIB de la empresa (% de la nómina bruta)
}

// Horas semanales antes de pagar extra por provincia (valor de partida; verifica con el ministerio de trabajo).
// BC y AB además pagan extra por día (>8 h): esta herramienta solo aplica el límite semanal.
export const OT_BY_PROV = { BC: 40, AB: 44, SK: 40, MB: 40, ON: 44, QC: 40, NB: 44, NS: 48, PE: 48, NL: 40, YT: 40, NT: 40, NU: 40 }

export const DAYS = [['L', 'M'], ['M', 'T'], ['X', 'W'], ['J', 'T'], ['V', 'F'], ['S', 'S'], ['D', 'S']]

const r2 = (x) => Math.round((+x + Number.EPSILON) * 100) / 100
export const n = (x) => (x != null && x !== '' && Number.isFinite(+x) ? +x : 0)
const nn = (x) => Math.max(0, n(x)) // no negativos

// ---- Fechas (semana que inicia el lunes) ----
export const iso = (d) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return z.toISOString().slice(0, 10)
}
export const mondayOf = (d = new Date()) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return iso(x)
}
export const addDays = (s, k) => {
  const [y, m, d] = s.split('-').map(Number)
  return iso(new Date(y, m - 1, d + k))
}

/**
 * Calcula un cheque. `prior` = acumulado antes de esta semana: { gross, cpp, ei }.
 * hours: 7 números. e: { rate, tax_pct }. entry: { extra, ded }.
 */
export function payCheque(e, hours, entry, S, prior = {}) {
  const P = { ...DEFAULTS, ...S }
  const rate = Math.min(nn(e.rate), 1000)
  const total = hours.reduce((a, h) => a + Math.min(24, nn(h)), 0)
  const reg = Math.min(total, n(P.otWeekly))
  const ot = Math.max(0, total - n(P.otWeekly))
  const regPay = r2(reg * rate)
  const otPay = r2(ot * rate * n(P.otMult))
  const extra = r2(nn(entry?.extra))
  const base = regPay + otPay + extra
  const vac = r2(base * n(P.vacPct) / 100)
  const vacPaid = P.vacMode === 'pay' ? vac : 0
  const gross = r2(base + vacPaid)
  const y0 = n(prior.gross)

  const cpp = gross <= 0 ? 0 : r2(Math.max(0, Math.min(n(P.cppRate) / 100 * (gross - n(P.cppExempt) / n(P.periods)), n(P.cppMax) - n(prior.cpp))))
  const c2 = (Y) => Math.max(0, Math.min(Y, n(P.yampe)) - n(P.ympe))
  const cpp2 = r2(n(P.cpp2Rate) / 100 * (c2(y0 + gross) - c2(y0)))
  const ei = gross <= 0 ? 0 : r2(Math.max(0, Math.min(n(P.eiRate) / 100 * gross, n(P.eiMax) - n(prior.ei))))
  const tax = r2(gross * Math.min(100, nn(e.tax_pct)) / 100)
  const ded = r2(nn(entry?.ded))
  const net = r2(gross - cpp - cpp2 - ei - tax - ded)
  const erCpp = r2(cpp + cpp2)
  const erEi = r2(ei * n(P.eiEr))
  const wcb = r2(gross * n(P.wcbPct) / 100)
  const cost = r2(gross + erCpp + erEi + wcb + (P.vacMode === 'accrue' ? vac : 0))
  return { total, reg, ot, regPay, otPay, extra, vac, vacPaid, gross, cpp, cpp2, ei, tax, ded, net, erCpp, erEi, wcb, cost }
}

/** Acumulado del año (antes de `week`) para un empleado, usando sus semanas guardadas + base inicial. */
export function priorYtd(e, entries, week, S) {
  const yr = week.slice(0, 4)
  const mine = entries.filter((x) => x.employee_id === e.id && x.week_start.slice(0, 4) === yr && x.week_start < week).sort((a, b) => (a.week_start < b.week_start ? -1 : 1))
  const acc = { gross: n(e.ytd_gross), cpp: n(e.ytd_cpp), ei: n(e.ytd_ei) }
  for (const x of mine) {
    const c = payCheque(e, x.hours || [], x, S, acc)
    acc.gross = r2(acc.gross + c.gross); acc.cpp = r2(acc.cpp + c.cpp); acc.ei = r2(acc.ei + c.ei)
  }
  return acc
}

export function weekRows(emps, entries, week, S) {
  return emps.filter((e) => e.active !== false).map((e) => {
    const en = entries.find((x) => x.employee_id === e.id && x.week_start === week) || {}
    const hours = Array.from({ length: 7 }, (_, i) => n((en.hours || [])[i]))
    const prior = priorYtd(e, entries, week, S)
    return { e, en, hours, prior, c: payCheque(e, hours, en, S, prior) }
  })
}

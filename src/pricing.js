// Planes comerciales. Los precios reales viven en Stripe: si cambias un precio allá, cámbialo también aquí (solo es texto).
export const PLANS = [
  {
    key: 'starter', price: 29, payroll: false,
    es: { name: 'Esencial', tag: 'Para cotizar tus obras', feat: ['Obra y materiales por etapa (madera, drywall, techo…)', 'Calculadoras: escaleras, concreto, techo, escala', 'Medir planos en pantalla', 'Propuestas para el cliente en PDF', 'Excel del presupuesto', 'Herramientas y equipo ilimitado'] },
    en: { name: 'Essential', tag: 'To quote your jobs', feat: ['Job and materials by stage (framing, drywall, roofing…)', 'Calculators: stairs, concrete, roof, scale', 'Measure plans on screen', 'Client proposals as PDF', 'Estimate to Excel', 'Unlimited tools and crew'] },
  },
  {
    key: 'pro', price: 59, payroll: true, popular: true,
    es: { name: 'Pro', tag: 'Cotiza y paga a tu cuadrilla', feat: ['Todo lo de Esencial', 'Nómina semanal: horas, extras, CPP y EI', 'Recibos de pago y remesas estimadas', 'Excel de nómina con fórmulas', 'Soporte por correo'] },
    en: { name: 'Pro', tag: 'Quote and pay your crew', feat: ['Everything in Essential', 'Weekly payroll: hours, overtime, CPP and EI', 'Pay stubs and estimated remittances', 'Payroll Excel with formulas', 'Email support'] },
  },
]
export const planInfo = (key) => PLANS.find((p) => p.key === key)

const DAY = 86400000
const GRACE = 3 * DAY

/** Estado comercial de una empresa a partir de su fila en `companies`. Si la base aún no tiene la v5, no se bloquea nada. */
export function billingState(co, now = Date.now()) {
  if (!co || co.sub_status === undefined) return { status: 'none', ok: true, payroll: true, daysLeft: null }
  const end = co.current_period_end ? new Date(co.current_period_end).getTime() : null
  const trialEnd = co.trial_ends_at ? new Date(co.trial_ends_at).getTime() : 0
  if (co.sub_status === 'trialing') {
    const ok = trialEnd > now
    return { status: ok ? 'trial' : 'lapsed', ok, payroll: ok, daysLeft: Math.max(0, Math.ceil((trialEnd - now) / DAY)), trialEnd }
  }
  if (co.sub_status === 'active' || co.sub_status === 'past_due') {
    const ok = end === null || end + GRACE > now
    return {
      status: !ok ? 'lapsed' : co.sub_status === 'past_due' ? 'past_due' : 'active', ok, plan: co.sub_plan,
      payroll: ok && co.sub_plan === 'pro', renews: end, cancelling: Boolean(co.cancel_at_period_end), daysLeft: end ? Math.ceil((end - now) / DAY) : null,
    }
  }
  return { status: 'lapsed', ok: false, payroll: false, daysLeft: 0 }
}

import { useState } from 'react'
import { useApp } from './ctx'
import { Icon } from './ui'
import { PLANS } from './pricing'

const fmtDate = (d, lang) => d ? new Date(d).toLocaleDateString(lang === 'es' ? 'es-CA' : 'en-CA', { day: 'numeric', month: 'long', year: 'numeric' }) : ''

/** Tarjetas de planes. `onChoose(planKey)` decide qué pasa al pulsar (Checkout o ir a registrarse). */
export function PlanCards({ lang, onChoose, current, busy, cta }) {
  const L = (a, b) => (lang === 'es' ? a : b)
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {PLANS.map((p) => {
        const c = p[lang]
        const mine = current === p.key
        return (
          <article key={p.key} className={'relative flex flex-col rounded-xl border bg-white p-6 shadow-soft ' + (p.popular ? 'border-2 border-ochre' : 'border-ink/10')}>
            {p.popular && <span className="absolute -top-3 left-5 rounded-full bg-ochre px-3 py-0.5 text-xs font-bold text-ink">{L('Más elegido', 'Most popular')}</span>}
            <h3 className="font-display text-2xl font-bold uppercase text-deep">{c.name}</h3>
            <p className="text-sm text-ink/60">{c.tag}</p>
            <p className="mt-4 flex items-baseline gap-1"><span className="font-display text-5xl font-bold text-deep">CA${p.price}</span><span className="text-sm text-ink/60">{L('/mes + impuestos', '/month + tax')}</span></p>
            <ul className="mt-5 flex-1 space-y-2 text-sm">
              {c.feat.map((f) => <li key={f} className="flex gap-2"><Icon n="check" size={17} className="mt-0.5 shrink-0 text-rust" />{f}</li>)}
            </ul>
            <button className={(p.popular ? 'btn' : 'btn-ochre') + ' mt-6 w-full'} disabled={busy || mine} onClick={() => onChoose(p.key)}>
              {mine ? L('Tu plan actual', 'Your current plan') : cta || L('Elegir ' + c.name, 'Choose ' + c.name)}
            </button>
          </article>
        )
      })}
    </div>
  )
}

/** Barra superior con el estado de la prueba / pago. Solo para administradores. */
export function BillingBanner() {
  const { bill, lang, admin, goBilling, openPortal } = useApp()
  const L = (a, b) => (lang === 'es' ? a : b)
  if (!admin || !bill) return null
  if (bill.status === 'trial') {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ochre bg-ochre/15 px-4 py-3 text-sm print:hidden">
        <p><b>{L('Prueba gratis', 'Free trial')}</b> · {bill.daysLeft === 1 ? L('te queda 1 día', '1 day left') : L(`te quedan ${bill.daysLeft} días`, `${bill.daysLeft} days left`)}. {L('Elige un plan cuando quieras; no se cobra hasta que termine la prueba.', 'Pick a plan any time; you are not charged until the trial ends.')}</p>
        <button className="btn" onClick={goBilling}>{L('Ver planes', 'See plans')}</button>
      </div>
    )
  }
  if (bill.status === 'past_due') {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 print:hidden">
        <p><b>{L('No pudimos cobrar tu suscripción.', 'We could not charge your subscription.')}</b> {L('Actualiza tu tarjeta para no perder el acceso.', 'Update your card to keep access.')}</p>
        <button className="btn" onClick={openPortal}>{L('Actualizar tarjeta', 'Update card')}</button>
      </div>
    )
  }
  if (bill.status === 'active' && bill.cancelling) {
    return (
      <div className="mb-5 rounded-xl border border-ink/15 bg-white px-4 py-3 text-sm print:hidden">
        {L('Tu suscripción termina el', 'Your subscription ends on')} <b>{fmtDate(bill.renews, lang)}</b>. <button className="font-semibold text-pine underline" onClick={openPortal}>{L('Reactivar', 'Resume')}</button>
      </div>
    )
  }
  return null
}

/** Tarjeta de suscripción dentro de Ajustes. */
export function BillingCard() {
  const { bill, lang, startCheckout, openPortal, billBusy } = useApp()
  const L = (a, b) => (lang === 'es' ? a : b)
  if (!bill || bill.status === 'none') return null
  const plan = PLANS.find((p) => p.key === bill.plan)
  return (
    <section id="billing" className="card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-deep">{L('Suscripción', 'Subscription')}</h2>
          <p className="text-sm text-ink/70">
            {bill.status === 'trial' && L(`Prueba gratis con todas las funciones · ${bill.daysLeft} día(s) restantes.`, `Free trial with every feature · ${bill.daysLeft} day(s) left.`)}
            {bill.status === 'active' && `${plan?.[lang].name || ''} · ${bill.cancelling ? L('termina el ', 'ends ') : L('se renueva el ', 'renews ')}${fmtDate(bill.renews, lang)}`}
            {bill.status === 'past_due' && L('Pago pendiente: actualiza tu tarjeta.', 'Payment overdue: update your card.')}
            {bill.status === 'lapsed' && L('Tu prueba o suscripción terminó. Tus datos siguen aquí en modo lectura.', 'Your trial or subscription ended. Your data is still here, read-only.')}
          </p>
        </div>
        {(bill.status === 'active' || bill.status === 'past_due') && <button className="btn-ghost" onClick={openPortal} disabled={billBusy}>{L('Facturas, tarjeta y cancelar', 'Invoices, card and cancel')}</button>}
      </div>
      {bill.status !== 'active' && <PlanCards lang={lang} onChoose={startCheckout} busy={billBusy} current={bill.plan} />}
      {bill.status === 'active' && plan?.key === 'starter' && (
        <p className="rounded-lg bg-ochre/15 px-3 py-2 text-sm">{L('¿Necesitas nómina? Cambia a Pro desde el portal de facturación.', 'Need payroll? Switch to Pro from the billing portal.')}</p>
      )}
      <p className="text-xs text-ink/70">{L('Pagos seguros con Stripe: Custom Pro no guarda los datos de tu tarjeta. ', 'Secure payments by Stripe: Custom Pro never stores your card details. ')}<a className="underline" href="#/terms">{L('Términos', 'Terms')}</a> · <a className="underline" href="#/privacy">{L('Privacidad', 'Privacy')}</a></p>
    </section>
  )
}

/** Pantalla que reemplaza la app cuando la prueba o la suscripción vencieron. */
export function Paywall() {
  const { lang, admin, startCheckout, billBusy, bill, exportBackup, setTab } = useApp()
  const L = (a, b) => (lang === 'es' ? a : b)
  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-deep p-6 text-white sm:p-8">
        <div className="hazard mb-4 h-2 w-24 rounded-full" />
        <h1 className="font-display text-3xl font-bold uppercase sm:text-4xl">{bill?.status === 'lapsed' && admin ? L('Tu prueba terminó', 'Your trial has ended') : L('Cuenta en pausa', 'Account paused')}</h1>
        <p className="mt-2 max-w-2xl text-white/75">
          {admin ? L('Elige un plan para seguir cotizando, leyendo planos y llevando la nómina. Tus obras y datos están guardados y puedes descargarlos cuando quieras.', 'Pick a plan to keep quoting, reading plans and running payroll. Your jobs and data are safe and you can download them any time.')
            : L('La suscripción de tu empresa necesita renovarse. Avisa al administrador.', 'Your company subscription needs renewing. Please tell your administrator.')}
        </p>
        <button className="btn-ghost mt-4 !border-white/30 !bg-transparent !text-white hover:!bg-white/10" onClick={exportBackup}><Icon n="download" size={17} />{L('Descargar mis datos', 'Download my data')}</button>
      </div>
      {admin && <PlanCards lang={lang} onChoose={startCheckout} busy={billBusy} />}
      {admin && <p className="text-center text-xs text-ink/70">{L('Cobro mensual, cancela cuando quieras. ', 'Billed monthly, cancel any time. ')}<button className="underline" onClick={() => setTab('cat')}>{L('Ir a Ajustes', 'Go to Settings')}</button></p>}
    </div>
  )
}

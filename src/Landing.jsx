import { CONFIG } from './config'
import { Icon } from './ui'

// Página de inicio pública (#/inicio): la promesa, capturas reales de la app y un botón directo para probar.
const SHOTS = [
  { img: 'obra', es: ['Materiales por etapa y presupuesto con margen', 'Del framing al acabado: cantidades en madera y otros oficios, mano de obra, margen e impuestos de tu provincia, con el total siempre cuadrado al centavo.'], en: ['Materials by stage and a budget with margin', 'From framing to finish: lumber and trade quantities, labour, margin and your province\u2019s taxes, with the total always balanced to the cent.'] },
  { img: 'calculadoras', es: ['Calculadoras de obra: escaleras y más', 'Escaleras con verificación contra el NBC 2020 y corte lateral, pies y pulgadas, concreto, techo, madera, escala de planos y conversiones.'], en: ['Job-site calculators: stairs and more', 'Stairs checked against NBC 2020 with a side section, feet and inches, concrete, roof, lumber, plan scale and conversions.'] },
  { img: 'nomina', es: ['Horas y costo laboral de tu cuadrilla', 'Horas por día, extras, CPP, EI y recibos. Exporta a Excel o a CSV para QuickBooks. Es una estimación de referencia, no nómina certificada.'], en: ['Your crew\u2019s hours and labour cost', 'Daily hours, overtime, CPP, EI and pay stubs. Export to Excel or a QuickBooks CSV. A reference estimate, not certified payroll.'] },
]

function Frame({ img, alt, eager }) {
  return (
    <div className="overflow-hidden rounded-xl border border-ink/15 bg-white shadow-soft">
      <div className="flex gap-1.5 border-b border-ink/10 bg-ink/5 px-3 py-2" aria-hidden="true">
        <i className="h-2.5 w-2.5 rounded-full bg-ink/20" /><i className="h-2.5 w-2.5 rounded-full bg-ink/20" /><i className="h-2.5 w-2.5 rounded-full bg-ink/20" />
      </div>
      <img src={`/shots/${img}.webp`} alt={alt} width="1200" height="750" loading={eager ? 'eager' : 'lazy'} className="block h-auto w-full" />
    </div>
  )
}

export default function Landing({ lang, go }) {
  const L = (a, b) => (lang === 'es' ? a : b)
  return (
    <div className="space-y-16">
      <section className="grid items-center gap-8 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <p className="mb-3 inline-block rounded-full bg-ochre px-3 py-1 text-xs font-bold uppercase tracking-wide text-ink">{L('Para contratistas en Canadá', 'For contractors in Canada')}</p>
          <h1 className="font-display text-5xl font-bold uppercase leading-[1.02] text-deep sm:text-6xl">{L('Del plano al presupuesto en minutos', 'From plan to estimate in minutes')}</h1>
          <p className="mt-4 max-w-md text-lg text-ink/75">{L('Mide tu plano, calcula materiales por etapa, arma la propuesta para el cliente y controla el costo de tu cuadrilla. Todo en una sola pantalla.', 'Measure your plan, calculate materials by stage, build the client proposal and track your crew\u2019s labour cost. All on one screen.')}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button className="btn !px-6 !py-3 text-base" onClick={() => go('')}>{L(`Probar ${CONFIG.trialDays} días gratis`, `Try free for ${CONFIG.trialDays} days`)}</button>
            <button className="btn-ghost !px-5 !py-3 text-base" onClick={() => go('#/pricing')}>{L('Ver precios', 'See pricing')}</button>
          </div>
          <p className="mt-3 text-sm text-ink/60">{L('Sin tarjeta. Funciona en computadora y celular.', 'No card needed. Works on desktop and phone.')}</p>
        </div>
        <Frame img="obra" eager alt={L('Pantalla de materiales y presupuesto de Custom Pro', 'Custom Pro materials and budget screen')} />
      </section>

      <section aria-label={L('Cómo funciona', 'How it works')} className="grid gap-4 sm:grid-cols-3">
        {[
          [L('Mide el plano', 'Measure the plan'), L('Sube tu plano en PDF o JPG y mide en pantalla, o escribe las medidas.', 'Upload your PDF or JPG plan and measure on screen, or type the dimensions.')],
          [L('Revisa y corrige', 'Review and correct'), L('Ajusta cantidades y precios de cada etapa antes de cotizar.', 'Adjust quantities and prices for each stage before quoting.')],
          [L('Cotiza y envía', 'Quote and send'), L('Materiales, margen, impuestos y propuesta lista para imprimir o guardar en PDF.', 'Materials, margin, taxes and a proposal ready to print or save as PDF.')],
        ].map(([h, b], i) => (
          <div key={h} className="rounded-xl border border-ink/10 bg-white p-5 shadow-soft">
            <span className="font-display text-4xl font-bold text-rust">{i + 1}</span>
            <h3 className="mt-1 font-semibold text-deep">{h}</h3>
            <p className="mt-1 text-sm text-ink/70">{b}</p>
          </div>
        ))}
      </section>

      {SHOTS.slice(1).map((s, i) => (
        <section key={s.img} className={'grid items-center gap-8 ' + (i % 2 ? 'lg:grid-cols-[1.5fr_1fr]' : 'lg:grid-cols-[1fr_1.5fr]')}>
          <div className={i % 2 ? '' : 'lg:order-2'}><Frame img={s.img} alt={L(s.es[0], s.en[0])} /></div>
          <div className={i % 2 ? '' : 'lg:order-1'}>
            <h2 className="font-display text-3xl font-bold uppercase text-deep">{L(s.es[0], s.en[0])}</h2>
            <p className="mt-3 text-ink/75">{L(s.es[1], s.en[1])}</p>
          </div>
        </section>
      ))}
      <p className="text-center text-xs text-ink/70">{L('Capturas con datos de ejemplo.', 'Screenshots use sample data.')}</p>

      {CONFIG.founderLink && (
        <section className="rounded-xl border-2 border-ochre bg-white p-6 text-center shadow-soft sm:p-8">
          <h2 className="font-display text-3xl font-bold uppercase text-deep">{CONFIG.founderText}</h2>
          <p className="mx-auto mt-2 max-w-xl text-ink/75">{L('Para los primeros contratistas: acceso directo, una sesión corta para cargar tu catálogo de precios y márgenes, y trato directo con quien construye la app.', 'For the first contractors: direct access, a short session to load your price catalog and margins, and direct contact with the person building the app.')}</p>
          <a className="btn mt-5 inline-flex !px-6 !py-3 text-base" href={CONFIG.founderLink} target="_blank" rel="noopener noreferrer"><Icon n="check" size={18} />{L('Reservar mi acceso', 'Reserve my access')}</a>
          <p className="mt-2 text-xs text-ink/70">{L('Pago seguro con Stripe.', 'Secure payment with Stripe.')}</p>
        </section>
      )}

      <section className="rounded-xl bg-deep p-8 text-center text-white">
        <h2 className="font-display text-3xl font-bold uppercase">{L('Cotiza tu próxima obra hoy', 'Quote your next job today')}</h2>
        <button className="btn mt-4 !px-6 !py-3 text-base" onClick={() => go('')}>{L(`Probar ${CONFIG.trialDays} días gratis`, `Try free for ${CONFIG.trialDays} days`)}</button>
        <p className="mx-auto mt-4 max-w-2xl text-xs text-white/60">{L('Las cantidades de materiales y la nómina son estimaciones de apoyo: revísalas antes de cotizar o pagar. La nómina no es un sistema certificado ni reemplaza a tu contador.', 'Material quantities and payroll are support estimates: review them before quoting or paying. Payroll is not a certified system and does not replace your accountant.')}</p>
      </section>
    </div>
  )
}

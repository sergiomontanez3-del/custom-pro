import { useEffect, useState } from 'react'
import { Wordmark } from './ui'
import { PlanCards } from './Billing'
import { CONFIG } from './config'
import { store } from './lib'
import Landing from './Landing'

const PAGES = { '#/pricing': 'pricing', '#/terms': 'terms', '#/privacy': 'privacy', '#/inicio': 'landing', '#/home': 'landing' }
export const useHash = () => {
  const [h, setH] = useState(() => location.hash)
  useEffect(() => { const f = () => { setH(location.hash); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return PAGES[h] || null
}

const T = {
  terms: {
    es: ['Términos del servicio', [
      ['1. El servicio', `${CONFIG.name} es una aplicación web para contratistas: estimación de materiales y presupuestos, calculadoras de construcción, control de herramientas, propuestas para clientes y nómina. Es operada por ${CONFIG.legalName} ("nosotros"). Al crear una cuenta aceptas estos términos.`],
      ['2. Cuenta y empresa', 'La persona que registra la empresa es su administrador y responde por los usuarios que invite y por el uso que hagan de la cuenta. Debes tener al menos 18 años y dar datos verdaderos. Cuida tu contraseña y tu código de invitación.'],
      ['3. Prueba gratuita', `Cada empresa nueva recibe una prueba de ${CONFIG.trialDays} días con todas las funciones, sin tarjeta. Al terminar, la cuenta pasa a modo solo lectura hasta que elijas un plan. Conservamos tus datos en modo lectura durante al menos 90 días después del vencimiento y puedes descargarlos en cualquier momento.`],
      ['4. Planes, pagos e impuestos', 'Los planes se cobran por mes, por adelantado, mediante Stripe, y se renuevan automáticamente hasta que canceles. Los precios están en dólares canadienses y no incluyen impuestos; se añaden el GST/HST y PST que apliquen según tu ubicación. Puedes cancelar en cualquier momento desde el portal de facturación: conservas el acceso hasta el final del periodo ya pagado. No hacemos reembolsos de periodos parciales, salvo que la ley aplicable lo exija. Si un pago falla, tienes unos días de gracia antes de que la cuenta pase a solo lectura.'],
      ['5. Uso aceptable', 'No uses el servicio para actividades ilegales, para intentar acceder a datos de otras empresas, para sobrecargar el sistema, ni para subir contenido que no tengas derecho a usar. No guardes números de seguro social (SIN) ni datos bancarios en la aplicación.'],
      ['6. Estimaciones y nómina', 'Las cantidades, precios, escaleras, techos y cálculos de nómina son estimaciones de apoyo. Las calculadoras no sustituyen el criterio de un profesional, el diseño de un ingeniero ni el código de construcción de tu jurisdicción. La nómina no es un sistema certificado: las deducciones (CPP, EI, impuestos) son estimadas y tú eres responsable de calcular, pagar y remitir correctamente ante la CRA y tu provincia. Tú decides y respondes por tus presupuestos, contratos y pagos.'],
      ['7. Tus datos', 'Los datos que ingresas son tuyos. Nos das permiso limitado para almacenarlos y procesarlos con el único fin de prestarte el servicio.'],
      ['8. Disponibilidad y versión de prueba', 'Estamos mejorando el servicio continuamente y puede haber errores o interrupciones. El servicio se ofrece "tal como está", sin garantía de funcionamiento ininterrumpido. Puedes enviarnos comentarios desde la aplicación.'],
      ['9. Limitación de responsabilidad', 'En la máxima medida que permita la ley, no respondemos por pérdidas indirectas (por ejemplo, obras mal cotizadas o ganancias perdidas) y nuestra responsabilidad total se limita a lo que hayas pagado por el servicio en los 12 meses anteriores al reclamo.'],
      ['10. Cambios y terminación', 'Podemos actualizar estos términos; si el cambio es importante te avisaremos con anticipación. Puedes dejar de usar el servicio cuando quieras. Podemos suspender cuentas que incumplan estos términos.'],
      ['11. Ley aplicable', `Estos términos se rigen por las leyes de ${CONFIG.province} y las leyes federales de Canadá aplicables.`],
      ['12. Contacto', `Escríbenos a ${CONFIG.email}.`],
    ]],
    en: ['Terms of Service', [
      ['1. The service', `${CONFIG.name} is a web app for contractors: material and cost estimating, construction calculators, tool tracking, client proposals and payroll. It is operated by ${CONFIG.legalName} ("we"). By creating an account you accept these terms.`],
      ['2. Account and company', 'The person who registers the company is its administrator and is responsible for the users they invite and how the account is used. You must be 18 or older and provide truthful information. Keep your password and invite code safe.'],
      ['3. Free trial', `Each new company gets a ${CONFIG.trialDays}-day trial with every feature, no card required. When it ends the account becomes read-only until you choose a plan. We keep your data read-only for at least 90 days after expiry and you can download it at any time.`],
      ['4. Plans, payment and taxes', 'Plans are billed monthly in advance through Stripe and renew automatically until you cancel. Prices are in Canadian dollars and exclude tax; applicable GST/HST and PST are added based on your location. You can cancel any time from the billing portal and keep access until the end of the period you paid. We do not refund partial periods unless applicable law requires it. If a payment fails, you get a few days of grace before the account becomes read-only.'],
      ['5. Acceptable use', 'Do not use the service for unlawful activity, to try to access other companies\' data, to overload the system, or to upload content you have no right to use. Do not store Social Insurance Numbers (SIN) or banking details in the app.'],
      ['6. Estimates and payroll', 'Quantities, prices, stairs, roofs and payroll calculations are aids and estimates. The calculators do not replace professional judgement, an engineer\'s design or the building code of your jurisdiction. Payroll is not a certified system: deductions (CPP, EI, income tax) are estimates and you are responsible for correctly calculating, paying and remitting to the CRA and your province. You decide on, and are responsible for, your quotes, contracts and payments.'],
      ['7. Your data', 'The data you enter is yours. You give us limited permission to store and process it solely to provide the service.'],
      ['8. Availability and beta', 'We are improving the service continuously and there may be bugs or downtime. The service is provided "as is", with no guarantee of uninterrupted operation. You can send us feedback from inside the app.'],
      ['9. Limitation of liability', 'To the fullest extent permitted by law, we are not liable for indirect losses (for example, mis-quoted jobs or lost profits) and our total liability is limited to the amount you paid for the service in the 12 months before the claim.'],
      ['10. Changes and termination', 'We may update these terms; for material changes we will give advance notice. You can stop using the service at any time. We may suspend accounts that breach these terms.'],
      ['11. Governing law', `These terms are governed by the laws of ${CONFIG.province} and the federal laws of Canada that apply.`],
      ['12. Contact', `Write to us at ${CONFIG.email}.`],
    ]],
  },
  privacy: {
    es: ['Política de privacidad', [
      ['Quiénes somos', `${CONFIG.legalName} opera ${CONFIG.name}. Respetamos la ley canadiense de privacidad (PIPEDA) y las leyes provinciales aplicables. Contacto de privacidad: ${CONFIG.email}.`],
      ['Qué datos recopilamos', 'Cuenta: nombre, correo electrónico y nombre de la empresa. Contenido que tú ingresas: obras, presupuestos, clientes, herramientas, empleados (nombre, puesto, tarifa) y horas de nómina. Uso: comentarios que nos envías y registros técnicos básicos para operar y proteger el servicio. Pagos: los procesa Stripe; nosotros no vemos ni guardamos el número de tu tarjeta.'],
      ['Para qué los usamos', 'Prestar el servicio, cobrar la suscripción, darte soporte, proteger la cuenta y mejorar la aplicación. No vendemos tus datos ni los usamos para publicidad de terceros.'],
      ['Con quién los compartimos', 'Con proveedores que nos ayudan a operar: Supabase (base de datos y autenticación), Stripe (pagos), y el servicio de alojamiento web. Cada uno trata los datos solo para prestarnos su servicio. Algunos pueden procesar datos fuera de Canadá, donde rigen las leyes de ese lugar.'],
      ['Datos de empleados', 'Si usas la nómina, tú eres responsable de contar con el consentimiento y la base legal para registrar datos de tus empleados. No guardes números de seguro social (SIN) ni datos bancarios: la aplicación no los necesita.'],
      ['Cuánto tiempo los conservamos', 'Mientras tu cuenta esté activa y hasta 90 días después de que venza, para que puedas recuperarlos. Después puedes pedir que los borremos; si no, los eliminamos. Algunos registros de facturación se conservan el tiempo que la ley exija.'],
      ['Tus derechos', `Puedes pedir acceso, corrección o eliminación de tus datos, y retirar tu consentimiento, escribiendo a ${CONFIG.email}. Las empresas pueden descargar sus datos desde la aplicación.`],
      ['Seguridad', 'Usamos conexiones cifradas, control de acceso por empresa y por rol (los precios y la nómina solo los ve el administrador) y proveedores con prácticas de seguridad reconocidas. Ningún sistema es 100 % infalible; si ocurre un incidente que te afecte, te lo informaremos como exige la ley.'],
      ['Cookies y almacenamiento local', 'Usamos únicamente almacenamiento local del navegador para mantener tu sesión, tu idioma y tu borrador de obra. No usamos cookies de publicidad.'],
      ['Menores', 'El servicio es para personas de 18 años o más.'],
      ['Cambios', 'Si cambiamos esta política publicaremos la nueva versión aquí con su fecha. Última actualización: ' + CONFIG.updated + '.'],
    ]],
    en: ['Privacy Policy', [
      ['Who we are', `${CONFIG.legalName} operates ${CONFIG.name}. We follow Canada's privacy law (PIPEDA) and applicable provincial laws. Privacy contact: ${CONFIG.email}.`],
      ['What we collect', 'Account: name, email and company name. Content you enter: jobs, estimates, clients, tools, employees (name, role, rate) and payroll hours. Usage: feedback you send us and basic technical logs to operate and protect the service. Payments: processed by Stripe; we never see or store your card number.'],
      ['How we use it', 'To provide the service, bill the subscription, give you support, protect the account and improve the app. We do not sell your data or use it for third-party advertising.'],
      ['Who we share it with', 'With providers that help us operate: Supabase (database and authentication), Stripe (payments), and the web hosting service. Each processes data only to provide its service to us. Some may process data outside Canada, where that place\'s laws apply.'],
      ['Employee data', 'If you use payroll, you are responsible for having the consent and legal basis to record your employees\' data. Do not store Social Insurance Numbers (SIN) or banking details: the app does not need them.'],
      ['How long we keep it', 'While your account is active and up to 90 days after it expires so you can recover it. After that you can ask us to delete it; otherwise we delete it. Some billing records are kept as long as the law requires.'],
      ['Your rights', `You can request access, correction or deletion of your data, and withdraw consent, by writing to ${CONFIG.email}. Companies can download their data from the app.`],
      ['Security', 'We use encrypted connections, per-company and per-role access control (prices and payroll are visible only to the administrator) and providers with recognised security practices. No system is 100% infallible; if an incident affects you, we will tell you as the law requires.'],
      ['Cookies and local storage', 'We use only the browser\'s local storage to keep your session, language and job draft. We use no advertising cookies.'],
      ['Minors', 'The service is for people 18 or older.'],
      ['Changes', 'If we change this policy we will publish the new version here with its date. Last updated: ' + CONFIG.updated + '.'],
    ]],
  },
}

export default function Public({ page }) {
  const [lang, setLang] = useState(() => store.get('obra.lang', 'es'))
  const L = (a, b) => (lang === 'es' ? a : b)
  const go = (h) => { location.hash = h }
  useEffect(() => { store.set('obra.lang', lang); document.documentElement.lang = lang }, [lang])
  const doc = page === 'pricing' || page === 'landing' ? null : T[page][lang]
  return (
    <div className="min-h-screen bg-paper">
      <header className="bg-deep text-white">
        <div className="hazard h-2" />
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-3">
          <button onClick={() => go('')} aria-label="Custom Pro"><Wordmark size={40} /></button>
          <nav className="ml-auto flex flex-wrap items-center gap-1 text-sm font-semibold">
            <button className="rounded-lg px-3 py-1.5 hover:bg-white/10" onClick={() => go('#/pricing')}>{L('Precios', 'Pricing')}</button>
            <button className="rounded-lg px-3 py-1.5 hover:bg-white/10" onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>{lang === 'es' ? 'EN' : 'ES'}</button>
            <button className="btn !py-1.5" onClick={() => go('')}>{L('Entrar', 'Sign in')}</button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        {page === 'landing' ? <Landing lang={lang} go={go} /> : page === 'pricing' ? (
          <>
            <div className="mb-8 text-center">
              <h1 className="font-display text-4xl font-bold text-deep sm:text-5xl">{L('Planes simples, sin sorpresas', 'Simple plans, no surprises')}</h1>
              <p className="mx-auto mt-2 max-w-xl text-ink/70">{L(`Prueba ${CONFIG.trialDays} días gratis con todas las funciones. Sin tarjeta. Cancela cuando quieras.`, `Try every feature free for ${CONFIG.trialDays} days. No card. Cancel any time.`)}</p>
            </div>
            <PlanCards lang={lang} onChoose={() => go('')} cta={L('Empezar prueba gratis', 'Start free trial')} />
            <p className="mt-6 text-center text-xs text-ink/70">{L('Precios en dólares canadienses; se añaden los impuestos aplicables (GST/HST/PST). Pagos con Stripe.', 'Prices in Canadian dollars; applicable taxes (GST/HST/PST) are added. Payments by Stripe.')}</p>
          </>
        ) : (
          <article className="mx-auto max-w-3xl rounded-xl border border-ink/10 bg-white p-6 shadow-soft sm:p-10">
            <h1 className="font-display text-3xl font-bold uppercase text-deep">{doc[0]}</h1>
            <p className="mb-6 text-xs text-ink/70">{L('Última actualización', 'Last updated')}: {CONFIG.updated}</p>
            {doc[1].map(([h, b]) => <section key={h} className="mb-5"><h2 className="mb-1 font-semibold text-deep">{h}</h2><p className="text-sm leading-relaxed text-ink/80">{b}</p></section>)}
          </article>
        )}
      </main>

      <footer className="border-t border-ink/10 py-6 text-center text-xs text-ink/70">
        © {new Date().getFullYear()} {CONFIG.legalName} · <button className="underline" onClick={() => go('#/terms')}>{L('Términos', 'Terms')}</button> · <button className="underline" onClick={() => go('#/privacy')}>{L('Privacidad', 'Privacy')}</button> · {CONFIG.email}
      </footer>
    </div>
  )
}

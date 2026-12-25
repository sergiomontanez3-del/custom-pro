import { useState } from 'react'
import { supabase } from './supabase'
import { Icon, Logo, Wordmark } from './ui'

// Ilustración de la portada: muro en framing con cota y hoja de OSB.
function HeroArt() {
  const studs = Array.from({ length: 11 }, (_, i) => 52 + i * 27)
  return (
    <svg viewBox="0 0 400 250" className="w-full max-w-md" role="img" aria-label="Framing">
      <defs>
        <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#ffc20e" strokeWidth="1.4" opacity=".6" />
        </pattern>
      </defs>
      <g stroke="#f3efe6" strokeWidth="1.2" fill="none" opacity=".9">
        <path d="M40 38h330M40 32v12M370 32v12" />
        <path d="M40 38l8-4v8zM370 38l-8-4v8z" fill="#f3efe6" />
      </g>
      <text x="205" y="28" textAnchor="middle" fill="#f3efe6" fontSize="13" fontFamily="Inter, sans-serif" letterSpacing="1">12′ – 0″</text>
      <rect x="40" y="58" width="330" height="10" fill="#e8dcc2" /><rect x="40" y="70" width="330" height="10" fill="#e8dcc2" />
      {studs.map((x) => <rect key={x} x={x} y="80" width="9" height="130" fill="#e8dcc2" />)}
      <rect x="40" y="210" width="330" height="10" fill="#e8dcc2" />
      <rect x="236" y="80" width="134" height="130" fill="url(#hatch)" stroke="#ffc20e" strokeWidth="1.5" />
      <rect x="263" y="136" width="80" height="20" rx="4" fill="#14171a" /><text x="303" y="150" textAnchor="middle" fill="#f3efe6" fontSize="12" fontFamily="Inter, sans-serif">OSB 7/16″</text>
      <g transform="translate(40 232)">
        <rect width="86" height="12" rx="6" fill="#f3efe6" /><circle cx="43" cy="6" r="4" fill="#ffc20e" />
      </g>
    </svg>
  )
}

const Perk = ({ icon, title, text }) => (
  <li className="flex gap-3">
    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10 text-ochre"><Icon n={icon} size={18} /></span>
    <span><b className="block text-sm font-semibold text-white">{title}</b><span className="text-sm text-white/70">{text}</span></span>
  </li>
)

export default function Auth({ t, lang, setLang }) {
  const [mode, setMode] = useState('login') // login | signup | forgot
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [name, setName] = useState('')
  const [company, setCompany] = useState('')
  const [invite, setInvite] = useState('')
  const [hasCode, setHasCode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [agree, setAgree] = useState(false)
  const [msg, setMsg] = useState(null) // {kind:'ok'|'err', text}

  const submit = async (ev) => {
    ev.preventDefault()
    setMsg(null)
    setBusy(true)
    try {
      if (mode === 'forgot') {
        const r = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
        setMsg(r.error ? { kind: 'err', text: r.error.message } : { kind: 'ok', text: t('resetSent') })
      } else if (mode === 'login') {
        const r = await supabase.auth.signInWithPassword({ email, password: pass })
        if (r.error) setMsg({ kind: 'err', text: r.error.message })
      } else {
        const r = await supabase.auth.signUp({
          email, password: pass,
          options: { data: { full_name: name.trim(), company_name: hasCode ? '' : company.trim(), invite_code: hasCode ? invite.trim() : '' } },
        })
        // El trigger de la base rechaza códigos inválidos; Supabase lo devuelve como error genérico.
        if (r.error) setMsg({ kind: 'err', text: hasCode && /database error/i.test(r.error.message) ? t('badInvite') : r.error.message })
        else if (!r.data.session) setMsg({ kind: 'ok', text: t('confirmMail') })
      }
    } catch (e) {
      setMsg({ kind: 'err', text: e.message || String(e) })
    }
    setBusy(false)
  }

  const title = { login: t('welcomeBack'), signup: t('createAccount'), forgot: t('forgotTitle') }[mode]

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* ---------- Portada ---------- */}
      <aside className="blueprint relative flex flex-col justify-between gap-8 px-6 py-8 text-white sm:px-10 lg:px-14 lg:py-12">
        <div><div className="hazard mb-6 h-2 w-28 rounded-full" /><Wordmark size={56} tagline={t('tagline')} /></div>
        <div className="space-y-6">
          <h1 className="font-display text-4xl font-semibold leading-[1.05] sm:text-5xl">{t('heroTitle')}</h1>
          <p className="max-w-lg text-base text-white/75 sm:text-lg">{t('heroText')}</p>
          <div className="hidden lg:block"><HeroArt /></div>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          <Perk icon="ruler" title={t('perk1t')} text={t('perk1')} />
          <Perk icon="layers" title={t('perk2t')} text={t('perk2')} />
          <Perk icon="file" title={t('perk3t')} text={t('perk3')} />
          <Perk icon="offline" title={t('perk4t')} text={t('perk4')} />
        </ul>
      </aside>

      {/* ---------- Formulario ---------- */}
      <main className="flex items-center justify-center bg-paper px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-deep">{title}</h2>
            <button type="button" className="flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-pine hover:bg-pine/10" onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>
              <Icon n="globe" size={16} />{lang === 'es' ? 'English' : 'Español'}
            </button>
          </div>
          <form onSubmit={submit} className="space-y-3.5">
            {mode === 'signup' && (
              <label className="block"><span className="lbl">{t('fullName')}</span>
                <input className="inp" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </label>
            )}
            <label className="block"><span className="lbl">{t('email')}</span>
              <input className="inp" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {mode !== 'forgot' && (
              <label className="block"><span className="lbl">{t('pass')}</span>
                <span className="relative block">
                  <input className="inp pr-10" type={show ? 'text' : 'password'} required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={pass} onChange={(e) => setPass(e.target.value)} />
                  <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink/65 hover:text-ink" onClick={() => setShow(!show)} aria-label={t('showPass')}>
                    <Icon n={show ? 'eyeoff' : 'eye'} size={18} />
                  </button>
                </span>
                {mode === 'signup' && <span className="mt-1 block text-xs text-ink/70">{t('passHint')}</span>}
              </label>
            )}
            {mode === 'signup' && (
              <>
                {hasCode ? (
                  <label className="block"><span className="lbl">{t('invite')}</span>
                    <input className="inp font-mono uppercase tracking-widest" required value={invite} onChange={(e) => setInvite(e.target.value)} />
                    <span className="mt-1 block text-xs text-ink/70">{t('inviteHint')}</span>
                  </label>
                ) : (
                  <label className="block"><span className="lbl">{t('company')}</span>
                    <input className="inp" required value={company} onChange={(e) => setCompany(e.target.value)} />
                    <span className="mt-1 block text-xs text-ink/70">{t('companyHint')}</span>
                  </label>
                )}
                <button type="button" className="text-sm font-medium text-pine underline underline-offset-2" onClick={() => setHasCode(!hasCode)}>
                  {hasCode ? t('noCode') : t('haveCode')}
                </button>
              </>
            )}
            {mode === 'signup' && (
              <label className="flex items-start gap-2 text-sm text-ink/75">
                <input type="checkbox" required className="mt-1 accent-[#2a3036]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span>{lang === 'es' ? 'Acepto los ' : 'I accept the '}<a className="font-semibold underline" href="#/terms" target="_blank" rel="noreferrer">{lang === 'es' ? 'Términos' : 'Terms'}</a>{lang === 'es' ? ' y la ' : ' and the '}<a className="font-semibold underline" href="#/privacy" target="_blank" rel="noreferrer">{lang === 'es' ? 'Política de privacidad' : 'Privacy Policy'}</a>.</span>
              </label>
            )}
            <button className="btn w-full py-2.5" disabled={busy}>
              {busy ? '…' : { login: t('login'), signup: t('signup'), forgot: t('sendReset') }[mode]}
            </button>
            {msg && (
              <p role="alert" className={'rounded-lg px-3 py-2 text-sm ' + (msg.kind === 'ok' ? 'bg-pine/10 text-deep' : 'bg-red-50 text-red-800')}>{msg.text}</p>
            )}
          </form>
          <div className="mt-5 flex flex-col gap-2 text-sm">
            {mode === 'login' && <button type="button" className="text-left text-ink/70 underline underline-offset-2" onClick={() => { setMode('forgot'); setMsg(null) }}>{t('forgot')}</button>}
            <button type="button" className="text-left font-medium text-pine underline underline-offset-2" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMsg(null) }}>
              {mode === 'login' ? t('noAccount') : t('haveAccount')}
            </button>
          </div>
          {mode !== 'forgot' && <p className="mt-6 rounded-lg bg-ochre/15 px-3 py-2 text-sm text-ink/80">{lang === 'es' ? '14 días gratis con todas las funciones. Sin tarjeta. ' : '14 days free with every feature. No card. '}<a className="font-semibold underline" href="#/pricing">{lang === 'es' ? 'Ver precios' : 'See pricing'}</a></p>}
          <p className="mt-6 flex items-center gap-2 text-xs text-ink/65"><Icon n="shield" size={14} />{t('secure')}</p>
          <p className="mt-2 text-xs text-ink/60"><a className="underline" href="#/terms">{lang === 'es' ? 'Términos' : 'Terms'}</a> · <a className="underline" href="#/privacy">{lang === 'es' ? 'Privacidad' : 'Privacy'}</a> · <a className="underline" href="#/pricing">{lang === 'es' ? 'Precios' : 'Pricing'}</a></p>
        </div>
      </main>
    </div>
  )
}

// Pantalla para fijar una nueva contraseña tras el correo de recuperación.
export function Recovery({ t, onDone }) {
  const [pass, setPass] = useState('')
  const [msg, setMsg] = useState('')
  const go = async (e) => {
    e.preventDefault()
    const r = await supabase.auth.updateUser({ password: pass })
    if (r.error) setMsg(r.error.message)
    else onDone()
  }
  return (
    <div className="grid min-h-screen place-items-center bg-paper p-5">
      <form onSubmit={go} className="card w-full max-w-sm space-y-4">
        <Logo />
        <h1 className="font-display text-2xl font-semibold text-deep">{t('newPass')}</h1>
        <input className="inp" type="password" required minLength={8} autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
        <button className="btn w-full">{t('save')}</button>
        {msg && <p className="text-sm text-red-700">{msg}</p>}
      </form>
    </div>
  )
}

// Pantalla cuando faltan las variables de entorno de Supabase.
export function Setup() {
  return (
    <div className="grid min-h-screen place-items-center bg-paper p-5">
      <div className="card w-full max-w-lg space-y-3">
        <Logo />
        <h1 className="font-display text-2xl font-semibold text-deep">Falta configurar Supabase / Supabase is not configured</h1>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Copia <code>.env.example</code> como <code>.env</code> / Copy <code>.env.example</code> to <code>.env</code>.</li>
          <li>Completa <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code>.</li>
          <li>Reinicia <code>npm run dev</code> / Restart <code>npm run dev</code>.</li>
        </ol>
      </div>
    </div>
  )
}

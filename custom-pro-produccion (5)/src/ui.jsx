import { useEffect, useRef } from 'react'
import { useApp } from './ctx'

const P = {
  calc: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" /></>,
  ruler: <><path d="M3 17 17 3l4 4L7 21z" /><path d="m7 13 2 2M10 10l2 2M13 7l2 2" /></>,
  box: <><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5M12 13v8" /></>,
  wrench: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />,
  file: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  sliders: <><path d="M4 6h10M20 6h0M4 12h4M14 12h6M4 18h12" /><circle cx="17" cy="6" r="2" /><circle cx="11" cy="12" r="2" /><circle cx="19" cy="18" r="2" /></>,
  stairs: <path d="M3 20h4v-4h4v-4h4V8h6M3 20h18" />,
  users2: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
  table: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M3 15h18M9 4v16" /></>,
  out: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5" />,
  download: <path d="M12 3v12m0 0-4-4m4 4 4-4M4 21h16" />,
  upload: <path d="M12 15V3m0 0L8 7m4-4 4 4M4 21h16" />,
  print: <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z" />,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>,
  check: <path d="m5 12 5 5 9-10" />,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></>,
  offline: <path d="M2 8a15 15 0 0 1 4-2.5M22 8a15 15 0 0 0-10-4M5 12a10 10 0 0 1 3-2M19 12a10 10 0 0 0-3-2M9 16a5 5 0 0 1 6 0M12 20h.01M3 3l18 18" />,
  refresh: <path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />,
  cloud: <path d="M7 18a5 5 0 1 1 1-9.9 6 6 0 0 1 11 2.4A4 4 0 0 1 18 18z" />,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeoff: <path d="M3 3l18 18M10.6 6.1A9.7 9.7 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.9A17 17 0 0 0 2 12s4 7 10 7c1.5 0 2.9-.4 4.1-1M9.9 9.9a3 3 0 0 0 4.2 4.2" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  shield: <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />,
  layers: <path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" />,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  sparkle: <><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" /></>,
}

export const Icon = ({ n, size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    {P[n]}
  </svg>
)

// Ícono cuadrado: escuadra de carpintero (medir) + casa (obra) sobre carbón
const TICKS_V = [22, 28, 34, 40, 46, 52, 58]
const TICKS_H = [40, 46, 52, 58, 64, 70, 76]
export const Logo = ({ size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
    <rect width="96" height="96" rx="20" fill="#14171a" />
    <path d="M16 12H34V62H84V80H16Z" fill="#ffc20e" stroke="#14171a" strokeWidth="2" strokeLinejoin="round" />
    {TICKS_V.map((y) => <path key={'v' + y} d={`M32 ${y}h-6`} stroke="#14171a" strokeWidth="1.8" />)}
    {TICKS_H.map((x) => <path key={'h' + x} d={`M${x} 64v6`} stroke="#14171a" strokeWidth="1.8" />)}
    <path d="M42 56V40L58 26L74 40V56Z" fill="#fff" stroke="#14171a" strokeWidth="2" strokeLinejoin="round" />
    <path d="M38 41L58 23L78 41" fill="none" stroke="#f26a1b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M54 56V47h8v9" fill="#14171a" />
  </svg>
)

// Ícono + nombre. `tagline` muestra la línea pequeña debajo.
export const Wordmark = ({ size = 44, tagline, className = '' }) => (
  <div className={'flex items-center gap-3 ' + className}>
    <span className="shrink-0"><Logo size={size} /></span>
    <div className="min-w-0 leading-none">
      <p className="whitespace-nowrap font-display font-bold uppercase tracking-[.04em]" style={{ fontSize: size * 0.5 }}>Custom <span className="text-ochre">Pro</span></p>
      {tagline && <p className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-[.14em] text-white/55">{tagline}</p>}
    </div>
  </div>
)

export const Field = ({ label, hint, children, className = '' }) => (
  <label className={'block ' + className}>
    <span className="lbl">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-ink/70">{hint}</span>}
  </label>
)

// Campo numérico ligado al proyecto actual.
export const NumField = ({ k, label, hint, step = 'any' }) => {
  const { p, setP } = useApp()
  return (
    <Field label={label} hint={hint}>
      <input
        className="inp tabular-nums"
        type="number" inputMode="decimal" min="0" step={step}
        value={p[k] === 0 ? '' : p[k]} placeholder="0"
        onChange={(e) => setP({ ...p, [k]: e.target.value === '' ? 0 : +e.target.value })}
      />
    </Field>
  )
}

export const Card = ({ title, action, children, className = '' }) => (
  <section className={'card ' + className}>
    {(title || action) && (
      <div className="mb-3 flex items-center justify-between gap-3">
        {title && <h2 className="font-display text-lg font-semibold text-deep">{title}</h2>}
        {action}
      </div>
    )}
    {children}
  </section>
)

export const Empty = ({ icon = 'box', title, children }) => (
  <div className="grid place-items-center rounded-xl border border-dashed border-ink/20 bg-white/60 px-6 py-10 text-center">
    <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-pine/10 text-pine"><Icon n={icon} size={24} /></div>
    <p className="font-semibold text-deep">{title}</p>
    {children && <div className="mt-1 max-w-sm text-sm text-ink/65">{children}</div>}
  </div>
)

// Confirmación dentro de la app. Reemplaza a window.confirm, que muchos visores (vistas previas incrustadas,
// iframes con "sandbox") bloquean sin avisar: el botón parecía no hacer nada.
export function ConfirmDialog({ dlg, onAnswer, t }) {
  const ok = useRef(null)
  useEffect(() => {
    if (!dlg) return
    ok.current?.focus()
    const key = (e) => { if (e.key === 'Escape') onAnswer(false) }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [dlg, onAnswer])
  if (!dlg) return null
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/50 p-4 print:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) onAnswer(false) }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="dlg-msg" className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
        <p id="dlg-msg" className="text-base font-semibold text-deep">{dlg.msg}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => onAnswer(false)}>{t('dlgCancel')}</button>
          <button ref={ok} className="btn !bg-red-700 !text-white" onClick={() => onAnswer(true)}>{dlg.ok || t('dlgOk')}</button>
        </div>
      </div>
    </div>
  )
}

export const Toasts = ({ items }) => (
  <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 print:hidden md:bottom-6" role="status" aria-live="polite">
    {items.map((x) => (
      <div key={x.id} className={'pointer-events-auto flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-lg ' + (x.kind === 'err' ? 'bg-red-700' : 'bg-deep')}>
        <Icon n={x.kind === 'err' ? 'x' : 'check'} size={16} />{x.msg}
      </div>
    ))}
  </div>
)

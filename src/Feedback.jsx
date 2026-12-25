import { useState } from 'react'
import { useApp } from './ctx'
import { Icon } from './ui'

/** Botón flotante "Comentarios": durante la prueba, es la forma más rápida de saber qué mejorar. */
export default function Feedback() {
  const { lang, sendFeedback } = useApp()
  const L = (a, b) => (lang === 'es' ? a : b)
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async (e) => {
    e.preventDefault()
    setBusy(true)
    const ok = await sendFeedback({ rating: rating || null, message: msg.trim() })
    setBusy(false)
    if (ok) { setOpen(false); setRating(0); setMsg('') }
  }
  return (
    <div className="fixed bottom-20 right-3 z-40 print:hidden xl:bottom-5 xl:right-5">
      {open && (
        <form onSubmit={send} className="mb-2 w-72 rounded-xl border border-ink/10 bg-white p-4 shadow-lg" role="dialog" aria-label={L('Comentarios', 'Feedback')}>
          <p className="font-semibold text-deep">{L('¿Cómo vamos?', 'How are we doing?')}</p>
          <div className="my-2 flex gap-1" role="radiogroup" aria-label={L('Calificación', 'Rating')}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={n + ' / 5'} onClick={() => setRating(n)}
                className={'grid h-9 w-9 place-items-center rounded-lg border text-sm font-bold ' + (rating >= n ? 'border-ochre bg-ochre text-ink' : 'border-ink/15 text-ink/65')}>{n}</button>
            ))}
          </div>
          <textarea className="inp" rows="4" maxLength="2000" required value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={L('Cuéntanos qué te gustó, qué falló o qué te falta…', 'Tell us what you liked, what broke or what is missing…')} />
          <div className="mt-2 flex gap-2">
            <button className="btn flex-1" disabled={busy || !msg.trim()}>{L('Enviar', 'Send')}</button>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>{L('Cerrar', 'Close')}</button>
          </div>
        </form>
      )}
      <button onClick={() => setOpen(!open)} className="ml-auto flex items-center gap-2 rounded-full bg-deep px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-pine" aria-expanded={open}>
        <Icon n="sparkle" size={16} className="text-ochre" />{L('Comentarios', 'Feedback')}
      </button>
    </div>
  )
}

import { useState } from 'react'
import { useApp } from './ctx'
import { mk } from './i18n'
import { ORDER, STAGES } from './data'
import { Icon, Logo } from './ui'
import { csv, quickbooksEstimateRows } from './qb'
import { download, slug, paySchedule } from './lib'
import { todayStr } from './tasklogic'

// Propuesta para el cliente: portada + detalle por etapa. Oculta precios unitarios y margen.
export default function Proposal() {
  const { t, lang, p, setP, prof, sess, tt, money, todo, pid, toast } = useApp()
  const L = lang === 'es' ? 0 : 1
  // Idioma del documento para el cliente: independiente del idioma en que el contratista usa la app.
  const pl = p.propLang === 'es' || p.propLang === 'en' ? p.propLang : lang
  const tp = mk(pl)
  const Lp = pl === 'es' ? 0 : 1
  const company = prof?.companies?.name || ''
  const date = new Date()
  const fmt = (d) => d.toLocaleDateString(pl === 'es' ? 'es-CA' : 'en-CA', { dateStyle: 'long' })
  const until = new Date(date.getTime() + 30 * 864e5)
  const ref = 'P-' + date.toISOString().slice(0, 10).replace(/-/g, '') + '-' + (p.name || 'X').replace(/[^a-z0-9]/gi, '').slice(0, 3).toUpperCase()
  const termsRaw = pl === 'es' ? p.terms : p.terms_en
  const terms = termsRaw?.trim() || tp('defaultTerms')
  const notesDoc = (pl === 'es' ? p.notes : p.notes_en)?.trim() || ''
  const rows = ORDER.map((i) => ({ name: STAGES[i][Lp], amount: tt.clientStage[i] })).filter((r) => r.amount > 0)
  const scopeText = (x) => (pl === 'es' ? x.description_es || x.description : x.description_en) || x.description
  const UNITS = { pc: 'pcs', abertura: 'opening', aberturas: 'openings' }
  const unitL = (u) => (pl === 'en' ? UNITS[u] || u : u)
  const scope = (p.scope || []).filter((x) => x.client !== false)
  const missing = scope.filter((x) => !(pl === 'es' ? x.description_es || x.description : x.description_en)).length
  const setScopeText = (item, v) => setP({ ...p, scope: p.scope.map((x) => (x === item ? (pl === 'es' ? { ...x, description: v, description_es: v } : { ...x, description_en: v }) : x)) })
  const preparedBy = prof?.full_name || sess.user.email
  const sched = paySchedule(tt.total, p)
  const showSched = (p.payDep > 0 || p.payMid > 0) && tt.total > 0
  const hb = Math.min(100, Math.max(0, +p.holdback || 0))
  const numIn = (k) => (e) => setP({ ...p, [k]: e.target.value === '' ? 0 : Math.max(0, Math.min(100, +e.target.value)) })
  const [shareMsg, setShareMsg] = useState('')
  const makeRecv = async () => {
    const add = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return todayStr(d) }
    const lab = { dep: tp('payDepS'), mid: tp('payMidS'), final: tp('payFinal') }
    const due = { dep: 0, mid: 30, final: 60 }
    const n = await todo.addRecvMany(sched.filter((x) => x.pct > 0 && x.amount > 0).map((x) => ({ client: p.client || p.name || '—', project_id: pid || '', project_name: p.name || '', concept: `${lab[x.k]} (${x.pct}%)`, amount: x.amount, due_date: add(due[x.k]) })))
    if (n) toast(t('tkRecvMade').replace('{n}', n))
  }
  const share = async () => {
    const text = `${p.name || ''} — ${tp('total')}: ${money(tt.total)} CAD`
    try {
      if (!navigator.share) throw new Error('no-share')
      await navigator.share({ title: p.name || 'Custom Pro', text })
    } catch (e) { if (e?.name !== 'AbortError') setShareMsg(t('shareFail')) }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="font-display text-3xl font-semibold text-deep">{t('tab_prop')}</h1>
          <p className="text-sm text-ink/60">{t('propHelp')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() => download(`quickbooks-${slug(p.name)}.csv`, csv(quickbooksEstimateRows({ p, tt, lang })), 'text/csv;charset=utf-8')} disabled={!rows.length} title={lang === 'es' ? 'Cliente, Concepto, Cantidad, Precio, Impuestos' : 'Customer, Description, Quantity, Price, Tax'}><Icon n="table" size={17} />{lang === 'es' ? 'CSV para QuickBooks' : 'QuickBooks CSV'}</button>
          {todo?.ready && showSched && <button className="btn-ghost" onClick={makeRecv}><Icon n="check" size={17} />{t('tkRecvMake')}</button>}
          {typeof navigator !== 'undefined' && navigator.share && <button className="btn-ghost" onClick={share}><Icon n="upload" size={17} />{t('share')}</button>}
          <button className="btn" onClick={() => window.print()}><Icon n="print" size={17} />{t('printPdf')}</button>
        </div>
      </div>

      {(p.questions?.length > 0 || p.assumptions?.length > 0) && (
        <div className="card space-y-3 border border-ochre/40 !bg-ochre/8 print:hidden">
          {p.questions?.length > 0 && <div><p className="font-display text-base font-semibold text-deep">{t('confirmBefore')}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{p.questions.map((q, i) => <li key={i}>{q}</li>)}</ul></div>}
          {p.assumptions?.length > 0 && <div><p className="font-semibold text-deep">{t('assumptionsT')}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink/75">{p.assumptions.map((q, i) => <li key={i}>{q}</li>)}</ul></div>}
        </div>
      )}

      <div className="card space-y-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="lbl !mb-1">{t('propLangT')}</p>
            <div className="inline-flex overflow-hidden rounded-lg border border-ink/20" role="group" aria-label={t('propLangT')}>
              {[['es', 'Español'], ['en', 'English']].map(([k, label]) => (
                <button key={k} type="button" aria-pressed={pl === k} onClick={() => setP({ ...p, propLang: k })} className={'px-4 py-2 text-sm font-semibold ' + (pl === k ? 'bg-ochre text-ink' : 'bg-white text-ink/70 hover:bg-ink/5')}>{label}</button>
              ))}
            </div>
          </div>
          <p className="max-w-md text-xs text-ink/60">{t('propLangHelp')}</p>
        </div>
        {shareMsg && <p role="status" className="rounded-lg bg-ochre/15 px-3 py-2 text-xs">{shareMsg}</p>}
        <div className="rounded-xl border border-ink/15 p-4">
          <h2 className="font-display text-lg font-semibold text-deep">{t('paySched')}</h2>
          <p className="text-xs text-ink/70">{t('payHelp')}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {[['payDep', 'payDep'], ['payMid', 'payMid'], ['holdback', 'holdback']].map(([k, lab]) => (
              <div key={k}><label className="lbl" htmlFor={'f-' + k}>{t(lab)}</label>
                <input id={'f-' + k} className="inp tabular-nums" type="number" inputMode="decimal" min="0" max="100" step="any" placeholder="0" value={p[k] ? p[k] : ''} onChange={numIn(k)} /></div>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink/70">{t('holdNote')}</p>
        </div>
        <h2 className="font-display text-lg font-semibold text-deep">{t('propTextsT')} {pl === 'es' ? 'Español' : 'English'}</h2>
        <label className="lbl" htmlFor="terms">{tp('terms')}</label>
        <textarea id="terms" className="inp min-h-24" placeholder={tp('defaultTerms')} value={(pl === 'es' ? p.terms : p.terms_en) || ''} onChange={(e) => setP({ ...p, [pl === 'es' ? 'terms' : 'terms_en']: e.target.value })} />
        <label className="lbl" htmlFor="notes">{tp('notes')}</label>
        <textarea id="notes" className="inp min-h-20" value={(pl === 'es' ? p.notes : p.notes_en) || ''} onChange={(e) => setP({ ...p, [pl === 'es' ? 'notes' : 'notes_en']: e.target.value })} />
        {scope.length > 0 && (
          <div>
            <p className="lbl">{tp('scopeWork')}</p>
            {missing > 0 && <p className="mb-2 rounded-lg bg-ochre/15 px-3 py-2 text-xs"><b>{missing}</b> {t('propMissing')}</p>}
            <ul className="space-y-2">
              {scope.map((x, i) => (
                <li key={i}><input className="inp" aria-label={`${tp('scopeWork')} ${i + 1}`} value={(pl === 'es' ? x.description_es || x.description : x.description_en) || ''} placeholder={pl === 'en' ? x.description : ''} onChange={(e) => setScopeText(x, e.target.value)} /></li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-xs text-ink/70">{t('propNotesMissing')}</p>
      </div>

      {/* ---------- Hoja 1: portada ---------- */}
      <section className="sheet sheet-cover blueprint flex flex-col justify-between text-white">
        <div className="flex items-center gap-3">
          <Logo size={48} />
          <p className="font-display text-xl font-semibold">{company}</p>
        </div>
        <div>
          <p className="mb-4 text-xs uppercase tracking-[.3em] text-ochre">{tp('proposal')}</p>
          <h2 className="font-display text-5xl font-semibold leading-[1.05]">{p.name || t('newProject')}</h2>
          <div className="mt-6 h-1 w-24 rounded bg-ochre" />
          <dl className="mt-8 grid gap-x-10 gap-y-4 text-sm sm:grid-cols-2">
            <div><dt className="text-white/55">{tp('preparedFor')}</dt><dd className="mt-0.5 text-lg font-medium">{p.client || '—'}</dd></div>
            <div><dt className="text-white/55">{tp('address')}</dt><dd className="mt-0.5 text-lg font-medium">{p.address || '—'}</dd></div>
            <div><dt className="text-white/55">{tp('date')}</dt><dd className="mt-0.5 font-medium">{fmt(date)}</dd></div>
            <div><dt className="text-white/55">{tp('validUntil')}</dt><dd className="mt-0.5 font-medium">{fmt(until)}</dd></div>
          </dl>
        </div>
        <p className="text-xs text-white/55">{tp('ref')} {ref} · {tp('preparedBy')} {preparedBy}</p>
      </section>

      {/* ---------- Hoja 2: alcance y totales ---------- */}
      <section className="sheet bg-white">
        <header className="mb-6 flex items-center justify-between border-b border-ink/15 pb-4">
          <div className="flex items-center gap-2"><Logo size={30} /><b className="font-display text-lg text-deep">{company}</b></div>
          <span className="text-xs text-ink/70">{ref}</span>
        </header>
        <h2 className="font-display text-2xl font-semibold text-deep">{tp('scope')}</h2>
        <p className="mt-1 text-sm text-ink/65">{p.name}{p.address ? ` — ${p.address}` : ''}</p>

        <table className="mt-5 w-full text-sm">
          <thead><tr className="border-b-2 border-deep text-left text-xs uppercase tracking-wider text-ink/60"><th className="py-2">{tp('stage')}</th><th className="py-2 text-right">{tp('amount')}</th></tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.name} className="border-b border-ink/10"><td className="py-2.5">{r.name}</td><td className="py-2.5 text-right tabular-nums">{money(r.amount)}</td></tr>)}
          </tbody>
          <tfoot className="text-sm">
            <tr><td className="pt-3 text-right text-ink/65">{tp('subtotal')}</td><td className="pt-3 text-right tabular-nums">{money(tt.pre)}</td></tr>
            <tr><td className="text-right text-ink/65">GST/HST ({p.gst}%)</td><td className="text-right tabular-nums">{money(tt.gst)}</td></tr>
            {p.pst > 0 && <tr><td className="text-right text-ink/65">PST/QST ({p.pst}%)</td><td className="text-right tabular-nums">{money(tt.pst)}</td></tr>}
            <tr className="font-display text-xl font-semibold text-deep"><td className="pt-3 text-right">{tp('total')} CAD</td><td className="pt-3 text-right tabular-nums">{money(tt.total)}</td></tr>
          </tfoot>
        </table>

        {showSched && (
          <>
            <h3 className="mt-8 font-semibold text-deep">{tp('paySched')}</h3>
            <table className="mt-2 w-full text-sm"><tbody>
              {sched.filter((x) => x.pct > 0).map((x) => (
                <tr key={x.k} className="border-b border-ink/10"><td className="py-2">{tp({ dep: 'payDepS', mid: 'payMidS', final: 'payFinal' }[x.k])} ({x.pct}%)</td><td className="py-2 text-right tabular-nums">{money(x.amount)}</td></tr>
              ))}
            </tbody></table>
            {hb > 0 && <p className="mt-2 text-xs text-ink/70">{tp('holdLine').replace('{x}', hb)}</p>}
          </>
        )}

        {scope.length > 0 && (
          <>
            <h3 className="mt-8 font-semibold text-deep">{tp('scopeWork')}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/80">
              {scope.map((x, i) => <li key={i}>{scopeText(x)}{x.qty ? ` — ${x.qty}${x.unit ? ' ' + unitL(x.unit) : ''}` : ''}</li>)}
            </ul>
          </>
        )}
        {notesDoc && <><h3 className="mt-8 font-semibold text-deep">{tp('notes')}</h3><p className="mt-1 whitespace-pre-line text-sm text-ink/75">{notesDoc}</p></>}
        <h3 className="mt-8 font-semibold text-deep">{tp('terms')}</h3>
        <p className="mt-1 whitespace-pre-line text-sm text-ink/75">{terms}</p>

        <div className="mt-14 grid grid-cols-2 gap-10 text-xs text-ink/60">
          <div className="border-t border-ink/40 pt-1.5">{tp('signCompany')} — {company}</div>
          <div className="border-t border-ink/40 pt-1.5">{tp('signClient')} — {p.client}</div>
        </div>
      </section>
    </div>
  )
}

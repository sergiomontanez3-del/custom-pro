import { useState } from 'react'
import { useApp } from './ctx'
import { GROUPS, ORDER, SEED_BY_KEY, STAGES, STAGE_COLORS, TOOLS, onStage } from './data'
import { Card, Empty, Field, Icon } from './ui'
import { download, slug, toCSV } from './lib'
import { estimateXlsx } from './exports'
import Costing from './Costing'

const blank = { name: '', q: '', unit: '', price: '', stage: 9 }

export default function Materials() {
  const { t, lang, p, setP, admin, lines, tt, money, name, cat, toast, prof, todo, pid } = useApp()
  const [ex, setEx] = useState(blank)
  const [cq, setCq] = useState('')
  const L = lang === 'es' ? 0 : 1

  const shopList = async () => {
    const existing = todo?.tasks || []
    const fresh = lines.filter((l) => l.q > 0 && !existing.some((x) => x.kind === 'buy' && x.status !== 'done' && x.material_key === l.k && (pid ? x.project_id === pid : !x.project_id && (x.project_name || '') === (p.name || ''))))
    if (!fresh.length) { toast(t('tkShopNone')); return }
    const n = await todo.addTasks(fresh.map((l) => ({ kind: 'buy', title: name(l), qty: l.q, unit: l.unit, material_key: l.k, project_id: pid || '', project_name: p.name || '' })))
    if (n) toast(t('tkShopMade').replace('{n}', n))
  }

  const csv = () => {
    const head = [t('stage'), t('item'), t('qty'), t('unit'), ...(admin ? [t('price'), t('total')] : [])]
    const rows = lines.map((l) => [STAGES[l.stage][L], name(l), l.q, l.unit, ...(admin ? [l.price, (l.q * l.price).toFixed(2)] : [])])
    download(`materiales-${slug(p.name)}.csv`, toCSV([head, ...rows]), 'text/csv;charset=utf-8')
  }

  const xlsx = async () => {
    try {
      const blob = await estimateXlsx({ p, lines, lang, company: prof?.companies?.name })
      download(`presupuesto-${slug(p.name)}.xlsx`, blob, blob.type)
    } catch (e) { toast(String(e.message || e), 'err') }
  }

  const addExtra = (e) => {
    e.preventDefault()
    if (!ex.name.trim()) return
    setP({ ...p, extras: [...p.extras, { ...ex, id: Date.now().toString(36), name: ex.name.trim(), stage: +ex.stage }] })
    setEx(blank); toast(t('added'))
  }
  const pickCat = (id) => {
    const m = cat.find((x) => x.id === id)
    if (m) setEx({ ...ex, name: name({ name_es: m.name_es, name_en: m.name_en }), unit: m.unit || '', price: admin ? m.price : '', stage: m.stage })
  }

  const nq = cq.trim().toLowerCase()
  const catMatches = nq ? cat.filter((m) => `${m.name_es} ${m.name_en} ${m.sku || ''}`.toLowerCase().includes(nq)) : cat
  const byStage = ORDER.map((i) => [i, lines.filter((l) => l.stage === i)]).filter(([, ls]) => ls.length)
  const unpriced = admin ? lines.filter((l) => l.price === 0).length : 0

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="font-display text-3xl font-semibold text-deep">{t('tab_mat')}</h1>
          <p className="text-sm text-ink/60">{p.name || t('newProject')} · {lines.length} {t('lines')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {todo?.ready && <button className="btn-ghost" onClick={shopList}><Icon n="check" size={17} />{t('tkShopMake')}</button>}
          {admin && <button className="btn-ghost" onClick={xlsx}><Icon n="table" size={17} />Excel</button>}
          <button className="btn-ghost" onClick={csv}><Icon n="download" size={17} />{t('csv')}</button>
          <button className="btn-ghost" onClick={() => window.print()}><Icon n="print" size={17} />{t('print')}</button>
        </div>
      </div>
      <h1 className="hidden font-display text-2xl font-semibold print:block">{p.name || t('materialsList')} — {p.client}</h1>

      {unpriced > 0 && (
        <p className="rounded-xl border border-ochre/40 bg-ochre/10 px-4 py-3 text-sm print:hidden"><b>{unpriced}</b> {t('unpricedWarn')}</p>
      )}

      {byStage.map(([i, ls], n) => (
        <section key={i} className="card overflow-hidden break-inside-avoid !border-t-0 !p-0">
          <div className="flex items-center justify-between bg-sand px-4 py-2.5" style={{ borderLeft: `8px solid ${STAGE_COLORS[i]}` }}>
            <h2 className="font-display text-lg font-bold uppercase tracking-wide text-deep"><span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded text-sm" style={{ background: STAGE_COLORS[i], color: onStage(i) }}>{n + 1}</span>{STAGES[i][L]}</h2>
            {admin && <span className="text-sm font-semibold tabular-nums text-deep">{money(tt.stage[i])}</span>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="th"><th>{t('item')}</th><th className="text-right">{t('qty')}</th><th>{t('unit')}</th>{admin && <><th className="text-right">{t('price')}</th><th className="text-right">{t('total')}</th></>}<th className="w-8 print:hidden" /></tr></thead>
              <tbody>
                {ls.map((l) => (
                  <tr key={l.k} className="border-t border-ink/8">
                    <td className="td">{name(l)}{l.extra && <span className="pill ml-2">{l.tag ? t('tag_' + l.tag) : t('extra')}</span>}</td>
                    <td className="td text-right font-semibold tabular-nums">{l.q}</td>
                    <td className="td text-ink/60">{l.unit}</td>
                    {admin && <><td className="td text-right tabular-nums">{money(l.price)}</td><td className="td text-right font-medium tabular-nums">{money(l.q * l.price)}</td></>}
                    <td className="td print:hidden">
                      {l.extra && <button className="text-ink/60 hover:text-red-700" aria-label={t('delete')} onClick={() => setP({ ...p, extras: p.extras.filter((x) => x.id !== l.id) })}><Icon n="trash" size={16} /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {admin && (
        <div className="ml-auto max-w-sm space-y-1.5 rounded-xl bg-white p-5 text-sm shadow-soft">
          <R l={t('sub')} v={money(tt.mat)} />
          <R l={`${t('labor')} ${p.labor}%`} v={money(tt.labor)} />
          {tt.cont > 0 && <R l={`${t('cont')} ${p.cont}%`} v={money(tt.cont)} />}
          <R l={`${t('margin')} ${p.margin}%`} v={money(tt.margin)} />
          <R l={`GST/HST ${p.gst}%`} v={money(tt.gst)} />
          {p.pst > 0 && <R l={`PST/QST ${p.pst}%`} v={money(tt.pst)} />}
          <hr className="border-ink/10" />
          <div className="flex justify-between font-display text-xl font-semibold text-deep"><span>{t('grand')}</span><span className="tabular-nums">{money(tt.total)}</span></div>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2 print:hidden">
        {admin && (
          <Card title={t('addExtra')}>
            <form onSubmit={addExtra} className="grid grid-cols-2 gap-3">
              {cat.length > 0 && (
                <div className="col-span-2 space-y-2">
                  <Field label={t('fromCatalog')}>
                    <input className="inp" type="search" placeholder={t('searchCatalog')} value={cq} onChange={(e) => setCq(e.target.value)} />
                  </Field>
                  <select className="inp" value="" aria-label={t('fromCatalog')} onChange={(e) => { pickCat(e.target.value); setCq('') }}>
                    <option value="">{catMatches.length} {t('catalogItems')}</option>
                    {Object.keys(GROUPS).map((g) => {
                      const ms = catMatches.filter((m) => (SEED_BY_KEY[m.key]?.group || 'custom') === g)
                      return ms.length ? (
                        <optgroup key={g} label={GROUPS[g][L]}>
                          {ms.map((m) => <option key={m.id} value={m.id}>{lang === 'es' ? m.name_es : m.name_en}</option>)}
                        </optgroup>
                      ) : null
                    })}
                  </select>
                </div>
              )}
              <Field label={t('item')} className="col-span-2"><input className="inp" required value={ex.name} onChange={(e) => setEx({ ...ex, name: e.target.value })} /></Field>
              <Field label={t('qty')}><input className="inp" type="number" min="0" step="any" required value={ex.q} onChange={(e) => setEx({ ...ex, q: e.target.value })} /></Field>
              <Field label={t('unit')}><input className="inp" value={ex.unit} onChange={(e) => setEx({ ...ex, unit: e.target.value })} /></Field>
              <Field label={t('price')}><input className="inp" type="number" min="0" step="any" value={ex.price} onChange={(e) => setEx({ ...ex, price: e.target.value })} /></Field>
              <Field label={t('stage')}>
                <select className="inp" value={ex.stage} onChange={(e) => setEx({ ...ex, stage: e.target.value })}>{ORDER.map((i) => <option key={i} value={i}>{STAGES[i][L]}</option>)}</select>
              </Field>
              <button className="btn col-span-2"><Icon n="plus" size={17} />{t('add')}</button>
            </form>
          </Card>
        )}
        <Card title={t('tools')}>
          <ul className="space-y-2 text-sm">
            {ORDER.filter((i) => byStage.some(([j]) => j === i)).map((i) => <li key={i}><b className="text-deep">{STAGES[i][L]}:</b> <span className="text-ink/75">{TOOLS[i][L]}</span></li>)}
          </ul>
        </Card>
      </div>
      {!lines.length && <Empty title={t('noLines')} />}
      {admin && <Costing />}
    </div>
  )
}

const R = ({ l, v }) => <div className="flex justify-between"><span>{l}</span><span className="tabular-nums font-medium">{v}</span></div>

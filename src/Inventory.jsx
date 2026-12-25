import { useMemo, useState } from 'react'
import { useApp } from './ctx'
import { Card, Empty, Field, Icon } from './ui'
import { PROVINCES, provName } from './provinces'
import {
  catalogFromRows, comparePrices, countByProvince, filterSuppliers, fmtQty, hasOpenBuy, lowStock, stockState, stockText, suggestQty, validMove,
} from './bizlogic'
import { readTable, norm } from './pricelist'

const STATE_TONE = { out: 'bg-red-100 text-red-900', low: 'bg-ochre/30 text-[#6b4308]', ok: 'bg-emerald-50 text-emerald-900' }
const copyText = async (text, toast, t) => { try { await navigator.clipboard.writeText(text); toast(t('copied')) } catch { toast(text, 'err') } }
const fill = (s, o) => Object.entries(o).reduce((a, [k, v]) => a.replace(`{${k}}`, v), s)

export default function Inventory() {
  const app = useApp()
  const { t, admin, biz } = app
  const [sub, setSub] = useState('stock')
  const subs = [['stock', t('bzStock')], ['sup', t('bzSuppliers')], ...(admin ? [['cmp', t('bzCompare')]] : [])]
  const missing = (sub === 'stock' && biz.ready.stock === false) || (sub !== 'stock' && biz.ready.sup === false)
  if (biz.ready.stock === null && biz.ready.sup === null) return <p className="p-6 text-sm text-ink/70">…</p>
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 font-display text-3xl font-semibold text-deep">{t('tab_inv')}</h1>
        <span title={biz.live ? '' : t('bzOffline')} className={'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ' + (biz.live ? 'bg-emerald-50 text-emerald-900' : 'bg-sand text-ink/70')}>
          <span className={'h-2 w-2 rounded-full ' + (biz.live ? 'animate-pulse bg-emerald-600' : 'bg-ink/40')} />{biz.live ? t('bzLive') : t('bzOffline')}
        </span>
      </div>
      <div role="tablist" aria-label={t('tab_inv')} className="flex flex-wrap gap-2">
        {subs.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={sub === k} onClick={() => setSub(k)}
            className={'rounded-full px-4 py-2 text-sm font-semibold ' + (sub === k ? 'bg-deep text-white' : 'bg-white text-deep ring-1 ring-ink/15')}>{label}</button>
        ))}
      </div>
      {missing ? <Card><p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-900">{t('bzNoTable')}</p></Card>
        : sub === 'stock' ? <StockView app={app} /> : sub === 'sup' ? <SuppliersView app={app} /> : <CompareView app={app} />}
    </div>
  )
}

// ---------------------------------------------------------------- Existencias
function StockView({ app }) {
  const { t, lang, admin, biz, todo, toast, prof, projects } = app
  const [form, setForm] = useState(null)     // alta/edición de artículo
  const [mv, setMv] = useState(null)         // { item, reason }
  const [q, setQ] = useState('')
  const company = prof?.companies?.name || ''
  const low = lowStock(biz.stock)
  const shown = useMemo(() => {
    const k = norm(q)
    return biz.stock.filter((i) => !k || norm([i.name, i.location].join(' ')).includes(k))
  }, [biz.stock, q])
  const nameOfItem = (id) => biz.stock.find((i) => i.id === id)?.name || '—'
  const projName = (id) => { const p = projects.find((x) => x.id === id); return p ? p.name || p.data?.name || '' : '' }

  const order = async (it) => {
    if (hasOpenBuy(todo.tasks, it)) { toast(t('bzBuyDup')); return }
    const ok = await todo.addTask({ kind: 'buy', title: it.name, qty: suggestQty(it), unit: it.unit || '', material_key: 'stock:' + it.id })
    if (ok) toast(t('bzBuyMade'))
  }

  return (
    <div className="space-y-4">
      {low.length > 0 && (
        <Card title={`${t('bzLowTitle')} (${low.length})`} action={<button className="btn-ghost text-sm" onClick={() => copyText(stockText(biz.stock, lang, company), toast, t)}><Icon n="copy" size={14} /> {t('bzCopyLow')}</button>}>
          <ul>
            {low.map((it) => (
              <li key={it.id} className="flex flex-wrap items-center gap-2 border-b border-ink/10 py-2 last:border-0">
                <span className="min-w-0 flex-1 font-semibold text-deep">{it.name}
                  <span className="ml-2 font-normal tabular-nums text-ink/75">{fmtQty(it.qty)}{it.unit ? ' ' + it.unit : ''} · {t('bzMinShort')} {fmtQty(it.min_qty)}</span></span>
                {hasOpenBuy(todo.tasks, it) ? <span className="rounded-full bg-sand px-2 py-0.5 text-xs font-semibold">{t('bzInBuy')}</span>
                  : <button className="btn-ghost text-sm" onClick={() => order(it)}>{t('bzToBuy')}</button>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input className="inp max-w-xs" type="search" placeholder={t('bzSearch')} aria-label={t('bzSearch')} value={q} onChange={(e) => setQ(e.target.value)} />
        {admin && <button className="btn ml-auto" onClick={() => { setMv(null); setForm({ name: '', unit: '', location: '', qty: '', min_qty: '' }) }}><Icon n="plus" size={16} /> {t('bzAddItem')}</button>}
      </div>

      {form && <ItemForm form={form} setForm={setForm} app={app} onClose={() => setForm(null)} />}
      {mv && <MoveForm mv={mv} app={app} onClose={() => setMv(null)} />}

      {!biz.stock.length ? <Empty icon="box" title={t('bzEmptyStock')}>{t('bzEmptyStockHelp')}</Empty> : (
        <Card className="!p-0">
          <ul>
            {shown.map((it) => {
              const st = stockState(it)
              return (
                <li key={it.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-ink/10 px-4 py-3 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-deep">{it.name}</p>
                    <p className="text-xs text-ink/70">{it.location ? '📍 ' + it.location + ' · ' : ''}{t('bzMinShort')} {fmtQty(it.min_qty)}</p>
                  </div>
                  <span className={'rounded-full px-2 py-0.5 text-xs font-semibold ' + STATE_TONE[st]}>{t(st === 'out' ? 'bzOut' : st === 'low' ? 'bzLow' : 'bzOk')}</span>
                  <p className="w-24 text-right font-display text-2xl font-semibold tabular-nums text-deep">{fmtQty(it.qty)}<span className="ml-1 text-xs font-normal text-ink/70">{it.unit}</span></p>
                  <div className="flex flex-wrap gap-1.5 [&>button]:whitespace-nowrap">
                    <button className="btn-ghost px-2.5 text-sm" onClick={() => { setForm(null); setMv({ item: it, reason: 'in' }) }}>+ {t('bzIn')}</button>
                    <button className="btn-ghost px-2.5 text-sm" onClick={() => { setForm(null); setMv({ item: it, reason: 'out' }) }}>− {t('bzTake')}</button>
                    {admin && <>
                      <button className="btn-ghost px-2.5 text-sm" onClick={() => { setForm(null); setMv({ item: it, reason: 'adjust' }) }}>{t('bzAdjust')}</button>
                      <button className="btn-ghost px-2 text-sm" aria-label={`${t('bzEdit')}: ${it.name}`} onClick={() => { setMv(null); setForm({ ...it, qty: '' }) }}>{t('bzEdit')}</button>
                      <button className="btn-ghost px-2 text-red-800" aria-label={`${t('bzDelete')}: ${it.name}`} onClick={async () => { if (await app.ask(t('bzDelItem'), t('bzDelete'))) biz.deleteStock(it.id) }}><Icon n="trash" size={16} /></button>
                    </>}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      <Card title={t('bzHistory')}>
        {!biz.moves.length ? <p className="text-sm text-ink/65">{t('bzNoMoves')}</p> : (
          <ul className="text-sm">
            {biz.moves.slice(0, 15).map((m) => (
              <li key={m.id} className="flex flex-wrap items-baseline gap-x-2 border-b border-ink/10 py-1.5 last:border-0">
                <span className={'font-semibold tabular-nums ' + (m.delta > 0 ? 'text-emerald-800' : 'text-red-800')}>{m.delta > 0 ? '+' : ''}{fmtQty(m.delta)}</span>
                <span className="font-medium text-deep">{nameOfItem(m.item_id)}</span>
                <span className="text-ink/70">{t(m.reason === 'in' ? 'bzMoveIn' : m.reason === 'out' ? 'bzMoveOut' : 'bzMoveAdj')}{m.project_id && projName(m.project_id) ? ' · ' + projName(m.project_id) : ''}{m.note ? ' · ' + m.note : ''}</span>
                <span className="ml-auto text-xs text-ink/60">{new Date(m.created_at).toLocaleString(lang === 'es' ? 'es-CA' : 'en-CA', { dateStyle: 'short', timeStyle: 'short' })}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function ItemForm({ form, setForm, app, onClose }) {
  const { t, biz } = app
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const save = async () => { setSaving(true); const ok = await biz.saveStock(form); setSaving(false); if (ok) onClose() }
  return (
    <Card title={form.id ? t('bzEditItem') : t('bzAddItem')} action={<button className="btn-ghost text-sm" onClick={onClose}><Icon n="x" size={14} /> {t('bzCancel')}</button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('bzItem')} className="sm:col-span-2"><input className="inp" maxLength={160} value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label={t('bzUnit')}><input className="inp" maxLength={30} value={form.unit || ''} onChange={(e) => set('unit', e.target.value)} placeholder="pza, caja, hoja…" /></Field>
        <Field label={t('bzLocation')}><input className="inp" maxLength={80} value={form.location || ''} onChange={(e) => set('location', e.target.value)} placeholder={t('bzLocPh')} /></Field>
        {!form.id && <Field label={t('bzInitialQty')}><input className="inp tabular-nums" type="number" inputMode="decimal" min="0" step="any" value={form.qty} onChange={(e) => set('qty', e.target.value)} /></Field>}
        <Field label={t('bzMin')}><input className="inp tabular-nums" type="number" inputMode="decimal" min="0" step="any" value={form.min_qty ?? ''} onChange={(e) => set('min_qty', e.target.value)} /></Field>
      </div>
      <div className="mt-4"><button className="btn" disabled={saving} onClick={save}>{t('bzSave')}</button></div>
    </Card>
  )
}

function MoveForm({ mv, app, onClose }) {
  const { t, biz, projects, toast } = app
  const { item, reason } = mv
  const [amt, setAmt] = useState('')
  const [proj, setProj] = useState('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const n = Number(amt)
    if (amt === '' || !Number.isFinite(n) || n < 0 || (reason !== 'adjust' && n === 0)) { setErr(t('bzNeedQty')); return }
    const delta = reason === 'in' ? n : reason === 'out' ? -n : Math.round((n - Number(item.qty)) * 1000) / 1000
    if (delta === 0) { onClose(); return }
    const bad = validMove(item, delta, reason)
    if (bad) { setErr(bad === 'Existencias insuficientes' ? `${bad} (${fmtQty(item.qty)})` : bad); return }
    setSaving(true)
    const ok = await biz.moveStock({ item_id: item.id, delta, reason, project_id: reason === 'out' ? proj : '', note })
    setSaving(false)
    if (ok) { toast(t('bzMoved')); onClose() }
  }
  return (
    <form onSubmit={submit} className="card !border-t-ochre">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-deep">{t(reason === 'in' ? 'bzIn' : reason === 'out' ? 'bzTake' : 'bzAdjust')}: {item.name}</h2>
        <button type="button" className="btn-ghost text-sm" onClick={onClose}><Icon n="x" size={14} /> {t('bzCancel')}</button>
      </div>
      {reason === 'adjust' && <p className="mb-3 text-sm text-ink/70">{t('bzAdjustHelp')}</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={reason === 'adjust' ? t('bzRealNow') : `${t('bzAmount')}${item.unit ? ' (' + item.unit + ')' : ''}`}>
          <input className="inp tabular-nums" type="number" inputMode="decimal" min="0" step="any" autoFocus value={amt} onChange={(e) => { setAmt(e.target.value); setErr('') }} />
        </Field>
        {reason === 'out' && (
          <Field label={t('bzForJob')}>
            <select className="inp" value={proj} onChange={(e) => setProj(e.target.value)}>
              <option value="">—</option>
              {projects.map((x) => <option key={x.id} value={x.id}>{x.name || x.data?.name || x.id}</option>)}
            </select>
          </Field>
        )}
        <Field label={t('bzNote')}><input className="inp" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
      {err && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{err}</p>}
      <div className="mt-4"><button className="btn" disabled={saving}>{t('bzRegister')}</button></div>
    </form>
  )
}

// ---------------------------------------------------------------- Proveedores
const emptySup = (province = 'BC') => ({ name: '', province, city: '', phone: '', email: '', website: '', categories: '', notes: '' })
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : u ? 'https://' + u : '')

function SuppliersView({ app }) {
  const { t, lang, admin, biz } = app
  const [prov, setProv] = useState('')
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  const [open, setOpen] = useState('')   // proveedor con catálogo abierto
  const counts = countByProvince(biz.suppliers)
  const list = filterSuppliers(biz.suppliers, { province: prov, q })
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="inp max-w-[16rem]" aria-label={t('bzProvince')} value={prov} onChange={(e) => setProv(e.target.value)}>
          <option value="">{t('bzAllProv')} ({biz.suppliers.length})</option>
          {PROVINCES.map(([c]) => <option key={c} value={c}>{provName(c, lang)}{counts[c] ? ` (${counts[c]})` : ''}</option>)}
        </select>
        <input className="inp max-w-xs" type="search" placeholder={t('bzSearch')} aria-label={t('bzSearch')} value={q} onChange={(e) => setQ(e.target.value)} />
        {admin && <button className="btn ml-auto" onClick={() => setForm(emptySup(prov || 'BC'))}><Icon n="plus" size={16} /> {t('bzAddSup')}</button>}
      </div>
      {form && <SupplierForm form={form} setForm={setForm} app={app} onClose={() => setForm(null)} />}
      {!biz.suppliers.length ? <Empty icon="globe" title={t('bzEmptySup')}>{t('bzEmptySupHelp')}</Empty> : (
        <div className="space-y-3">
          {list.map((s) => (
            <section key={s.id} className="card !p-4">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-lg font-semibold text-deep">{s.name}</h3>
                  <p className="text-sm text-ink/75">{[s.city, provName(s.province, lang)].filter(Boolean).join(', ')}</p>
                  {s.categories && <p className="mt-1 text-sm text-ink/80">{s.categories}</p>}
                  {s.notes && <p className="mt-1 text-xs text-ink/65">{s.notes}</p>}
                  <p className="mt-2 flex flex-wrap gap-2 text-sm">
                    {s.phone && <a className="btn-ghost px-3 py-1 text-sm" href={'tel:' + s.phone.replace(/[^\d+]/g, '')}>{t('bzCall')}: {s.phone}</a>}
                    {s.email && <a className="btn-ghost px-3 py-1 text-sm" href={'mailto:' + s.email}>{t('bzMail')}</a>}
                    {s.website && <a className="btn-ghost px-3 py-1 text-sm" href={safeUrl(s.website)} target="_blank" rel="noopener noreferrer">{t('bzOpen')}</a>}
                  </p>
                </div>
                {admin && (
                  <div className="flex gap-1.5">
                    <button className="btn-ghost px-2.5 text-sm" onClick={() => setOpen(open === s.id ? '' : s.id)} aria-expanded={open === s.id}>{t('bzCatalog')} ({biz.items.filter((i) => i.supplier_id === s.id).length})</button>
                    <button className="btn-ghost px-2.5 text-sm" aria-label={`${t('bzEdit')}: ${s.name}`} onClick={() => setForm({ ...s })}>{t('bzEdit')}</button>
                    <button className="btn-ghost px-2 text-red-800" aria-label={`${t('bzDelete')}: ${s.name}`} onClick={async () => { if (await app.ask(t('bzDelSup'), t('bzDelete'))) biz.deleteSupplier(s.id) }}><Icon n="trash" size={16} /></button>
                  </div>
                )}
              </div>
              {admin && open === s.id && <Catalog s={s} app={app} />}
            </section>
          ))}
          {!list.length && <p className="text-sm text-ink/65">—</p>}
        </div>
      )}
      {!admin && biz.suppliers.length > 0 && <p className="text-xs text-ink/60">{t('bzOnlyAdminPrices')}</p>}
    </div>
  )
}

function SupplierForm({ form, setForm, app, onClose }) {
  const { t, lang, biz } = app
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const save = async () => { setSaving(true); const ok = await biz.saveSupplier(form); setSaving(false); if (ok) onClose() }
  return (
    <Card title={form.id ? t('bzEditSup') : t('bzAddSup')} action={<button className="btn-ghost text-sm" onClick={onClose}><Icon n="x" size={14} /> {t('bzCancel')}</button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('bzSupName')} className="sm:col-span-2"><input className="inp" maxLength={120} value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label={t('bzProvince')}>
          <select className="inp" value={form.province} onChange={(e) => set('province', e.target.value)}>
            {PROVINCES.map(([c]) => <option key={c} value={c}>{provName(c, lang)}</option>)}
          </select>
        </Field>
        <Field label={t('bzCity')}><input className="inp" maxLength={80} value={form.city || ''} onChange={(e) => set('city', e.target.value)} /></Field>
        <Field label={t('bzPhone')}><input className="inp" type="tel" maxLength={40} value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label={t('bzEmail')}><input className="inp" type="email" maxLength={120} value={form.email || ''} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label={t('bzWeb')}><input className="inp" maxLength={200} value={form.website || ''} onChange={(e) => set('website', e.target.value)} placeholder="ejemplo.ca" /></Field>
        <Field label={t('bzCats')}><input className="inp" maxLength={200} value={form.categories || ''} onChange={(e) => set('categories', e.target.value)} placeholder={t('bzCatsPh')} /></Field>
        <Field label={t('bzSupNotes')} className="sm:col-span-2"><textarea className="inp" rows={2} maxLength={500} value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>
      </div>
      <div className="mt-4"><button className="btn" disabled={saving} onClick={save}>{t('bzSave')}</button></div>
    </Card>
  )
}

function Catalog({ s, app }) {
  const { t, biz, money, toast } = app
  const mine = biz.items.filter((i) => i.supplier_id === s.id)
  const [prev, setPrev] = useState(null)   // { items, skipped, adds, upds, error }
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const onFile = async (f) => {
    if (!f) return
    setErr(''); setPrev(null)
    try {
      const r = catalogFromRows(await readTable(f))
      if (r.error) { setErr(r.error); return }
      const have = new Map(mine.map((i) => [norm(i.name) + '|' + norm(i.unit), i]))
      const adds = r.items.filter((n) => !have.has(norm(n.name) + '|' + norm(n.unit)))
      const upds = r.items.filter((n) => { const o = have.get(norm(n.name) + '|' + norm(n.unit)); return o && o.price_cents !== n.price_cents })
      setPrev({ ...r, adds, upds })
    } catch (e) { setErr(e.message || String(e)) }
  }
  const run = async () => {
    setBusy(true)
    const r = await biz.importCatalog(s.id, prev.items)
    setBusy(false)
    if (r) { toast(fill(t('bzImported'), { a: r.added, u: r.updated })); setPrev(null) }
  }
  const saveItem = async () => { const ok = await biz.saveItem(s.id, form); if (ok) setForm(null) }
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  return (
    <div className="mt-4 border-t border-ink/10 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="mr-auto font-semibold text-deep">{fill(t('bzCatalogOf'), { n: s.name })} · {fill(t('bzItems'), { n: mine.length })}</h4>
        <label className="btn-ghost cursor-pointer text-sm"><Icon n="upload" size={15} /> {t('bzUpload')}
          <input hidden type="file" accept=".csv,.xlsx,text/csv" onChange={(e) => { onFile(e.target.files[0]); e.target.value = '' }} />
        </label>
        <button className="btn-ghost text-sm" onClick={() => setForm({ name: '', unit: '', sku: '', price: '' })}><Icon n="plus" size={15} /> {t('bzAddCatItem')}</button>
      </div>
      <p className="mt-1 text-xs text-ink/65">{t('bzUploadHelp')}</p>
      {err && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{err}</p>}
      {prev && (
        <div className="mt-3 rounded-lg border border-ochre/60 bg-ochre/10 p-3 text-sm">
          <p className="font-semibold text-deep">{t('bzPreview')}: {fill(t('bzWillAdd'), { a: prev.adds.length, u: prev.upds.length, s: prev.skipped.length })}</p>
          {prev.skipped.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs text-ink/70">{prev.skipped.slice(0, 5).map((x) => <li key={x.line}>L{x.line} {x.label}: {x.why}</li>)}</ul>}
          {!prev.adds.length && !prev.upds.length && <p className="mt-1 text-ink/70">{t('bzNoChange')}</p>}
          <div className="mt-2 flex gap-2">
            <button className="btn text-sm" disabled={busy || (!prev.adds.length && !prev.upds.length)} onClick={run}>{t('bzImport')}</button>
            <button className="btn-ghost text-sm" onClick={() => setPrev(null)}>{t('bzCancel')}</button>
          </div>
        </div>
      )}
      {form && (
        <div className="mt-3 grid gap-3 rounded-lg bg-sand/60 p-3 sm:grid-cols-4">
          <Field label={t('bzItem')} className="sm:col-span-2"><input className="inp" maxLength={200} value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label={t('bzUnit')}><input className="inp" maxLength={30} value={form.unit || ''} onChange={(e) => set('unit', e.target.value)} /></Field>
          <Field label={t('bzPrice')}><input className="inp tabular-nums" type="number" inputMode="decimal" min="0" step="0.01" value={form.price} onChange={(e) => set('price', e.target.value)} /></Field>
          <div className="flex gap-2 sm:col-span-4"><button className="btn text-sm" onClick={saveItem}>{t('bzSave')}</button><button className="btn-ghost text-sm" onClick={() => setForm(null)}>{t('bzCancel')}</button></div>
        </div>
      )}
      {mine.length > 0 && (
        <div className="mt-3 max-h-72 overflow-auto rounded-lg border border-ink/10">
          <table className="w-full text-sm">
            <thead className="th"><tr><th>{t('bzItem')}</th><th>{t('bzUnit')}</th><th className="text-right">{t('bzPrice')}</th><th /></tr></thead>
            <tbody>
              {mine.map((i) => (
                <tr key={i.id} className="border-t border-ink/10">
                  <td className="td">{i.name}</td><td className="td text-ink/70">{i.unit}</td>
                  <td className="td text-right tabular-nums">{money(i.price_cents / 100)}</td>
                  <td className="td whitespace-nowrap text-right">
                    <button className="px-2 text-xs underline" onClick={() => setForm({ id: i.id, name: i.name, unit: i.unit || '', sku: i.sku || '', price: (i.price_cents / 100).toFixed(2) })}>{t('bzEdit')}</button>
                    <button className="px-2 text-red-800" aria-label={`${t('bzDelete')}: ${i.name}`} onClick={() => biz.deleteItem(i.id)}><Icon n="trash" size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Comparar precios
function CompareView({ app }) {
  const { t, lang, biz, money } = app
  const [prov, setProv] = useState('')
  const [q, setQ] = useState('')
  const rows = useMemo(() => comparePrices(biz.items, biz.suppliers, { province: prov, q }), [biz.items, biz.suppliers, prov, q])
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink/70">{t('bzCompareHelp')}</p>
      <div className="flex flex-wrap gap-2">
        <select className="inp max-w-[16rem]" aria-label={t('bzProvince')} value={prov} onChange={(e) => setProv(e.target.value)}>
          <option value="">{t('bzAllProv')}</option>
          {PROVINCES.map(([c]) => <option key={c} value={c}>{provName(c, lang)}</option>)}
        </select>
        <input className="inp max-w-xs" type="search" placeholder={t('bzSearch')} aria-label={t('bzSearch')} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!rows.length ? <Empty icon="table" title={t('bzNoCompare')} /> : (
        <div className="space-y-3">
          {rows.slice(0, 200).map((g) => (
            <section key={g.name + g.unit} className="card !p-4">
              <h3 className="font-semibold text-deep">{g.name}{g.unit ? <span className="ml-1 font-normal text-ink/65">/ {g.unit}</span> : null}
                {g.saving > 0 && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900">{fill(t('bzSaves'), { m: money(g.saving / 100) })}</span>}</h3>
              <ul className="mt-2 text-sm">
                {g.offers.map((o) => (
                  <li key={o.item.id} className="flex items-center gap-2 border-t border-ink/10 py-1.5">
                    <span className="min-w-0 flex-1">{o.supplier.name} <span className="text-ink/60">· {[o.supplier.city, o.supplier.province].filter(Boolean).join(', ')}</span></span>
                    {o.isBest && <span className="rounded-full bg-ochre/30 px-2 py-0.5 text-xs font-bold text-[#6b4308]">{t('bzBest')}</span>}
                    <span className="font-semibold tabular-nums">{money(o.price_cents / 100)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

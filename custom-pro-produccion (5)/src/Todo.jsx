import { useMemo, useState } from 'react'
import { useApp } from './ctx'
import { Card, Empty, Field, Icon } from './ui'
import {
  buyList, buyListText, collectionMessage, deliverByProject, deliverText, dueState, groupTasks, GROUPS,
  recvBalanceC, recvPaidC, recvState, recvSummary, reminderItems, todayStr,
} from './tasklogic'
import Schedule from './Schedule'
import { outsidePhase, phasesOf } from './bizlogic'
import { askNotify, notifyPerm, notifyOn, notifySupported, setNotifyOn } from './notify'

const KIND_ICON = { work: 'check', deliver: 'box', buy: 'file' }
const TONE = {
  overdue: 'bg-red-100 text-red-900', today: 'bg-ochre/25 text-[#6b4308]', soon: 'bg-amber-50 text-[#6b4308]',
  later: 'bg-sand text-ink/70', none: 'bg-sand text-ink/70', done: 'bg-emerald-50 text-emerald-900',
}
const emptyTask = (kind = 'work', project = null) => ({ kind, title: '', qty: '', unit: '', material_key: '', project_id: project?.id || '', project_name: project?.name || '', phase_id: '', due_date: '', assigned_to: '', notes: '' })
const emptyRecv = () => ({ client: '', contact: '', concept: '', project_id: '', project_name: '', amount: '', due_date: '', note: '' })

async function shareText(text, toast, t) {
  try {
    if (navigator.share) { await navigator.share({ text }); return }
    await navigator.clipboard.writeText(text); toast(t('copied'))
  } catch { /* cancelado */ }
}
const copyText = async (text, toast, t) => { try { await navigator.clipboard.writeText(text); toast(t('copied')) } catch { toast(text, 'err') } }

function DueBadge({ due, today, t }) {
  if (!due) return null
  const s = dueState(due, today)
  const label = s === 'overdue' ? t('tkOverdue') : s === 'today' ? t('tkToday') : due
  return <span className={'rounded-full px-2 py-0.5 text-xs font-semibold ' + TONE[s]}>{label}{s === 'overdue' ? ` · ${due}` : ''}</span>
}

export default function Todo() {
  const app = useApp()
  const { t, lang, admin, sess, projects, team, cat, todo, toast, prof, money } = app
  const [sub, setSub] = useState('all')
  const [form, setForm] = useState(null) // {id?, ...fields}
  const [fKind, setFKind] = useState('')
  const [fProj, setFProj] = useState('')
  const [mineOnly, setMineOnly] = useState(false)
  const [showDone, setShowDone] = useState(false)
  const today = todayStr()
  const me = sess?.user?.id
  const company = prof?.companies?.name || ''
  const nameOf = (id) => (id === me ? t('tkMe') : team.find((m) => m.id === id)?.full_name || team.find((m) => m.id === id)?.email || '—')

  if (todo.ready === null) return <p className="p-6 text-sm text-ink/70">…</p>
  if (todo.ready === false) return <Card title={t('tab_todo')}><p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-900">{t('tkNoTable')}</p></Card>

  const subs = [['all', t('tkAll')], ['buy', t('tkBuy')], ['deliver', t('tkDeliver')], ['sched', t('tkSchedule')], ...(admin ? [['recv', t('tkRecv')]] : [])]
  const rem = reminderItems(todo.tasks, todo.recv, me, admin, today)
  const openCount = (k) => todo.tasks.filter((x) => x.status !== 'done' && (k === 'all' || x.kind === k)).length

  return (
    <div className="space-y-4">
      <ReminderBar rem={rem} t={t} toast={toast} today={today} />
      <div role="tablist" aria-label={t('tab_todo')} className="flex flex-wrap gap-2">
        {subs.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={sub === k} onClick={() => { setSub(k); setForm(null) }}
            className={'rounded-full px-4 py-2 text-sm font-semibold ' + (sub === k ? 'bg-deep text-white' : 'bg-white text-deep ring-1 ring-ink/15')}>
            {label}{k !== 'recv' && openCount(k) > 0 ? <span className="ml-1.5 opacity-80">({openCount(k)})</span> : null}
            {k === 'recv' && (rem.rOver.length + rem.rToday.length) > 0 ? <span className="ml-1.5 rounded-full bg-red-600 px-1.5 text-xs text-white">{rem.rOver.length + rem.rToday.length}</span> : null}
          </button>
        ))}
      </div>

      {sub !== 'recv' && (
        form ? <TaskForm form={form} setForm={setForm} app={app} onClose={() => setForm(null)} />
          : <button className="btn" onClick={() => setForm(emptyTask(sub === 'buy' ? 'buy' : sub === 'deliver' ? 'deliver' : 'work'))}><Icon n="plus" size={16} /> {t('tkAdd')}</button>
      )}

      {sub === 'all' && (
        <Card title={t('tkAll')}>
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <label className="text-sm"><span className="lbl">{t('tkType')}</span>
              <select className="inp" value={fKind} onChange={(e) => setFKind(e.target.value)} aria-label={t('tkType')}>
                <option value="">{t('tkAnyType')}</option><option value="work">{t('tkKwork')}</option><option value="deliver">{t('tkKdeliver')}</option><option value="buy">{t('tkKbuy')}</option>
              </select></label>
            <label className="text-sm"><span className="lbl">{t('tkProject')}</span>
              <select className="inp" value={fProj} onChange={(e) => setFProj(e.target.value)} aria-label={t('tkProject')}>
                <option value="">{t('tkAnyProject')}</option>
                {[...new Set(todo.tasks.map((x) => x.project_name).filter(Boolean))].sort().map((n) => <option key={n} value={n}>{n}</option>)}
              </select></label>
            <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /> {t('tkMine')}</label>
            <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> {t('tkShowDone')}</label>
          </div>
          <TaskGroups tasks={todo.tasks.filter((x) => (!fKind || x.kind === fKind) && (!fProj || x.project_name === fProj) && (!mineOnly || x.assigned_to === me))}
            today={today} showDone={showDone} app={app} nameOf={nameOf} onEdit={(x) => setForm({ ...emptyTask(), ...x, qty: x.qty ?? '', due_date: x.due_date || '' })} />
        </Card>
      )}

      {sub === 'buy' && <BuyView app={app} today={today} company={company} nameOf={nameOf} onEdit={(x) => setForm({ ...emptyTask(), ...x, qty: x.qty ?? '' })} />}
      {sub === 'deliver' && <DeliverView app={app} today={today} company={company} nameOf={nameOf} onEdit={(x) => setForm({ ...emptyTask(), ...x, qty: x.qty ?? '' })} />}
      {sub === 'sched' && <Schedule today={today} onAddTask={(ph) => setForm({ ...emptyTask('work', projects.find((x) => x.id === ph.project_id)), phase_id: ph.id, due_date: ph.end_date })} />}
      {sub === 'recv' && admin && <RecvView app={app} today={today} company={company} />}
    </div>
  )
}

function ReminderBar({ rem, t, toast, today }) {
  const [perm, setPerm] = useState(notifyPerm())
  const [on, setOn] = useState(notifyOn())
  const toggle = async () => {
    if (on) { setNotifyOn(false); setOn(false); return }
    const p = perm === 'granted' ? 'granted' : await askNotify()
    setPerm(p)
    if (p === 'granted') { setNotifyOn(true); setOn(true); toast(t('tkNotifyOk')) } else toast(t('tkNotifyDenied'), 'err')
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-ink/10">
      <p className="text-sm" role="status">
        {rem.badge === 0 ? t('tkAllClear') : <>
          {rem.tOver.length > 0 && <b className="mr-3 text-red-800">{rem.tOver.length} {t('tkOverdueN')}</b>}
          {rem.tToday.length > 0 && <b className="mr-3 text-[#6b4308]">{rem.tToday.length} {t('tkTodayN')}</b>}
          {rem.rOver.length + rem.rToday.length > 0 && <b className="text-red-800">{rem.rOver.length + rem.rToday.length} {t('tkRecvDue')}</b>}
        </>}
      </p>
      {notifySupported() && (
        <button className="btn-ghost text-sm" onClick={toggle} aria-pressed={on} title={t('tkNotifyHelp')}>
          <Icon n="sparkle" size={14} /> {on ? t('tkNotifyOn') : t('tkNotifyOff')}
        </button>
      )}
    </div>
  )
}

function TaskForm({ form, setForm, app, onClose }) {
  const { t, lang, projects, team, cat, todo, sess, biz } = app
  const phaseOpts = phasesOf(biz.phases, form.project_id)
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const editing = !!form.id
  const pickProject = (id) => {
    const pr = projects.find((x) => x.id === id)
    setForm((f) => ({ ...f, project_id: id, phase_id: '', project_name: pr ? pr.name || pr.data?.name || '' : '' }))
  }
  const pickMat = (key) => {
    const m = cat.find((x) => x.key === key)
    if (!m) { set('material_key', ''); return }
    setForm((f) => ({ ...f, material_key: key, title: (lang === 'es' ? m.name_es : m.name_en || m.name_es) || key, unit: m.unit || f.unit }))
  }
  const save = async () => {
    setSaving(true)
    const ok = editing ? await todo.editTask(form.id, form) : await todo.addTask(form)
    setSaving(false)
    if (ok) onClose()
  }
  const matKind = form.kind !== 'work'
  return (
    <Card title={editing ? t('tkEdit') : t('tkAdd')} action={<button className="btn-ghost text-sm" onClick={onClose}><Icon n="x" size={14} /> {t('tkCancel')}</button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('tkType')}>
          <select className="inp" value={form.kind} onChange={(e) => set('kind', e.target.value)}>
            <option value="work">{t('tkKwork')}</option><option value="deliver">{t('tkKdeliver')}</option><option value="buy">{t('tkKbuy')}</option>
          </select>
        </Field>
        <Field label={t('tkProject')}>
          <select className="inp" value={form.project_id || ''} onChange={(e) => pickProject(e.target.value)}>
            <option value="">{t('tkGeneral')}</option>
            {projects.map((x) => <option key={x.id} value={x.id}>{x.name || x.data?.name || x.id}</option>)}
          </select>
        </Field>
        {phaseOpts.length > 0 && (
          <Field label={t('tkPhase')}>
            <select className="inp" value={form.phase_id || ''} onChange={(e) => set('phase_id', e.target.value)}>
              <option value="">{t('tkNoPhase')}</option>
              {phaseOpts.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.start_date} → {p.end_date})</option>)}
            </select>
            {outsidePhase(form, phaseOpts.find((p) => p.id === form.phase_id)) && <span className="mt-1 block text-xs text-[#6b4308]">⚠ {t('tkPhaseOutside')}</span>}
          </Field>
        )}
        {matKind && (
          <Field label={t('tkMaterial')} className="sm:col-span-2">
            <select className="inp" value={form.material_key || ''} onChange={(e) => pickMat(e.target.value)}>
              <option value="">{t('tkOtherMat')}</option>
              {cat.map((m) => <option key={m.key} value={m.key}>{lang === 'es' ? m.name_es : m.name_en || m.name_es}</option>)}
            </select>
          </Field>
        )}
        <Field label={form.kind === 'work' ? t('tkWhat') : t('tkMatName')} className="sm:col-span-2">
          <input className="inp" maxLength={200} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder={form.kind === 'work' ? t('tkWhatPh') : t('tkMatPh')} />
        </Field>
        {matKind && <>
          <Field label={t('tkQty')}><input className="inp tabular-nums" type="number" inputMode="decimal" min="0" step="any" value={form.qty} onChange={(e) => set('qty', e.target.value)} /></Field>
          <Field label={t('tkUnit')}><input className="inp" maxLength={30} value={form.unit || ''} onChange={(e) => set('unit', e.target.value)} placeholder="pz, hoja, m…" /></Field>
        </>}
        <Field label={t('tkDue')}><input className="inp" type="date" value={form.due_date || ''} onChange={(e) => set('due_date', e.target.value)} /></Field>
        <Field label={t('tkAssign')}>
          <select className="inp" value={form.assigned_to || ''} onChange={(e) => set('assigned_to', e.target.value)}>
            <option value="">{t('tkWholeTeam')}</option>
            {team.map((m) => <option key={m.id} value={m.id}>{m.id === sess?.user?.id ? t('tkMe') : m.full_name || m.email}</option>)}
          </select>
        </Field>
        <Field label={t('tkNotes')} className="sm:col-span-2"><textarea className="inp" rows={2} maxLength={1000} value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>
      </div>
      <div className="mt-4 flex gap-2"><button className="btn" onClick={save} disabled={saving}>{t('tkSave')}</button></div>
    </Card>
  )
}

function TaskRow({ x, today, app, nameOf, onEdit }) {
  const { t, todo, sess, admin, team } = app
  const done = x.status === 'done'
  const canDel = admin || x.created_by === sess?.user?.id
  return (
    <li className="flex items-start gap-3 border-b border-ink/10 py-2.5 last:border-0">
      <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[#1f6b4f]" checked={done} onChange={(e) => todo.setDone(x.id, e.target.checked)}
        aria-label={`${done ? t('tkReopen') : t('tkComplete')}: ${x.title}`} />
      <div className="min-w-0 flex-1">
        <p className={'font-semibold ' + (done ? 'text-ink/60 line-through' : 'text-deep')}>
          <Icon n={KIND_ICON[x.kind]} size={14} /> {x.title}
          {x.qty ? <span className="ml-1 font-normal tabular-nums text-ink/75">— {x.qty}{x.unit ? ' ' + x.unit : ''}</span> : null}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink/70">
          <span className="rounded bg-sand px-1.5 py-0.5">{t('tkK' + x.kind)}</span>
          {x.project_name && <span>📍 {x.project_name}</span>}
          {x.phase_id && app.biz.phases.find((p) => p.id === x.phase_id) && <span className="rounded bg-blueprint/10 px-1.5 py-0.5 text-blueprint">{app.biz.phases.find((p) => p.id === x.phase_id).name}</span>}
          <span>👤 {x.assigned_to ? nameOf(x.assigned_to) : t('tkWholeTeam')}</span>
          {!done && <DueBadge due={x.due_date} today={today} t={t} />}
          {done && x.done_by && <span>✓ {t('tkDoneBy')} {nameOf(x.done_by)}</span>}
        </p>
        {x.notes && <p className="mt-1 text-sm text-ink/75">{x.notes}</p>}
      </div>
      {!done && <button className="btn-ghost shrink-0 px-2 text-xs" onClick={() => onEdit(x)} aria-label={`${t('tkEdit')}: ${x.title}`}>{t('tkEdit')}</button>}
      {canDel && <button className="btn-ghost shrink-0 px-2 text-red-800" onClick={async () => { if (await app.ask(t('tkDelConfirm'), t('tkDelete'))) todo.deleteTask(x.id) }} aria-label={`${t('tkDelete')}: ${x.title}`}><Icon n="trash" size={16} /></button>}
    </li>
  )
}

function TaskGroups({ tasks, today, showDone, app, nameOf, onEdit }) {
  const { t } = app
  const g = useMemo(() => groupTasks(tasks, today), [tasks, today])
  const labels = { overdue: t('tkGOverdue'), today: t('tkGToday'), soon: t('tkGSoon'), later: t('tkGLater'), none: t('tkGNone'), done: t('tkGDone') }
  const shown = GROUPS.filter((k) => (k !== 'done' || showDone) && g[k].length)
  if (!shown.length) return <Empty icon="check" title={t('tkEmpty')}>{t('tkEmptyHelp')}</Empty>
  return (
    <div className="space-y-4">
      {shown.map((k) => (
        <section key={k} aria-label={labels[k]}>
          <h3 className={'mb-1 inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ' + TONE[k]}>{labels[k]} · {g[k].length}</h3>
          <ul>{g[k].map((x) => <TaskRow key={x.id} x={x} today={today} app={app} nameOf={nameOf} onEdit={onEdit} />)}</ul>
        </section>
      ))}
    </div>
  )
}

function BuyView({ app, today, company, nameOf, onEdit }) {
  const { t, lang, todo, toast } = app
  const list = buyList(todo.tasks)
  const text = buyListText(list, lang, company)
  const open = todo.tasks.filter((x) => x.kind === 'buy' && x.status !== 'done')
  const done = todo.tasks.filter((x) => x.kind === 'buy' && x.status === 'done').slice(0, 10)
  return (
    <>
      <Card title={t('tkShopList')} action={list.length > 0 && (
        <div className="flex gap-2">
          <button className="btn-ghost text-sm" onClick={() => copyText(text, toast, t)}><Icon n="copy" size={14} /> {t('copy')}</button>
          <button className="btn-ghost text-sm" onClick={() => shareText(text, toast, t)}><Icon n="globe" size={14} /> {t('tkShare')}</button>
        </div>)}>
        {!list.length ? <Empty icon="file" title={t('tkNoBuy')}>{t('tkNoBuyHelp')}</Empty> : (
          <ul>
            {list.map((r) => (
              <li key={r.key} className="flex items-start gap-3 border-b border-ink/10 py-2.5 last:border-0">
                <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[#1f6b4f]" checked={false} onChange={() => todo.setDoneMany(r.ids, true)} aria-label={`${t('tkBought')}: ${r.title}`} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-deep">{r.title} <span className="font-normal tabular-nums text-ink/75">— {r.qty}{r.unit ? ' ' + r.unit : ''}</span></p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink/70">
                    {r.projects.length > 0 && <span>📍 {r.projects.join(', ')}</span>}
                    {r.ids.length > 1 && <span>{r.ids.length} {t('tkRequests')}</span>}
                    <DueBadge due={r.due} today={today} t={t} />
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {list.length > 0 && <p className="mt-3 text-xs text-ink/70">{t('tkBoughtHelp')}</p>}
      </Card>
      {open.length > 0 && <Card title={t('tkRequestsTitle')}><ul>{open.map((x) => <TaskRow key={x.id} x={x} today={today} app={app} nameOf={nameOf} onEdit={onEdit} />)}</ul></Card>}
      {done.length > 0 && <Card title={t('tkRecentBought')}><ul>{done.map((x) => <TaskRow key={x.id} x={x} today={today} app={app} nameOf={nameOf} onEdit={onEdit} />)}</ul></Card>}
    </>
  )
}

function DeliverView({ app, today, company, nameOf, onEdit }) {
  const { t, lang, todo, toast } = app
  const groups = deliverByProject(todo.tasks)
  const text = deliverText(groups, lang, company)
  return (
    <>
      {groups.length > 0 && (
        <div className="flex gap-2">
          <button className="btn-ghost text-sm" onClick={() => copyText(text, toast, t)}><Icon n="copy" size={14} /> {t('copy')}</button>
          <button className="btn-ghost text-sm" onClick={() => shareText(text, toast, t)}><Icon n="globe" size={14} /> {t('tkShare')}</button>
        </div>
      )}
      {!groups.length ? <Empty icon="box" title={t('tkNoDeliver')}>{t('tkNoDeliverHelp')}</Empty>
        : groups.map((g) => (
          <Card key={g.project || '-'} title={'📍 ' + (g.project || t('tkNoJob'))}>
            <ul>{g.items.map((x) => <TaskRow key={x.id} x={x} today={today} app={app} nameOf={nameOf} onEdit={onEdit} />)}</ul>
          </Card>
        ))}
    </>
  )
}

function RecvView({ app, today, company }) {
  const { t, lang, todo, projects, toast, money } = app
  const [form, setForm] = useState(null)
  const [payFor, setPayFor] = useState(null)
  const [pay, setPay] = useState({ amount: '', date: today, note: '' })
  const [msgFor, setMsgFor] = useState(null)
  const [showPaid, setShowPaid] = useState(false)
  const sum = recvSummary(todo.recv, today)
  const rows = todo.recv.filter((r) => showPaid || recvState(r, today) !== 'paid')
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const saveForm = async () => { const ok = form.id ? await todo.editRecv(form.id, form) : await todo.addRecv(form); if (ok) setForm(null) }
  const savePay = async () => { if (await todo.addPayment(payFor, pay)) { setPayFor(null); setPay({ amount: '', date: today, note: '' }) } }
  const stateLabel = { paid: t('tkPaid'), overdue: t('tkOverdue'), today: t('tkToday'), pending: t('tkPending') }
  const stateTone = { paid: TONE.done, overdue: TONE.overdue, today: TONE.today, pending: TONE.later }
  const link = (r, text) => {
    const c = (r.contact || '').trim()
    if (c.includes('@')) return `mailto:${c}?subject=${encodeURIComponent(t('tkMailSubject'))}&body=${encodeURIComponent(text)}`
    const digits = c.replace(/\D/g, '')
    return digits.length >= 10 ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`
  }
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-white p-3 ring-1 ring-ink/10"><p className="text-xs text-ink/70">{t('tkOutstanding')}</p><p className="font-display text-xl font-semibold tabular-nums">{money(sum.outstanding)}</p></div>
        <div className="rounded-xl bg-white p-3 ring-1 ring-ink/10"><p className="text-xs text-ink/70">{t('tkOverdueTotal')}</p><p className={'font-display text-xl font-semibold tabular-nums ' + (sum.overdue > 0 ? 'text-red-800' : '')}>{money(sum.overdue)}</p></div>
        <div className="rounded-xl bg-white p-3 ring-1 ring-ink/10"><p className="text-xs text-ink/70">{t('tkCollected')}</p><p className="font-display text-xl font-semibold tabular-nums text-emerald-800">{money(sum.collected)}</p></div>
      </div>

      {form ? (
        <Card title={form.id ? t('tkEdit') : t('tkAddRecv')} action={<button className="btn-ghost text-sm" onClick={() => setForm(null)}><Icon n="x" size={14} /> {t('tkCancel')}</button>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('tkClient')}><input className="inp" maxLength={200} value={form.client} onChange={(e) => setF('client', e.target.value)} /></Field>
            <Field label={t('tkContact')} hint={t('tkContactHint')}><input className="inp" maxLength={200} value={form.contact || ''} onChange={(e) => setF('contact', e.target.value)} /></Field>
            <Field label={t('tkProject')}>
              <select className="inp" value={form.project_id || ''} onChange={(e) => { const pr = projects.find((x) => x.id === e.target.value); setForm((f) => ({ ...f, project_id: e.target.value, project_name: pr ? pr.name || pr.data?.name || '' : '', client: f.client || pr?.data?.client || '' })) }}>
                <option value="">{t('tkGeneral')}</option>{projects.map((x) => <option key={x.id} value={x.id}>{x.name || x.data?.name || x.id}</option>)}
              </select>
            </Field>
            <Field label={t('tkConcept')}><input className="inp" maxLength={200} value={form.concept || ''} onChange={(e) => setF('concept', e.target.value)} placeholder={t('tkConceptPh')} /></Field>
            <Field label={t('tkAmount')}><input className="inp tabular-nums" type="number" inputMode="decimal" min="0" step="0.01" value={form.amount} onChange={(e) => setF('amount', e.target.value)} /></Field>
            <Field label={t('tkDue')}><input className="inp" type="date" value={form.due_date || ''} onChange={(e) => setF('due_date', e.target.value)} /></Field>
          </div>
          <div className="mt-4"><button className="btn" onClick={saveForm}>{t('tkSave')}</button></div>
        </Card>
      ) : <button className="btn" onClick={() => setForm(emptyRecv())}><Icon n="plus" size={16} /> {t('tkAddRecv')}</button>}

      <Card title={t('tkRecv')} action={<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showPaid} onChange={(e) => setShowPaid(e.target.checked)} /> {t('tkShowPaid')}</label>}>
        {!rows.length ? <Empty icon="file" title={t('tkNoRecv')}>{t('tkNoRecvHelp')}</Empty> : (
          <ul>
            {rows.map((r) => {
              const st = recvState(r, today), bal = recvBalanceC(r) / 100, paid = recvPaidC(r) / 100
              const text = collectionMessage(r, lang, company, today)
              return (
                <li key={r.id} className="border-b border-ink/10 py-3 last:border-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-deep">{r.client} <span className={'ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ' + stateTone[st]}>{stateLabel[st]}</span></p>
                      <p className="text-xs text-ink/70">{[r.project_name && '📍 ' + r.project_name, r.concept, r.due_date && t('tkDue') + ': ' + r.due_date].filter(Boolean).join(' · ')}</p>
                    </div>
                    <div className="text-right text-sm tabular-nums">
                      <p className="font-display text-lg font-semibold">{money(bal)}</p>
                      <p className="text-xs text-ink/70">{money(paid)} / {money(r.amount)}</p>
                    </div>
                  </div>
                  {Array.isArray(r.payments) && r.payments.length > 0 && (
                    <ul className="mt-1 text-xs text-ink/70">{r.payments.map((p, i) => <li key={i}>✓ {p.date} — {money(p.amount)}{p.note ? ' · ' + p.note : ''}</li>)}</ul>
                  )}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {st !== 'paid' && <button className="btn-ghost text-sm" onClick={() => { setPayFor(payFor === r.id ? null : r.id); setPay({ amount: String(bal), date: today, note: '' }) }}>{t('tkRegPay')}</button>}
                    {st !== 'paid' && <button className="btn-ghost text-sm" onClick={() => setMsgFor(msgFor === r.id ? null : r.id)}>{t('tkRemind')}</button>}
                    <button className="btn-ghost text-sm" onClick={() => setForm({ ...r, amount: r.amount })}>{t('tkEdit')}</button>
                    <button className="btn-ghost px-2 text-red-800" aria-label={`${t('tkDelete')}: ${r.client}`} onClick={async () => { if (await app.ask(t('tkDelConfirm'), t('tkDelete'))) todo.deleteRecv(r.id) }}><Icon n="trash" size={16} /></button>
                  </div>
                  {payFor === r.id && (
                    <div className="mt-2 grid gap-2 rounded-lg bg-sand p-3 sm:grid-cols-4">
                      <Field label={t('tkAmount')}><input className="inp tabular-nums" type="number" min="0" step="0.01" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></Field>
                      <Field label={t('tkDate')}><input className="inp" type="date" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></Field>
                      <Field label={t('tkNotes')}><input className="inp" maxLength={200} value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} /></Field>
                      <div className="flex items-end"><button className="btn w-full" onClick={savePay}>{t('tkSave')}</button></div>
                    </div>
                  )}
                  {msgFor === r.id && (
                    <div className="mt-2 rounded-lg bg-sand p-3">
                      <textarea className="inp text-sm" rows={6} readOnly value={text} aria-label={t('tkRemind')} />
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button className="btn-ghost text-sm" onClick={() => copyText(text, toast, t)}><Icon n="copy" size={14} /> {t('copy')}</button>
                        <a className="btn-ghost text-sm" href={link(r, text)} target="_blank" rel="noreferrer">{(r.contact || '').includes('@') ? t('tkSendMail') : t('tkSendWa')}</a>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </>
  )
}

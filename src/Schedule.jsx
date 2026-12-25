import { useEffect, useMemo, useState } from 'react'
import { useApp } from './ctx'
import { Card, Empty, Field, Icon } from './ui'
import { outsidePhase, phaseProgress, phaseStatus, phasesOf, timeline, validPhase } from './bizlogic'
import { dueState } from './tasklogic'

const BAR = { done: 'bg-emerald-600', late: 'bg-red-600', active: 'bg-ochre', upcoming: 'bg-steel/60' }
const PILL = { done: 'bg-emerald-50 text-emerald-900', late: 'bg-red-100 text-red-900', active: 'bg-ochre/30 text-[#6b4308]', upcoming: 'bg-sand text-ink/70' }
const KEY = { done: 'scDone', late: 'scLate', active: 'scActive', upcoming: 'scUpcoming' }
const fill = (s, o) => Object.entries(o).reduce((a, [k, v]) => a.replace(`{${k}}`, v), s)
const pname = (p) => p?.name || p?.data?.name || p?.id || ''

export default function Schedule({ today, onAddTask }) {
  const app = useApp()
  const { t, admin, projects, biz, todo } = app
  const [pid, setPid] = useState('')
  const [form, setForm] = useState(null)
  const proj = projects.find((x) => x.id === pid)
  useEffect(() => {
    if (!projects.length) return
    if (!projects.some((x) => x.id === pid)) {
      const withPh = projects.find((x) => biz.phases.some((p) => p.project_id === x.id))
      setPid((withPh || projects[0]).id)
    }
  }, [projects, pid, biz.phases])

  const phases = useMemo(() => phasesOf(biz.phases, pid), [biz.phases, pid])
  const tasks = useMemo(() => todo.tasks.filter((k) => k.project_id === pid), [todo.tasks, pid])
  const tl = useMemo(() => timeline(phases, today), [phases, today])
  const loose = tasks.filter((k) => !k.phase_id && k.status !== 'done')

  if (biz.ready.phases === false) return <Card><p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-900">{t('bzNoTable')}</p></Card>
  if (!projects.length) return <Empty icon="folder" title={t('scPickProject')}>{t('scNoProjects')}</Empty>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="inp max-w-xs" aria-label={t('scPickProject')} value={pid} onChange={(e) => { setPid(e.target.value); setForm(null) }}>
          {projects.map((x) => <option key={x.id} value={x.id}>{pname(x)}</option>)}
        </select>
        {admin ? <button className="btn ml-auto" onClick={() => setForm({ project_id: pid, name: '', start_date: today, end_date: today })}><Icon n="plus" size={16} /> {t('scAddPhase')}</button>
          : <span className="ml-auto text-xs text-ink/60">{t('scOnlyAdmin')}</span>}
      </div>

      {form && <PhaseForm form={form} setForm={setForm} app={app} onClose={() => setForm(null)} />}

      {!phases.length ? <Empty icon="table" title={t('scEmpty')}>{t('scEmptyHelp')}</Empty> : (
        <>
          <Card className="!p-4">
            <div className="relative" role="img" aria-label={t('tkSchedule') + ' ' + pname(proj)}>
              {tl.todayPct != null && (
                <div className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-red-600" style={{ left: `calc(9rem + (100% - 9rem) * ${tl.todayPct / 100})` }}>
                  <span className="absolute -top-1 -translate-x-1/2 rounded bg-red-600 px-1 text-[10px] font-bold text-white">{t('scToday')}</span>
                </div>
              )}
              <ul className="space-y-1.5 pt-4">
                {tl.bars.map(({ phase, left, width }) => {
                  const st = phaseStatus(phase, tasks, today)
                  return (
                    <li key={phase.id} className="flex items-center gap-2">
                      <span className="w-36 shrink-0 truncate text-sm font-medium text-deep" title={phase.name}>{phase.name}</span>
                      <div className="relative h-6 flex-1 rounded bg-sand">
                        <div className={'absolute top-0 h-6 rounded ' + BAR[st]} style={{ left: left + '%', width: width + '%' }} />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </Card>

          <div className="space-y-3">
            {phases.map((ph) => {
              const st = phaseStatus(ph, tasks, today), pr = phaseProgress(ph, tasks)
              const mine = tasks.filter((k) => k.phase_id === ph.id).sort((a, b) => (a.status === 'done') - (b.status === 'done') || String(a.due_date || '9').localeCompare(String(b.due_date || '9')))
              return (
                <section key={ph.id} className="card !p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="mr-1 font-display text-lg font-semibold text-deep">{ph.name}</h3>
                    <span className={'rounded-full px-2 py-0.5 text-xs font-semibold ' + PILL[st]}>{t(KEY[st])}</span>
                    <span className="text-sm tabular-nums text-ink/70">{ph.start_date} → {ph.end_date}</span>
                    <div className="ml-auto flex gap-1.5">
                      <button className="btn-ghost px-2.5 text-sm" onClick={() => onAddTask(ph)}><Icon n="plus" size={14} /> {t('scAddTask')}</button>
                      {admin && <>
                        <button className="btn-ghost px-2.5 text-sm" aria-label={`${t('bzEdit')}: ${ph.name}`} onClick={() => setForm({ ...ph })}>{t('bzEdit')}</button>
                        <button className="btn-ghost px-2 text-red-800" aria-label={`${t('bzDelete')}: ${ph.name}`} onClick={async () => { if (await app.ask(t('scDelPhase'), t('bzDelete'))) biz.deletePhase(ph.id) }}><Icon n="trash" size={16} /></button>
                      </>}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand" role="progressbar" aria-valuenow={pr.pct} aria-valuemin={0} aria-valuemax={100}><div className="h-2 rounded-full bg-emerald-600" style={{ width: pr.pct + '%' }} /></div>
                    <span className="text-xs tabular-nums text-ink/70">{pr.total ? fill(t('scTasks'), { d: pr.done, n: pr.total }) + ` · ${pr.pct}%` : t('scNoTasks')}</span>
                  </div>
                  {mine.length > 0 && (
                    <ul className="mt-2">
                      {mine.map((k) => {
                        const done = k.status === 'done'
                        return (
                          <li key={k.id} className="flex items-center gap-2 border-t border-ink/10 py-1.5 text-sm">
                            <input type="checkbox" className="h-5 w-5 accent-[#1f6b4f]" checked={done} onChange={(e) => todo.setDone(k.id, e.target.checked)} aria-label={k.title} />
                            <span className={'min-w-0 flex-1 ' + (done ? 'text-ink/60 line-through' : 'text-deep')}>{k.title}</span>
                            {!done && k.due_date && <span className={'text-xs tabular-nums ' + (dueState(k.due_date, today) === 'overdue' ? 'font-semibold text-red-800' : 'text-ink/65')}>{k.due_date}</span>}
                            {!done && outsidePhase(k, ph) && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-xs text-[#6b4308]" title={t('tkPhaseOutside')}>⚠ {t('tkPhaseOutside')}</span>}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>
              )
            })}
          </div>
        </>
      )}

      {loose.length > 0 && phases.length > 0 && (
        <Card title={t('scUnphased')}>
          <ul>
            {loose.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center gap-2 border-b border-ink/10 py-1.5 text-sm last:border-0">
                <span className="min-w-0 flex-1 text-deep">{k.title}</span>
                <select className="inp max-w-[12rem] !py-1 text-sm" aria-label={`${t('tkPhase')}: ${k.title}`} value="" onChange={(e) => e.target.value && todo.editTask(k.id, { ...k, qty: k.qty ?? '', phase_id: e.target.value })}>
                  <option value="">{t('tkPhase')}…</option>
                  {phases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function PhaseForm({ form, setForm, app, onClose }) {
  const { t, biz } = app
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k, v) => { setErr(''); setForm((f) => ({ ...f, [k]: v })) }
  const save = async () => {
    const bad = validPhase(form)
    if (bad) { setErr(bad); return }
    setSaving(true); const ok = await biz.savePhase(form); setSaving(false); if (ok) onClose()
  }
  return (
    <Card title={form.id ? t('scEditPhase') : t('scAddPhase')} action={<button className="btn-ghost text-sm" onClick={onClose}><Icon n="x" size={14} /> {t('bzCancel')}</button>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('scPhaseName')} className="sm:col-span-3"><input className="inp" maxLength={100} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder={t('scPhasePh')} /></Field>
        <Field label={t('scStart')}><input className="inp" type="date" value={form.start_date} onChange={(e) => set('start_date', e.target.value)} /></Field>
        <Field label={t('scEnd')}><input className="inp" type="date" value={form.end_date} min={form.start_date} onChange={(e) => set('end_date', e.target.value)} /></Field>
      </div>
      {err && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{err}</p>}
      <div className="mt-4"><button className="btn" disabled={saving} onClick={save}>{t('bzSave')}</button></div>
    </Card>
  )
}

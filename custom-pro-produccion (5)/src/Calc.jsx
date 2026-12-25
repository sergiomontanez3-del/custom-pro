import { useApp } from './ctx'
import { JOB_TYPES, ORDER, SEED, STAGES, STAGE_COLORS, STATUS } from './data'
import { activeStages } from './lib'
import { Card, Field, Icon, NumField } from './ui'

export default function Calc() {
  const { t, lang, p, setP, admin, tt, lines, money, cat, seed, setTab, saveProject, newProject, exportBackup, importBackup, pid } = useApp()
  const L = lang === 'es' ? 0 : 1
  const text = (k) => (e) => setP({ ...p, [k]: e.target.value })
  const noCatalog = admin && !cat.length
  const missing = admin && cat.length > 0 && SEED.some(([k]) => !cat.some((m) => m.key === k))
  const on = activeStages(p)

  const setType = (type) => setP({ ...p, type, stages: null })
  const toggleStage = (i) => {
    const next = new Set(on)
    next.has(i) ? next.delete(i) : next.add(i)
    setP({ ...p, stages: [...next] })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-deep">{p.name || t('newProject')}</h1>
          <p className="text-sm text-ink/60">{pid ? t('cloudSaved') : t('localDraft')}</p>
        </div>
        <button className="btn-ghost" onClick={newProject}><Icon n="plus" size={17} />{t('newProject')}</button>
      </div>

      {!pid && (
        <div role="note" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ochre/40 bg-ochre/10 p-4">
          <p className="max-w-2xl text-sm"><b>{t('localWarnT')}</b> {t('localWarn')}</p>
          <div className="flex flex-wrap gap-2">
            {admin && <button className="btn-ochre" onClick={saveProject}><Icon n="cloud" size={17} />{t('save')}</button>}
            <button className="btn-ghost" onClick={exportBackup}><Icon n="download" size={17} />{t('backup')}</button>
          </div>
        </div>
      )}

      {(noCatalog || missing) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ochre/40 bg-ochre/10 p-4">
          <p className="max-w-xl text-sm"><b>{t(noCatalog ? 'noCatalogT' : 'catalogOutdatedT')}</b> {t(noCatalog ? 'noCatalog' : 'catalogOutdated')}</p>
          <button className="btn-ochre" onClick={seed}>{t(noCatalog ? 'seed' : 'seedMissing')}</button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card title={t('projectData')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('projName')}><input className="inp" value={p.name} onChange={text('name')} /></Field>
              <Field label={t('client')}><input className="inp" value={p.client} onChange={text('client')} /></Field>
              <Field label={t('address')} className="sm:col-span-2"><input className="inp" value={p.address} onChange={text('address')} /></Field>
              <Field label={t('jobType')}>
                <select className="inp" value={p.type} onChange={(e) => setType(e.target.value)}>
                  {Object.entries(JOB_TYPES).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}
                </select>
              </Field>
              <Field label={t('status')}>
                <select className="inp" value={p.status} onChange={text('status')}>{STATUS.map((s) => <option key={s} value={s}>{t('st_' + s)}</option>)}</select>
              </Field>
            </div>
            <div className="mt-4">
              <p className="lbl">{t('stagesIncluded')}</p>
              <div className="flex flex-wrap gap-1.5">
                {ORDER.map((i) => (
                  <button key={i} type="button" onClick={() => toggleStage(i)} aria-pressed={on.has(i)}
                    className={'rounded-full border px-3 py-1 text-xs font-semibold transition ' + (on.has(i) ? 'border-pine bg-pine text-white' : 'border-ink/20 bg-white text-ink/70 hover:bg-ink/5')}>
                    <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-[-1px] ring-1 ring-white/70" style={{ background: STAGE_COLORS[i] }} aria-hidden="true" />{STAGES[i][L]}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          <Card title={t('measures')} action={<button className="text-sm font-medium text-pine underline underline-offset-2" onClick={() => setTab('plans')}>{t('measureFromPlan')}</button>}>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <NumField k="Lext" label={t('wallExt')} hint={t('wallExtH')} />
              <NumField k="Lint" label={t('wallInt')} hint={t('wallIntH')} />
              <NumField k="A" label={t('area')} hint={t('areaH')} />
              <NumField k="floors" label={t('floors')} />
              <NumField k="H" label={t('height')} />
              <NumField k="sp" label={t('spacing')} hint={t('spacingH')} />
              <NumField k="w" label={t('waste')} hint={t('wasteH')} />
            </div>
          </Card>

          <Card title={t('openingsT')}>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <NumField k="nWin" label={t('nWin')} step="1" />
              <NumField k="nDE" label={t('nDE')} step="1" />
              <NumField k="nDI" label={t('nDI')} step="1" />
              <NumField k="open" label={t('openings')} hint={t('openingsH')} />
            </div>
            {p.detailedOpenings && <p className="mt-3 rounded-lg bg-pine/8 px-3 py-2 text-xs text-deep">{t('detailedNote')}</p>}
          </Card>

          <Card title={t('roofT')}>
            <div className="grid grid-cols-2 gap-3">
              <NumField k="pitch" label={t('pitch')} hint={t('pitchH')} />
              <NumField k="span" label={t('span')} hint={t('spanH')} />
            </div>
          </Card>

          <Card title={t('saveShare')}>
            <div className="flex flex-wrap gap-2">
              {admin && <button className="btn" onClick={saveProject}><Icon n="cloud" size={17} />{t('save')}</button>}
              <button className="btn-ghost" onClick={exportBackup}><Icon n="download" size={17} />{t('backup')}</button>
              <label className="btn-ghost cursor-pointer"><Icon n="upload" size={17} />{t('restore')}
                <input hidden type="file" accept=".json,application/json" onChange={(e) => { importBackup(e.target.files[0]); e.target.value = '' }} />
              </label>
            </div>
            {!admin && <p className="mt-2 text-xs text-ink/70">{t('opCantSave')}</p>}
          </Card>
        </div>

        {/* ---------- Resumen ---------- */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="card overflow-hidden !border-t-0 !p-0">
            <div className="hazard h-2" aria-hidden="true" />
            <div className="bg-deep px-5 py-4 text-white">
              <p className="text-xs uppercase tracking-[.16em] text-white/60">{admin ? t('grand') : t('materialsList')}</p>
              <p className="mt-1 font-display text-3xl font-semibold tabular-nums">{admin ? money(tt.total) : `${lines.length} ${t('lines')}`}</p>
              <p className="mt-0.5 text-xs text-white/60">{p.prov} · {p.Lext + p.Lint} ft · {p.A} sq ft · {JOB_TYPES[p.type]?.[lang]}</p>
            </div>
            <div className="space-y-1.5 px-5 py-4 text-sm">
              {admin ? (
                <>
                  <Row l={t('sub')} v={money(tt.mat)} />
                  <Row l={`${t('labor')} ${p.labor}%`} v={money(tt.labor)} />
                  {tt.cont > 0 && <Row l={`${t('cont')} ${p.cont}%`} v={money(tt.cont)} />}
                  <Row l={`${t('margin')} ${p.margin}%`} v={money(tt.margin)} />
                  <Row l={`${t('tax')} (${p.gst + p.pst}%)`} v={money(tt.tax)} />
                  <hr className="my-2 border-ink/10" />
                  {ORDER.map((i) => tt.stage[i] > 0 && <Row key={i} l={<><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-[-1px]" style={{ background: STAGE_COLORS[i] }} aria-hidden="true" />{STAGES[i][L]}</>} v={money(tt.stage[i])} muted />)}
                </>
              ) : (
                ORDER.map((i) => { const n = lines.filter((l) => l.stage === i).length; return n > 0 && <Row key={i} l={STAGES[i][L]} v={`${n} ${t('lines')}`} /> })
              )}
            </div>
            <div className="border-t border-ink/10 p-4">
              <button className="btn w-full" onClick={() => setTab('mat')}>{t('seeMaterials')}<Icon n="arrow" size={17} /></button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

const Row = ({ l, v, muted }) => (
  <div className={'flex justify-between gap-3 ' + (muted ? 'text-ink/70' : '')}>
    <span>{l}</span><span className="tabular-nums font-medium">{v}</span>
  </div>
)

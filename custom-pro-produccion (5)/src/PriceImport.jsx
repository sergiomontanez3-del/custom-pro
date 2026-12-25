import { useRef, useState } from 'react'
import { useApp } from './ctx'
import { ORDER, STAGES } from './data'
import { Card, Icon } from './ui'
import { buildUpserts, catalogRows, matchRows, readTable } from './pricelist'
import { buildXlsx } from './xlsx'
import { download, toCSV } from './lib'

// Importar / exportar la lista de precios. Nada se guarda hasta que el administrador confirma la vista previa.
export default function PriceImport() {
  const { t, lang, cat, prof, importPrices, toast } = useApp()
  const L = lang === 'es' ? 0 : 1
  const fileRef = useRef(null)
  const [prev, setPrev] = useState(null)
  const [off, setOff] = useState(() => new Set()) // filas que el administrador desmarcó
  const [stage, setStage] = useState(0)
  const [busy, setBusy] = useState(false)

  const stamp = new Date().toISOString().slice(0, 10)
  const rows = () => catalogRows(cat, lang)
  const exportCsv = () => download(`catalogo-${stamp}.csv`, toCSV(rows()), 'text/csv;charset=utf-8')
  const exportXlsx = async () => {
    try {
      const blob = await buildXlsx([{ name: 'Catálogo', rows: rows(), cols: [16, 44, 44, 10, 10, 16, 16, 22] }])
      download(`catalogo-${stamp}.xlsx`, blob, blob.type)
    } catch (e) { toast(String(e.message || e), 'err') }
  }

  const onFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    try {
      const m = matchRows(await readTable(f), cat)
      if (m.error) { toast(m.error, 'err'); return }
      setOff(new Set()); setPrev({ ...m, file: f.name })
    } catch (err) { toast(String(err.message || err), 'err') }
  }

  const changed = prev?.updates.filter((u) => !u.same) || []
  const same = prev?.updates.filter((u) => u.same) || []
  const toggle = (k) => setOff((o) => { const n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n })
  const chosenUpd = changed.filter((u) => !off.has('u' + u.line))
  const chosenAdd = (prev?.adds || []).filter((a) => !off.has('a' + a.line))

  const apply = async () => {
    setBusy(true)
    const out = buildUpserts({ updates: chosenUpd, adds: chosenAdd, company_id: prof.company_id, defaultStage: +stage, existingKeys: cat.map((m) => m.key) })
    const ok = await importPrices(out)
    setBusy(false)
    if (ok) setPrev(null)
  }

  return (
    <Card title={t('piT')}>
      <p className="mb-3 text-sm text-ink/70">{t('piHelp')}</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-ghost" onClick={exportXlsx} disabled={!cat.length}><Icon n="table" size={17} />{t('piExportXlsx')}</button>
        <button className="btn-ghost" onClick={exportCsv} disabled={!cat.length}><Icon n="download" size={17} />{t('piExportCsv')}</button>
        <button className="btn" onClick={() => fileRef.current?.click()} disabled={!cat.length}><Icon n="upload" size={17} />{t('piUpload')}</button>
        <input ref={fileRef} type="file" accept=".csv,.xlsx,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={onFile} aria-label={t('piUpload')} />
      </div>

      {prev && (
        <div className="mt-5 space-y-4 border-t border-ink/10 pt-4" data-testid="pi-preview">
          <div>
            <h3 className="font-display text-base font-semibold text-deep">{t('piSummary')} <span className="text-sm font-normal text-ink/65">· {prev.file}</span></h3>
            <p className="mt-1 text-sm"><b>{changed.length}</b> {t('piChanged')} · <b>{same.length}</b> {t('piSame')} · <b>{prev.adds.length}</b> {t('piNew')} · <b>{prev.skipped.length}</b> {t('piSkipped')}</p>
            <p className="mt-1 text-xs text-ink/70">{t('piPriceNote')}</p>
          </div>

          {changed.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="th"><th className="w-8"></th><th>{t('item')}</th><th className="text-right">{t('piBefore')}</th><th className="text-right">{t('piAfter')}</th></tr></thead>
                <tbody>
                  {changed.map((u) => {
                    const pct = u.old > 0 ? Math.abs(u.price - u.old) / u.old : 0
                    return (
                      <tr key={u.line} className="border-t border-ink/8">
                        <td className="td"><input type="checkbox" checked={!off.has('u' + u.line)} onChange={() => toggle('u' + u.line)} aria-label={u.m.name_es} /></td>
                        <td className="td">{lang === 'es' ? u.m.name_es : u.m.name_en}{pct > 0.5 && <span className="ml-2 rounded bg-ochre/30 px-1.5 py-0.5 text-xs font-semibold">{t('piBig')}</span>}</td>
                        <td className="td text-right tabular-nums text-ink/70">{u.old.toFixed(2)}</td>
                        <td className="td text-right font-semibold tabular-nums">{u.price.toFixed(2)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {prev.adds.length > 0 && (
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-3">
                <h4 className="text-sm font-semibold text-deep">{prev.adds.length} {t('piNew')}</h4>
                <label className="flex items-center gap-2 text-xs text-ink/65">{t('piNewStage')}
                  <select className="inp !w-auto !py-1" value={stage} onChange={(e) => setStage(e.target.value)}>{ORDER.map((i) => <option key={i} value={i}>{STAGES[i][L]}</option>)}</select>
                </label>
              </div>
              <ul className="space-y-1 text-sm">
                {prev.adds.map((a) => (
                  <li key={a.line} className="flex items-center gap-2">
                    <input type="checkbox" checked={!off.has('a' + a.line)} onChange={() => toggle('a' + a.line)} aria-label={a.name} />
                    <span className="flex-1">{a.name}</span><span className="tabular-nums">{a.price.toFixed(2)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {prev.skipped.length > 0 && (
            <details className="text-sm text-ink/65">
              <summary className="cursor-pointer">{prev.skipped.length} {t('piSkipped')}</summary>
              <ul className="mt-1 list-disc pl-5">{prev.skipped.map((s, i) => <li key={i}>#{s.line} {s.label}: {s.why}</li>)}</ul>
            </details>
          )}

          {changed.length + prev.adds.length === 0 && <p className="rounded-lg bg-ink/5 px-3 py-2 text-sm">{t('piNone')}</p>}

          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={apply} disabled={busy || chosenUpd.length + chosenAdd.length === 0}><Icon n="check" size={17} />{t('piApply')} ({chosenUpd.length + chosenAdd.length})</button>
            <button className="btn-ghost" onClick={() => setPrev(null)}>{t('piCancel')}</button>
          </div>
        </div>
      )}
    </Card>
  )
}

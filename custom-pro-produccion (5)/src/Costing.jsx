import { useApp } from './ctx'
import { ORDER, STAGES, STAGE_COLORS } from './data'
import { Card } from './ui'
import { costing } from './lib'

// Presupuestado vs real: el contratista anota lo gastado por etapa y la app muestra su margen real.
export default function Costing() {
  const { t, lang, p, setP, tt, money } = useApp()
  const L = lang === 'es' ? 0 : 1
  const c = costing(p, tt)
  const shown = ORDER.filter((i) => c.stages[i].budget > 0)
  if (!shown.length) return null
  const set = (i, v) => setP({ ...p, actual: { ...(p.actual || {}), [i]: v === '' ? '' : Math.max(0, +v) } })
  const pctF = (x) => (x * 100).toFixed(1) + '%'
  const over = shown.filter((i) => c.stages[i].ratio !== null && c.stages[i].ratio > 1.1)
  return (
    <Card title={t('costTitle')} className="print:hidden">
      <p className="mb-3 text-sm text-ink/70">{t('costHelp')}</p>
      <div className="overflow-x-auto">
        <table className="th w-full min-w-[520px] text-sm">
          <thead><tr><th className="text-left">{t('stage')}</th><th className="text-right">{t('costBudget')}</th><th className="text-right">{t('costActual')}</th><th className="text-right">{t('costDiff')}</th></tr></thead>
          <tbody>
            {shown.map((i) => {
              const s = c.stages[i]
              return (
                <tr key={i} className="border-b border-ink/10">
                  <td className="py-2"><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-[-1px]" style={{ background: STAGE_COLORS[i] }} aria-hidden="true" />{STAGES[i][L]}</td>
                  <td className="py-2 text-right tabular-nums">{money(s.budget)}</td>
                  <td className="py-2 text-right">
                    <input className="inp !w-28 !py-1 text-right tabular-nums" type="number" inputMode="decimal" min="0" step="any" aria-label={`${t('costActual')} — ${STAGES[i][L]}`}
                      value={p.actual?.[i] ?? ''} placeholder="0.00" onChange={(e) => set(i, e.target.value)} />
                  </td>
                  <td className={'py-2 text-right tabular-nums ' + (s.diff === null ? 'text-ink/60' : s.diff > 0 ? 'font-semibold text-red-800' : 'font-semibold text-emerald-800')}>
                    {s.diff === null ? '—' : (s.diff > 0 ? '+' : '') + money(s.diff)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div className="rounded-lg bg-sand p-3"><p className="text-xs text-ink/70">{t('costRevenue')}</p><p className="font-display text-xl font-semibold tabular-nums">{money(c.revenue)}</p></div>
        <div className="rounded-lg bg-sand p-3"><p className="text-xs text-ink/70">{t('costPlanM')}</p><p className="font-display text-xl font-semibold tabular-nums">{pctF(c.plannedMargin)}</p></div>
        <div className="rounded-lg bg-sand p-3"><p className="text-xs text-ink/70">{t('costRealM')}</p>
          <p className="font-display text-xl font-semibold tabular-nums">{c.realMargin === null ? '—' : pctF(c.realMargin)}</p>
          {c.profit !== null && <p className={'text-xs font-semibold ' + (c.profit < 0 ? 'text-red-800' : 'text-emerald-800')}>{t('costProfit')}: {money(c.profit)}</p>}
        </div>
      </div>
      {c.realMargin === null && <p className="mt-3 text-xs text-ink/70">{t('costNeed')}</p>}
      {c.profit !== null && c.profit < 0 && <p role="status" className="mt-3 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-900">{t('costLoss')}</p>}
      {over.length > 0 && (
        <p role="status" className="mt-3 rounded-lg bg-ochre/15 px-3 py-2 text-sm"><b>{t('costOver')}:</b> {over.map((i) => STAGES[i][L]).join(', ')}. {t('costTip')}</p>
      )}
    </Card>
  )
}

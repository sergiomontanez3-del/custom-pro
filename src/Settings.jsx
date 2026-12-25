import { useApp } from './ctx'
import { PROV, STAGES } from './data'
import { Card, Empty, Field, Icon, NumField } from './ui'
import { BillingCard } from './Billing'
import PriceImport from './PriceImport'

export default function Settings() {
  const { t, lang, admin, p, setP, prof, cat, seed, editPrice, commitPrice, rotateInvite, team, setRole, sess, toast } = useApp()
  const code = prof?.companies?.invite_code
  const L = lang === 'es' ? 0 : 1

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); toast(t('copied')) } catch { toast(code) }
  }
  const setProv = (prov) => {
    const [gst, pst] = PROV[prov]
    setP({ ...p, prov, gst, pst })
  }

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-semibold text-deep">{t('tab_cat')}</h1>
      {admin && <BillingCard />}

      <div className="grid gap-5 md:grid-cols-2">
        <Card title={t('pricing')}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('prov')} className="col-span-2">
              <select className="inp" value={p.prov} onChange={(e) => setProv(e.target.value)}>{Object.keys(PROV).map((k) => <option key={k}>{k}</option>)}</select>
            </Field>
            <NumField k="gst" label="GST/HST %" />
            <NumField k="pst" label="PST/QST %" />
            <NumField k="labor" label={t('labor') + ' %'} hint={t('laborH')} />
            <NumField k="cont" label={t('cont') + ' %'} hint={t('contH')} />
            <NumField k="margin" label={t('margin') + ' %'} hint={t('marginH')} />
          </div>
          <p className="mt-3 text-xs text-ink/70">{t('taxNote')}</p>
        </Card>

        <Card title={t('team')}>
          <div className="mb-4 rounded-lg bg-pine/8 p-3">
            <p className="lbl">{t('inviteCode')}</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-md bg-white px-3 py-2 text-lg font-semibold uppercase tracking-[.25em] text-deep">{code}</code>
              <button className="btn-ghost !px-2.5" onClick={copy} aria-label={t('copy')}><Icon n="copy" size={17} /></button>
              <button className="btn-ghost !px-2.5" onClick={rotateInvite} aria-label={t('rotate')} title={t('rotate')}><Icon n="refresh" size={17} /></button>
            </div>
            <p className="mt-2 text-xs text-ink/70">{t('inviteHelp')}</p>
          </div>
          <ul className="divide-y divide-ink/8 text-sm">
            {team.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0"><b className="block truncate">{u.full_name || u.email || '—'}</b>{u.full_name && <span className="block truncate text-xs text-ink/70">{u.email}</span>}</span>
                <select aria-label="Rol" className="inp !w-auto !py-1 text-sm" value={u.role} disabled={u.id === sess.user.id} onChange={(e) => setRole(u, e.target.value)}>
                  <option value="admin">{t('roleA')}</option><option value="operator">{t('roleO')}</option>
                </select>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {admin && <PriceImport />}

      <Card title={t('catalog')} action={!cat.length && <button className="btn-ochre" onClick={seed}>{t('seed')}</button>}>
        {!cat.length ? (
          <Empty icon="box" title={t('noCatalogT')}>{t('noCatalog')}</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="th"><th>{t('item')}</th><th>{t('stage')}</th><th>{t('unit')}</th><th className="text-right">{t('price')}</th></tr></thead>
              <tbody>
                {cat.map((m) => (
                  <tr key={m.id} className="border-t border-ink/8">
                    <td className="td">{m.name_es}<span className="block text-xs text-ink/65">{m.name_en}</span></td>
                    <td className="td text-xs text-ink/60">{STAGES[m.stage]?.[L]}</td>
                    <td className="td text-ink/60">{m.unit}</td>
                    <td className="td w-32">
                      <input className="inp text-right tabular-nums" type="number" min="0" step="0.01" value={m.price ?? ''} aria-label={m.name_es}
                        onChange={(e) => editPrice(m, e.target.value)} onBlur={() => commitPrice(m)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

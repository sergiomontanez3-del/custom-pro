import { useState } from 'react'
import { useApp } from './ctx'
import { Card, Empty, Icon } from './ui'

const when = (s, lang) => new Date(s).toLocaleString(lang === 'es' ? 'es-CA' : 'en-CA', { dateStyle: 'medium', timeStyle: 'short' })

export default function Tools() {
  const { t, lang, tools, moves, admin, moveTool, addTool, deleteTool, sess } = useApp()
  const [nt, setNt] = useState('')
  const out = tools.filter((x) => x.status === 'out').length

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-semibold text-deep">{t('tab_tools')}</h1>
        <p className="text-sm text-ink/60">{tools.length} · {out} {t('checkedOut')}</p>
      </div>

      {admin && (
        <form className="flex max-w-md gap-2" onSubmit={async (e) => { e.preventDefault(); if (nt.trim() && (await addTool(nt.trim()))) setNt('') }}>
          <input className="inp" placeholder={t('toolName')} value={nt} onChange={(e) => setNt(e.target.value)} />
          <button className="btn shrink-0"><Icon n="plus" size={17} />{t('add')}</button>
        </form>
      )}

      {!tools.length ? (
        <Empty icon="wrench" title={t('noTools')}>{admin ? t('noToolsA') : t('noToolsO')}</Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((x) => {
            const isOut = x.status === 'out'
            const mine = x.holder === sess.user.email
            return (
              <li key={x.id} className="card flex flex-col justify-between gap-3 !p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-deep">{x.name}</p>
                    <p className="truncate text-xs text-ink/70">{isOut ? `${t('with')} ${mine ? t('you') : x.holder}` : t('inStock')}</p>
                  </div>
                  <span className={'pill ' + (isOut ? '!bg-ochre/15 !text-[#6b4308]' : '')}>{isOut ? t('out') : t('inn')}</span>
                </div>
                <div className="flex gap-2">
                  <button className={isOut ? 'btn-ghost flex-1' : 'btn flex-1'} onClick={() => moveTool(x)}>{isOut ? t('doReturn') : t('doCheckout')}</button>
                  {admin && <button className="btn-ghost !px-2.5" aria-label={t('delete')} onClick={() => deleteTool(x)}><Icon n="trash" size={17} /></button>}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {moves.length > 0 && (
        <Card title={t('history')}>
          <ul className="divide-y divide-ink/8 text-sm">
            {moves.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b>{m.tools?.name || '—'}</b> · {m.action === 'out' ? t('wasOut') : t('wasIn')} {m.who && <span className="text-ink/60">({m.who})</span>}</span>
                <span className="text-xs text-ink/65">{when(m.created_at, lang)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

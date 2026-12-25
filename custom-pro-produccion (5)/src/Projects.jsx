import { useApp } from './ctx'
import { Empty, Icon } from './ui'

export default function Projects() {
  const { t, lang, projects, admin, openProject, deleteProject, pid, money } = useApp()
  const fmt = (s) => new Date(s).toLocaleDateString(lang === 'es' ? 'es-CA' : 'en-CA', { dateStyle: 'medium' })

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-semibold text-deep">{t('tab_proj')}</h1>
        <p className="text-sm text-ink/60">{projects.length} {t('projectsCount')}</p>
      </div>
      {!projects.length ? (
        <Empty icon="folder" title={t('noProjects')}>{admin ? t('noProjectsA') : t('noProjectsO')}</Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((r) => (
            <li key={r.id} className={'card flex flex-col gap-3 !p-4 ' + (r.id === pid ? 'ring-2 ring-pine' : '')}>
              <div>
                <div className="flex items-start justify-between gap-2"><p className="font-display text-lg font-semibold text-deep">{r.name}</p><span className={'pill ' + ({ sent: '!bg-blue-100 !text-blue-800', won: '', lost: '!bg-red-100 !text-red-800', draft: '!bg-ink/10 !text-ink/70' }[r.data?.status || 'draft'])}>{t('st_' + (r.data?.status || 'draft'))}</span></div>
                <p className="text-sm text-ink/60">{r.data?.client || '—'}</p>
                <p className="mt-1 text-xs text-ink/65">{t('updated')} {fmt(r.updated_at)} · {(r.data?.Lext ?? 0) + (r.data?.Lint ?? r.data?.L ?? 0)} ft · {r.data?.A || 0} sq ft</p>
              </div>
              <div className="mt-auto flex gap-2">
                <button className="btn flex-1" onClick={() => openProject(r)}>{r.id === pid ? t('current') : t('open')}</button>
                {admin && <button className="btn-ghost !px-2.5" aria-label={t('delete')} onClick={() => deleteProject(r)}><Icon n="trash" size={17} /></button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

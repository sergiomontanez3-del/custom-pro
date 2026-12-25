import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { configured, supabase } from './supabase'
import { Ctx } from './ctx'
import { mk } from './i18n'
import { SEED } from './data'
import { buildLines, download, loadProject, defaultProject, money, num, slug, store, totals } from './lib'
import { ConfirmDialog, Icon, Logo, Toasts, Wordmark } from './ui'
import Auth, { Recovery, Setup } from './Auth'
import Plans from './Plans'
import Calc from './Calc'
import Materials from './Materials'
import Tools from './Tools'
import Proposal from './Proposal'
import Projects from './Projects'
import Settings from './Settings'
import Calculators from './Calculators'
import Payroll from './Payroll'
import Public, { useHash } from './Public'
import Feedback from './Feedback'
import { BillingBanner, Paywall } from './Billing'
import { billingState } from './pricing'
import Todo from './Todo'
import useTodo from './useTodo'
import useBiz from './useBiz'
import Inventory from './Inventory'
import { reminderItems, todayStr } from './tasklogic'
import { fireNotify } from './notify'

const TABS = [
  { k: 'calc', icon: 'calc' },
  { k: 'plans', icon: 'ruler' },
  { k: 'mat', icon: 'box' },
  { k: 'todo', icon: 'check' },
  { k: 'inv', icon: 'layers' },
  { k: 'calcs', icon: 'stairs' },
  { k: 'tools', icon: 'wrench' },
  { k: 'pay', icon: 'users2', admin: true },
  { k: 'prop', icon: 'file', admin: true },
  { k: 'proj', icon: 'folder' },
  { k: 'cat', icon: 'sliders', admin: true },
]
const VIEWS = { calc: Calc, plans: Plans, mat: Materials, todo: Todo, inv: Inventory, calcs: Calculators, tools: Tools, pay: Payroll, prop: Proposal, proj: Projects, cat: Settings }

export default function App() {
  const page = useHash()
  if (page) return <Public page={page} />
  return configured ? <Main /> : <Setup />
}

function Main() {
  const [lang, setLang] = useState(() => store.get('obra.lang', 'es'))
  const t = useMemo(() => mk(lang), [lang])
  const [sess, setSess] = useState(undefined) // undefined = cargando
  const [recovery, setRecovery] = useState(false)
  const [prof, setProf] = useState(null)
  const [cat, setCat] = useState(() => store.get('obra.cat', []))
  const [employees, setEmployees] = useState([])
  const [entries, setEntries] = useState([])
  const [payReady, setPayReady] = useState(false)
  const [tools, setTools] = useState([])
  const [moves, setMoves] = useState([])
  const [projects, setProjects] = useState([])
  const [team, setTeam] = useState([])
  const [p, setP] = useState(() => loadProject(store.get('obra.proj', store.get('proj', null))))
  const [pid, setPid] = useState(() => store.get('obra.pid', null))
  const [tab, setTab] = useState('calc')
  const [toasts, setToasts] = useState([])
  const [dlg, setDlg] = useState(null)
  const ask = useCallback((msg, ok) => new Promise((res) => setDlg({ msg, ok, res })), [])
  const answerDlg = useCallback((v) => { setDlg((d) => { d?.res(v); return null }) }, [])
  const [online, setOnline] = useState(navigator.onLine)
  const [billBusy, setBillBusy] = useState(false)
  const [installEv, setInstallEv] = useState(null)

  const toast = useCallback((msg, kind = 'ok') => {
    const id = Math.random()
    setToasts((x) => [...x, { id, msg, kind }])
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 3600)
  }, [])

  // ---------- Persistencia local ----------
  useEffect(() => { store.set('obra.lang', lang); document.documentElement.lang = lang }, [lang])
  useEffect(() => { store.set('obra.proj', p) }, [p])
  useEffect(() => { store.set('obra.pid', pid) }, [pid])
  useEffect(() => { store.set('obra.cat', cat) }, [cat])
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    addEventListener('online', on); addEventListener('offline', off)
    return () => { removeEventListener('online', on); removeEventListener('offline', off) }
  }, [])

  // ---------- Sesión ----------
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSess(data.session))
    const { data } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') setRecovery(true)
      setSess(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // ---------- Carga de datos ----------
  const load = useCallback(async () => {
    if (!sess) return
    let a = await supabase.from('profiles').select('*,companies(name,invite_code,plan,payroll)').eq('id', sess.user.id).single()
    if (a.error) a = await supabase.from('profiles').select('*,companies(name,invite_code,plan)').eq('id', sess.user.id).single() // esquema v3
    if (a.error) a = await supabase.from('profiles').select('*,companies(name,invite_code)').eq('id', sess.user.id).single() // esquema v2
    if (a.error || !a.data) { if (navigator.onLine) toast(a.error?.message || 'Profile error', 'err'); return }
    setProf(a.data)
    const isAdmin = a.data.role === 'admin'
    // Los operadores leen la vista sin precios (materials_basic); si aún no existe (esquema v1), usan la tabla.
    let m = await supabase.from(isAdmin ? 'materials' : 'materials_basic').select('*').order('stage').order('name_es')
    if (m.error && !isAdmin) m = await supabase.from('materials').select('*').order('stage')
    const [tl, pj, mv, tm] = await Promise.all([
      supabase.from('tools').select('*').order('name'),
      supabase.from('projects').select('id,name,data,updated_at').order('updated_at', { ascending: false }),
      supabase.from('tool_movements').select('id,action,who,created_at,tools(name)').order('created_at', { ascending: false }).limit(15),
      supabase.from('profiles').select('id,full_name,email,role').order('created_at'),
    ])
    if (isAdmin) {
      const [em, te] = await Promise.all([
        supabase.from('employees').select('*').order('name'),
        supabase.from('time_entries').select('*').gte('week_start', `${new Date().getFullYear() - 1}-12-01`),
      ])
      setPayReady(!em.error && !te.error)
      setEmployees(em.data || []); setEntries(te.data || [])
    } else { setPayReady(false); setEmployees([]); setEntries([]) }
    if (!m.error) setCat(m.data || [])
    setTools(tl.data || [])
    setProjects(pj.data || [])
    setMoves(mv.data || [])
    setTeam(tm.data || [])
  }, [sess, toast])
  useEffect(() => { if (sess) load(); else { setProf(null); setTools([]); setProjects([]) } }, [sess, load])

  const admin = prof?.role === 'admin'
  const refreshTasksRef = useRef(null)
  const biz = useBiz({ sess, prof, admin, toast, t, refreshTasks: () => refreshTasksRef.current?.() })
  const todo = useTodo({ sess, prof, admin, toast, t, phasesOn: biz.ready.phases === true })
  refreshTasksRef.current = todo.refresh
  const [, setTick] = useState(0) // recalcula "hoy" aunque la app quede abierta pasada la medianoche
  useEffect(() => { const id = setInterval(() => setTick((x) => x + 1), 300000); return () => clearInterval(id) }, [])
  const rem = reminderItems(todo.tasks, todo.recv, sess?.user?.id, admin, todayStr())
  const badgeFor = (k) => (k === 'todo' ? rem.badge : 0)
  // Aviso al entrar y avisos del navegador (una vez por elemento y por día, solo con la app abierta)
  const welcomed = useRef(false)
  useEffect(() => {
    if (todo.ready !== true) return
    const td = todayStr()
    if (!welcomed.current && rem.badge > 0) {
      welcomed.current = true
      toast(t('tkWelcome').replace('{o}', rem.tOver.length + rem.rOver.length).replace('{h}', rem.tToday.length + rem.rToday.length), 'err')
    }
    rem.tOver.concat(rem.tToday).forEach((x) => fireNotify('t' + x.id, x.title, (x.project_name ? x.project_name + ' · ' : '') + (x.due_date || ''), td))
    rem.rOver.concat(rem.rToday).forEach((r) => fireNotify('r' + r.id, t('tkRecvDue') + ': ' + r.client, r.due_date || '', td))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todo.ready, todo.tasks, todo.recv, rem.badge])
  const lines = useMemo(() => buildLines(p, cat), [p, cat])
  const tt = useMemo(() => totals(lines, p), [lines, p])
  const name = useCallback((l) => (lang === 'es' ? l.name_es : l.name_en), [lang])

  // ---------- Acciones ----------
  const fail = (r) => { if (r?.error) { toast(r.error.message, 'err'); return true } return false }

  const seed = async () => {
    const r = await supabase.from('materials').upsert(
      SEED.map(([key, name_es, name_en, unit, price, stage]) => ({ key, name_es, name_en, unit, price, stage, company_id: prof.company_id })),
      { onConflict: 'company_id,key', ignoreDuplicates: true }
    )
    if (!fail(r)) { toast(t('seeded')); load() }
  }
  const importPrices = async (rows) => {
    if (!rows.length) return false
    const r = await supabase.from('materials').upsert(rows, { onConflict: 'company_id,key' })
    if (fail(r)) return false
    toast(`${rows.length} ${t('priceImported')}`); load(); return true
  }
  const editPrice = (m, v) => setCat((c) => c.map((x) => (x.id === m.id ? { ...x, price: v } : x)))
  const commitPrice = async (m) => {
    const r = await supabase.from('materials').update({ price: +m.price || 0 }).eq('id', m.id)
    if (!fail(r)) toast(t('saved'))
  }

  const saveProject = async () => {
    const nm = p.name.trim() || t('project') + ' ' + new Date().toLocaleDateString()
    const row = { name: nm, data: { ...p, name: nm }, updated_at: new Date().toISOString() }
    const r = pid
      ? await supabase.from('projects').update(row).eq('id', pid).select('id').single()
      : await supabase.from('projects').insert({ ...row, company_id: prof.company_id, created_by: sess.user.id }).select('id').single()
    if (fail(r)) return
    setPid(r.data.id); setP((x) => ({ ...x, name: nm })); toast(t('saved')); load()
  }
  const newProject = () => {
    const d = defaultProject()
    setP({ ...d, prov: p.prov, gst: p.gst, pst: p.pst, labor: p.labor, margin: p.margin, cont: p.cont, terms: p.terms })
    setPid(null); setTab('calc')
  }
  const openProject = (row) => { setP(loadProject(row.data)); setPid(row.id); setTab('calc'); toast(t('opened')) }
  const deleteProject = async (row) => {
    if (!(await ask(t('confirmDel'), t('tkDelete')))) return
    const r = await supabase.from('projects').delete().eq('id', row.id)
    if (fail(r)) return
    if (row.id === pid) setPid(null)
    load()
  }

  const moveTool = async (tl) => {
    const a = tl.status === 'in' ? 'out' : 'in'
    const who = sess.user.email
    const u = await supabase.from('tools').update({ status: a, holder: a === 'out' ? who : null, updated_at: new Date().toISOString() }).eq('id', tl.id)
    if (fail(u)) return
    const ins = await supabase.from('tool_movements').insert({ company_id: prof.company_id, tool_id: tl.id, user_id: sess.user.id, action: a, who })
    if (ins.error) await supabase.from('tool_movements').insert({ company_id: prof.company_id, tool_id: tl.id, user_id: sess.user.id, action: a }) // esquema v1
    load()
  }
  const addTool = async (nm) => {
    const r = await supabase.from('tools').insert({ name: nm, company_id: prof.company_id })
    if (!fail(r)) load()
    return !r.error
  }
  const deleteTool = async (tl) => {
    if (!(await ask(t('confirmDel'), t('tkDelete')))) return
    const r = await supabase.from('tools').delete().eq('id', tl.id)
    if (!fail(r)) load()
  }

  const rotateInvite = async () => {
    if (!(await ask(t('confirmRotate')))) return
    const r = await supabase.rpc('rotate_invite')
    if (!fail(r)) { toast(t('saved')); load() }
  }
  const setRole = async (u, role) => {
    const r = await supabase.from('profiles').update({ role }).eq('id', u.id)
    if (!fail(r)) load()
  }

  const exportBackup = () => download(`respaldo-${slug(p.name)}.json`, JSON.stringify({ app: 'custom-pro', v: 2, p, cat }, null, 1), 'application/json')
  const importBackup = async (file) => {
    if (!file) return
    try {
      const j = JSON.parse(await file.text())
      if (!j || typeof j.p !== 'object') throw new Error('Invalid file')
      setP(loadProject(j.p)); setPid(null); toast(t('restored'))
    } catch { toast(t('badFile'), 'err') }
  }
  // ---------- Nómina (solo administradores) ----------
  const paySet = prof?.companies?.payroll || {}
  const saveEmployee = async (e) => {
    const row = { name: e.name, role: e.role || null, rate: +e.rate || 0, tax_pct: +e.tax_pct || 0, ytd_gross: +e.ytd_gross || 0, ytd_cpp: +e.ytd_cpp || 0, ytd_ei: +e.ytd_ei || 0, active: e.active !== false }
    const r = e.id
      ? await supabase.from('employees').update(row).eq('id', e.id).select('*').single()
      : await supabase.from('employees').insert({ ...row, company_id: prof.company_id }).select('*').single()
    if (fail(r)) return false
    setEmployees((x) => (e.id ? x.map((y) => (y.id === e.id ? r.data : y)) : [...x, r.data]).sort((a, b) => a.name.localeCompare(b.name)))
    return true
  }
  const deleteEmployee = async (id) => {
    const r = await supabase.from('employees').delete().eq('id', id)
    if (fail(r)) return false
    setEmployees((x) => x.filter((y) => y.id !== id)); setEntries((x) => x.filter((y) => y.employee_id !== id))
    return true
  }
  const saveEntry = async (employee_id, week_start, patch) => {
    const cur = entries.find((x) => x.employee_id === employee_id && x.week_start === week_start) || {}
    const row = { hours: cur.hours || [0, 0, 0, 0, 0, 0, 0], extra: cur.extra || 0, ded: cur.ded || 0, ...patch }
    const r = await supabase.from('time_entries').upsert({ ...row, employee_id, week_start, company_id: prof.company_id, updated_at: new Date().toISOString() }, { onConflict: 'employee_id,week_start' }).select('*').single()
    if (fail(r)) return
    setEntries((x) => [...x.filter((y) => !(y.employee_id === employee_id && y.week_start === week_start)), r.data])
  }
  const savePayroll = async (set) => {
    const r = await supabase.from('companies').update({ payroll: set }).eq('id', prof.company_id)
    if (fail(r)) return
    setProf((x) => ({ ...x, companies: { ...x.companies, payroll: set } }))
    toast(t('saved'))
  }

  // Reemplaza las líneas extra de una calculadora (escalera, concreto…) para no duplicarlas.
  const addTagged = (tag, items) => {
    const stamp = Date.now().toString(36)
    setP((x) => ({
      ...x,
      extras: [...x.extras.filter((e) => e.tag !== tag), ...items.map((m, i) => ({ id: `${tag}${stamp}${i}`, tag, name: m.name, q: m.q, unit: m.unit, price: '', stage: m.stage }))],
    }))
    toast(t('addedToJob'))
  }
  const applyMeasure = (v) => { setP((x) => ({ ...x, ...v })); setTab('calc'); toast(t('measureSent')) }

  // ---------- Suscripción (Stripe) ----------
  const redirect = async (fn, body) => {
    setBillBusy(true)
    const { data, error } = await supabase.functions.invoke(fn, { body })
    setBillBusy(false)
    if (error) {
      let j = null
      try { j = await error.context.json() } catch { /* sin cuerpo */ }
      toast(j?.error || error.message, 'err'); return
    }
    if (data?.url) window.location.assign(data.url)
    else toast(data?.error || 'Error', 'err')
  }
  const startCheckout = (plan) => redirect('create-checkout', { plan })
  const openPortal = () => redirect('billing-portal', {})
  const goBilling = () => { setTab('cat'); setTimeout(() => document.getElementById('billing')?.scrollIntoView({ behavior: 'smooth' }), 200) }
  const sendFeedback = async ({ rating, message }) => {
    const r = await supabase.from('feedback').insert({ company_id: prof.company_id, user_id: sess.user.id, rating, message, tab, lang })
    if (fail(r)) return false
    toast(lang === 'es' ? '¡Gracias por tus comentarios!' : 'Thanks for your feedback!')
    return true
  }
  useEffect(() => {
    const h = (e) => { e.preventDefault(); setInstallEv(e) }
    const d = () => setInstallEv(null)
    addEventListener('beforeinstallprompt', h); addEventListener('appinstalled', d)
    return () => { removeEventListener('beforeinstallprompt', h); removeEventListener('appinstalled', d) }
  }, [])
  // Al volver de Stripe: el webhook puede tardar unos segundos, así que se vuelve a leer el estado varias veces.
  useEffect(() => {
    if (!sess) return
    const q = new URLSearchParams(location.search).get('billing')
    if (!q) return
    history.replaceState(null, '', location.pathname + location.hash)
    if (q === 'success') {
      toast(lang === 'es' ? '¡Pago recibido! Activando tu plan…' : 'Payment received! Activating your plan…')
      const ids = [1500, 4000, 9000, 18000].map((ms) => setTimeout(load, ms))
      return () => ids.forEach(clearTimeout)
    }
  }, [sess]) // eslint-disable-line react-hooks/exhaustive-deps
  const install = async () => { try { installEv.prompt(); await installEv.userChoice } catch { /* cancelado */ } setInstallEv(null) }

  // ---------- Render ----------
  if (sess === undefined) return <div className="grid min-h-screen place-items-center bg-paper"><div className="animate-pulse"><Logo size={56} /></div></div>
  if (recovery && sess) return <Recovery t={t} onDone={() => setRecovery(false)} />
  if (!sess) return <Auth {...{ t, lang, setLang }} />

  const bill = billingState(prof?.companies)
  const tabs = TABS.filter((x) => (!x.admin || admin) && (x.k !== 'pay' || bill.payroll))
  const cur = tabs.some((x) => x.k === tab) ? tab : 'calc'
  const View = !bill.ok && !(admin && cur === 'cat') ? Paywall : VIEWS[cur]
  const ctx = {
    t, lang, setLang, admin, prof, sess, cat, tools, moves, projects, team, p, setP, pid, lines, tt, name, money,
    tab: cur, setTab, toast, load, seed, importPrices, editPrice, commitPrice, saveProject, newProject, openProject, deleteProject,
    moveTool, addTool, deleteTool, rotateInvite, setRole, exportBackup, importBackup, applyMeasure, addTagged,
    ask, todo, biz, rem, employees, entries, payReady, paySet, saveEmployee, deleteEmployee, saveEntry, savePayroll,
    bill, billBusy, startCheckout, openPortal, goBilling, sendFeedback,
  }

  return (
    <Ctx.Provider value={ctx}>
      <div className="min-h-screen pb-24 xl:pb-0 xl:pl-64 print:pl-0 print:pb-0">
        {/* ---------- Barra lateral (escritorio) ---------- */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-deep text-white xl:flex print:hidden">
          <div className="hazard h-2 shrink-0" />
          <div className="px-5 pb-4 pt-5"><Wordmark size={42} tagline={t("tagline")} /></div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Principal">
            {tabs.map((x) => (
              <button key={x.k} onClick={() => setTab(x.k)} aria-current={cur === x.k ? 'page' : undefined}
                className={'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ' + (cur === x.k ? 'bg-ochre font-bold text-ink shadow-sm' : 'font-medium text-white/75 hover:bg-white/10 hover:text-white')}>
                <Icon n={x.icon} size={19} />{t('tab_' + x.k)}{badgeFor(x.k) > 0 && <span className="ml-auto rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white" aria-label={`${badgeFor(x.k)} ${t('tkDueNow')}`}>{badgeFor(x.k)}</span>}
              </button>
            ))}
          </nav>
          <div className="space-y-2 border-t border-white/10 p-4">
            {!online && <span className="flex items-center gap-1.5 rounded-lg bg-ochre px-2.5 py-1.5 text-xs font-bold text-ink"><Icon n="offline" size={14} />{t('offline')}</span>}
            <p className="truncate text-sm font-semibold">{prof?.companies?.name}</p>
            <p className="-mt-1 text-xs text-white/55">{t(admin ? 'roleA' : 'roleO')}</p>
            {installEv && <button className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-white/20" onClick={install}><Icon n="download" size={16} />{lang === 'es' ? 'Instalar app' : 'Install app'}</button>}
            <div className="flex gap-2 pt-1">
              <button className="flex-1 rounded-lg border border-white/20 px-3 py-1.5 text-sm font-semibold hover:bg-white/10" onClick={() => setLang(lang === 'es' ? 'en' : 'es')} aria-label="Idioma / Language">{lang === 'es' ? 'English' : 'Español'}</button>
              <button className="rounded-lg border border-white/20 p-2 hover:bg-white/10" onClick={() => supabase.auth.signOut()} aria-label={t('logout')} title={t('logout')}><Icon n="out" size={18} /></button>
            </div>
          </div>
        </aside>

        {/* ---------- Barra superior (celular y tableta) ---------- */}
        <header className="sticky top-0 z-20 border-b-4 border-ochre bg-deep text-white print:hidden xl:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
            <Wordmark size={36} />
            <div className="ml-auto flex items-center gap-1">
              {installEv && <button className="mr-1 flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/20" onClick={install}><Icon n="download" size={15} />{lang === 'es' ? 'Instalar' : 'Install'}</button>}
              {!online && <span className="mr-1 flex items-center gap-1 rounded-full bg-ochre px-2.5 py-1 text-xs font-bold text-ink"><Icon n="offline" size={14} />{t('offline')}</span>}
              <button className="rounded-lg px-2.5 py-1.5 text-sm font-semibold hover:bg-white/15" onClick={() => setLang(lang === 'es' ? 'en' : 'es')} aria-label="Idioma / Language">{lang === 'es' ? 'EN' : 'ES'}</button>
              <button className="rounded-lg p-2 hover:bg-white/15" onClick={() => supabase.auth.signOut()} aria-label={t('logout')} title={t('logout')}><Icon n="out" size={19} /></button>
            </div>
          </div>
        </header>

        <main className="app-main mx-auto max-w-6xl px-4 py-5 md:py-8 xl:px-10 xl:pt-10 xl:pb-24"><BillingBanner /><View /></main>

        <nav className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-deep bg-white/95 backdrop-blur xl:hidden print:hidden" aria-label="Principal">
          <div className="mx-auto grid max-w-3xl overflow-x-auto" style={{ gridTemplateColumns: `repeat(${tabs.length},minmax(${tabs.length > 7 ? '3.6rem' : '0'},1fr))` }}>
            {tabs.map((x) => (
              <button key={x.k} onClick={() => setTab(x.k)} aria-current={cur === x.k ? 'page' : undefined}
                className={'flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium ' + (cur === x.k ? 'font-bold text-ink' : 'text-ink/70')}>
                <span className={'relative grid h-7 w-11 place-items-center rounded-full transition ' + (cur === x.k ? 'bg-ochre' : '')}><Icon n={x.icon} size={19} />{badgeFor(x.k) > 0 && <span className="absolute -right-0.5 -top-1 min-w-[1.1rem] rounded-full bg-red-600 px-1 text-[10px] font-bold leading-4 text-white" aria-label={`${badgeFor(x.k)} ${t('tkDueNow')}`}>{badgeFor(x.k)}</span>}</span>
                {t('tab_' + x.k + '_s')}
              </button>
            ))}
          </div>
        </nav>
        <Feedback />
        <Toasts items={toasts} />
        <ConfirmDialog dlg={dlg} onAnswer={answerDlg} t={t} />
      </div>
    </Ctx.Provider>
  )
}

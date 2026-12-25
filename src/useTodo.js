// Carga y acciones de Pendientes y Cobros. Solo usa consultas simples de Supabase.
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { cents } from './tasklogic'

const clean = (v, n) => String(v ?? '').trim().slice(0, n)

export default function useTodo({ sess, prof, admin, toast, t, phasesOn = false }) {
  const [tasks, setTasks] = useState([])
  const [recv, setRecv] = useState([])
  const [ready, setReady] = useState(null) // null = cargando, false = falta migration_v6.sql
  const busy = useRef(false)

  const refresh = useCallback(async () => {
    if (!sess || !prof || busy.current) return
    busy.current = true
    try {
      // Todas las abiertas (nunca se recortan) + las 100 hechas más recientes
      const [a, d] = await Promise.all([
        supabase.from('tasks').select('*').eq('status', 'open').order('created_at', { ascending: false }).limit(2000),
        supabase.from('tasks').select('*').eq('status', 'done').order('done_at', { ascending: false }).limit(100),
      ])
      if (a.error) { setReady(false); setTasks([]); setRecv([]); return }
      setTasks([...(a.data || []), ...(d.error ? [] : d.data || [])]); setReady(true)
      if (admin) {
        const b = await supabase.from('receivables').select('*').order('due_date', { ascending: true, nullsFirst: false })
        setRecv(b.error ? [] : b.data || [])
      } else setRecv([])
    } finally { busy.current = false }
  }, [sess, prof, admin])

  useEffect(() => { refresh() }, [refresh])
  useEffect(() => {
    if (!sess) return
    const on = () => { if (document.visibilityState !== 'hidden') refresh() }
    const id = setInterval(on, 120000)
    window.addEventListener('focus', on); document.addEventListener('visibilitychange', on)
    return () => { clearInterval(id); window.removeEventListener('focus', on); document.removeEventListener('visibilitychange', on) }
  }, [sess, refresh])

  const fail = (e) => { toast(e?.message || t('tkErr'), 'err'); return false }

  const cid = prof?.company_id
  const taskRow = (f) => ({
    kind: ['work', 'deliver', 'buy'].includes(f.kind) ? f.kind : 'work',
    title: clean(f.title, 200),
    qty: f.qty === '' || f.qty == null ? null : Math.max(0, Number(f.qty) || 0),
    unit: clean(f.unit, 30) || null,
    material_key: f.material_key || null,
    project_id: f.project_id || null,
    project_name: clean(f.project_name, 200) || null,
    due_date: f.due_date || null,
    assigned_to: f.assigned_to || null,
    notes: clean(f.notes, 1000) || null,
    // phase_id solo se envía si la base ya tiene migration_v7 (si no, el insert fallaría)
    ...(phasesOn ? { phase_id: f.project_id && f.phase_id ? f.phase_id : null } : {}),
  })

  const addTask = async (f) => {
    const row = taskRow(f)
    if (!row.title) { toast(t('tkNeedTitle'), 'err'); return false }
    const { data, error } = await supabase.from('tasks').insert({ ...row, company_id: cid }).select().single()
    if (error) return fail(error)
    setTasks((x) => [data || { ...row, id: 'n' + Date.now(), status: 'open' }, ...x]); return true
  }
  const addTasks = async (list) => { // varias a la vez (lista de compras desde Materiales)
    const rows = list.map(taskRow).filter((r) => r.title).map((r) => ({ ...r, company_id: cid }))
    if (!rows.length) return 0
    const { error } = await supabase.from('tasks').insert(rows)
    if (error) { fail(error); return 0 }
    await refresh(); return rows.length
  }
  const editTask = async (id, f) => {
    const row = taskRow(f)
    if (!row.title) { toast(t('tkNeedTitle'), 'err'); return false }
    const { error } = await supabase.from('tasks').update(row).eq('id', id)
    if (error) return fail(error)
    setTasks((x) => x.map((k) => (k.id === id ? { ...k, ...row } : k))); return true
  }
  const setDone = async (id, done) => {
    const patch = done ? { status: 'done', done_by: sess.user.id, done_at: new Date().toISOString() } : { status: 'open', done_by: null, done_at: null }
    setTasks((x) => x.map((k) => (k.id === id ? { ...k, ...patch } : k))) // optimista
    const { error } = await supabase.from('tasks').update(patch).eq('id', id)
    if (error) { fail(error); refresh() }
  }
  const setDoneMany = async (ids, done) => { for (const id of ids) await setDone(id, done) }
  const deleteTask = async (id) => {
    const { error } = await supabase.from('tasks').delete().eq('id', id)
    if (error) return fail(error)
    setTasks((x) => x.filter((k) => k.id !== id))
  }

  const recvRow = (f) => ({
    client: clean(f.client, 200), contact: clean(f.contact, 200) || null, concept: clean(f.concept, 200) || null,
    project_id: f.project_id || null, project_name: clean(f.project_name, 200) || null,
    amount: Math.max(0, cents(f.amount)) / 100, due_date: f.due_date || null, note: clean(f.note, 1000) || null,
  })
  const addRecv = async (f) => {
    const row = recvRow(f)
    if (!row.client) { toast(t('tkNeedClient'), 'err'); return false }
    const { data, error } = await supabase.from('receivables').insert({ ...row, company_id: cid, payments: [] }).select().single()
    if (error) return fail(error)
    setRecv((x) => [...x, data || { ...row, id: 'n' + Date.now(), payments: [] }]); return true
  }
  const addRecvMany = async (list) => {
    const rows = list.map(recvRow).filter((r) => r.client).map((r) => ({ ...r, company_id: cid, payments: [] }))
    if (!rows.length) return 0
    const { error } = await supabase.from('receivables').insert(rows)
    if (error) { fail(error); return 0 }
    await refresh(); return rows.length
  }
  const editRecv = async (id, f) => {
    const row = recvRow(f)
    if (!row.client) { toast(t('tkNeedClient'), 'err'); return false }
    const { error } = await supabase.from('receivables').update(row).eq('id', id)
    if (error) return fail(error)
    setRecv((x) => x.map((k) => (k.id === id ? { ...k, ...row } : k))); return true
  }
  const addPayment = async (id, pay) => {
    const r = recv.find((k) => k.id === id)
    const amount = Math.max(0, cents(pay.amount)) / 100
    if (!r || !amount) { toast(t('tkNeedAmount'), 'err'); return false }
    const payments = [...(Array.isArray(r.payments) ? r.payments : []), { date: pay.date, amount, note: clean(pay.note, 200) }]
    const { error } = await supabase.from('receivables').update({ payments }).eq('id', id)
    if (error) return fail(error)
    setRecv((x) => x.map((k) => (k.id === id ? { ...k, payments } : k))); return true
  }
  const deleteRecv = async (id) => {
    const { error } = await supabase.from('receivables').delete().eq('id', id)
    if (error) return fail(error)
    setRecv((x) => x.filter((k) => k.id !== id))
  }

  return { tasks, recv, ready, refresh, addTask, addTasks, editTask, setDone, setDoneMany, deleteTask, addRecv, addRecvMany, editRecv, addPayment, deleteRecv }
}

// Datos de Proveedores, Inventario y Cronograma, con actualización en tiempo real.
// Cada bloque avisa por separado si falta migration_v7.sql (ready === false) para no romper el resto de la app.
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { norm } from './pricelist'

const clean = (v, n) => String(v ?? '').trim().slice(0, n)
const q3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000

export default function useBiz({ sess, prof, admin, toast, t, refreshTasks }) {
  const [suppliers, setSuppliers] = useState([])
  const [items, setItems] = useState([])        // catálogos (solo admin)
  const [stock, setStock] = useState([])
  const [moves, setMoves] = useState([])
  const [phases, setPhases] = useState([])
  const [ready, setReady] = useState({ sup: null, stock: null, phases: null })
  const [live, setLive] = useState(false)
  const busy = useRef(false), again = useRef(false)
  const cid = prof?.company_id
  const fail = (e) => { toast(e?.message || t('tkErr'), 'err'); return false }

  const refresh = useCallback(async () => {
    if (!sess || !prof) return
    if (busy.current) { again.current = true; return }
    busy.current = true
    try {
      do {
        again.current = false
        const [s, i, st, mv, ph] = await Promise.all([
          supabase.from('suppliers').select('*').order('name').limit(1000),
          admin ? supabase.from('supplier_items').select('*').order('name').limit(8000) : Promise.resolve({ data: [] }),
          supabase.from('stock_items').select('*').order('name').limit(3000),
          supabase.from('stock_moves').select('*').order('created_at', { ascending: false }).limit(60),
          supabase.from('schedule_phases').select('*').order('start_date').limit(1000),
        ])
        setReady({ sup: !s.error, stock: !st.error, phases: !ph.error })
        setSuppliers(s.error ? [] : s.data || []); setItems(i.error ? [] : i.data || [])
        setStock(st.error ? [] : st.data || []); setMoves(mv.error ? [] : mv.data || [])
        setPhases(ph.error ? [] : ph.data || [])
      } while (again.current)
    } finally { busy.current = false }
  }, [sess, prof, admin])

  useEffect(() => { refresh() }, [refresh])
  useEffect(() => {
    if (!sess) return
    const on = () => { if (document.visibilityState !== 'hidden') refresh() }
    const id = setInterval(on, 180000)
    window.addEventListener('focus', on); document.addEventListener('visibilitychange', on)
    return () => { clearInterval(id); window.removeEventListener('focus', on); document.removeEventListener('visibilitychange', on) }
  }, [sess, refresh])

  // Tiempo real: cualquier cambio de un compañero vuelve a cargar (con pausa de 300 ms para agrupar cambios)
  const tasksCb = useRef(refreshTasks); tasksCb.current = refreshTasks
  useEffect(() => {
    if (!sess || !cid || typeof supabase.channel !== 'function') return undefined
    let timer = 0
    const bump = (what) => { clearTimeout(timer); timer = setTimeout(() => { refresh(); if (what === 'tasks') tasksCb.current?.() }, 300) }
    let ch
    try {
      ch = supabase.channel('biz-' + cid)
      for (const tb of ['stock_items', 'stock_moves', 'schedule_phases', 'tasks']) {
        ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: tb, filter: `company_id=eq.${cid}` }, () => bump(tb))
      }
      ch.subscribe((status) => setLive(status === 'SUBSCRIBED'))
    } catch { setLive(false) }
    return () => { clearTimeout(timer); setLive(false); try { ch && supabase.removeChannel(ch) } catch { /* ya cerrado */ } }
  }, [sess, cid, refresh])

  // ---------- Proveedores ----------
  const supRow = (f) => ({
    name: clean(f.name, 120), province: f.province, city: clean(f.city, 80) || null, phone: clean(f.phone, 40) || null,
    email: clean(f.email, 120) || null, website: clean(f.website, 200) || null, categories: clean(f.categories, 200) || null, notes: clean(f.notes, 500) || null,
  })
  const saveSupplier = async (f) => {
    const row = supRow(f)
    if (!row.name) { toast(t('bzNeedName'), 'err'); return false }
    if (!row.province) { toast(t('bzNeedProv'), 'err'); return false }
    const r = f.id ? await supabase.from('suppliers').update(row).eq('id', f.id) : await supabase.from('suppliers').insert({ ...row, company_id: cid })
    if (r.error) return fail(r.error)
    await refresh(); return true
  }
  const deleteSupplier = async (id) => {
    const { error } = await supabase.from('suppliers').delete().eq('id', id)
    if (error) return fail(error)
    setSuppliers((x) => x.filter((s) => s.id !== id)); setItems((x) => x.filter((i) => i.supplier_id !== id))
  }
  const itemRow = (f) => ({ name: clean(f.name, 200), unit: clean(f.unit, 30) || null, sku: clean(f.sku, 60) || null, price_cents: Math.max(0, Math.round((Number(f.price) || 0) * 100)) })
  const saveItem = async (supplier_id, f) => {
    const row = itemRow(f)
    if (!row.name) { toast(t('bzNeedName'), 'err'); return false }
    const r = f.id ? await supabase.from('supplier_items').update(row).eq('id', f.id) : await supabase.from('supplier_items').insert({ ...row, supplier_id, company_id: cid })
    if (r.error) return fail(r.error)
    await refresh(); return true
  }
  const deleteItem = async (id) => {
    const { error } = await supabase.from('supplier_items').delete().eq('id', id)
    if (error) return fail(error)
    setItems((x) => x.filter((i) => i.id !== id))
  }
  /** Importa un catálogo: actualiza precios de lo que ya existe (mismo nombre y unidad) y agrega lo nuevo. */
  const importCatalog = async (supplier_id, list) => {
    const have = new Map(items.filter((i) => i.supplier_id === supplier_id).map((i) => [norm(i.name) + '|' + norm(i.unit), i]))
    const add = [], upd = []
    list.slice(0, 3000).forEach((n) => {
      const o = have.get(norm(n.name) + '|' + norm(n.unit))
      const row = { name: clean(n.name, 200), unit: clean(n.unit, 30) || null, sku: clean(n.sku, 60) || null, price_cents: Math.max(0, Math.round(n.price_cents)) }
      if (o) { if (o.price_cents !== row.price_cents || (row.sku && row.sku !== o.sku)) upd.push([o.id, row]) } else add.push({ ...row, supplier_id, company_id: cid })
    })
    for (let i = 0; i < add.length; i += 400) {
      const { error } = await supabase.from('supplier_items').insert(add.slice(i, i + 400))
      if (error) { fail(error); await refresh(); return null }
    }
    for (const [id, row] of upd) {
      const { error } = await supabase.from('supplier_items').update(row).eq('id', id)
      if (error) { fail(error); await refresh(); return null }
    }
    await refresh(); return { added: add.length, updated: upd.length }
  }

  // ---------- Inventario ----------
  const stockRow = (f) => ({ name: clean(f.name, 160), unit: clean(f.unit, 30) || null, location: clean(f.location, 80) || null, min_qty: Math.max(0, q3(f.min_qty)) })
  const saveStock = async (f) => {
    const row = stockRow(f)
    if (!row.name) { toast(t('bzNeedName'), 'err'); return false }
    const r = f.id ? await supabase.from('stock_items').update(row).eq('id', f.id) : await supabase.from('stock_items').insert({ ...row, company_id: cid }).select().single()
    if (r.error) return fail(r.error)
    const first = q3(f.qty)
    if (!f.id && first > 0 && r.data?.id) { // existencias iniciales = una primera entrada, para que quede en el historial
      const m = await supabase.from('stock_moves').insert({ company_id: cid, item_id: r.data.id, delta: first, reason: 'in', note: clean(t('bzInitial'), 200), created_by: sess.user.id })
      if (m.error) return fail(m.error)
    }
    await refresh(); return true
  }
  const deleteStock = async (id) => {
    const { error } = await supabase.from('stock_items').delete().eq('id', id)
    if (error) return fail(error)
    setStock((x) => x.filter((s) => s.id !== id))
  }
  const moveStock = async ({ item_id, delta, reason, project_id, note }) => {
    const d = q3(delta)
    const { error } = await supabase.from('stock_moves').insert({
      company_id: cid, item_id, delta: d, reason, project_id: project_id || null, note: clean(note, 200) || null, created_by: sess.user.id,
    })
    if (error) return fail(error)
    await refresh(); return true
  }

  // ---------- Cronograma ----------
  const savePhase = async (f) => {
    const row = { name: clean(f.name, 100), start_date: f.start_date, end_date: f.end_date }
    const r = f.id ? await supabase.from('schedule_phases').update(row).eq('id', f.id) : await supabase.from('schedule_phases').insert({ ...row, project_id: f.project_id, company_id: cid })
    if (r.error) return fail(r.error)
    await refresh(); return true
  }
  const deletePhase = async (id) => {
    const { error } = await supabase.from('schedule_phases').delete().eq('id', id)
    if (error) return fail(error)
    setPhases((x) => x.filter((p) => p.id !== id)); tasksCb.current?.()
  }

  return {
    suppliers, items, stock, moves, phases, ready, live, refresh,
    saveSupplier, deleteSupplier, saveItem, deleteItem, importCatalog,
    saveStock, deleteStock, moveStock, savePhase, deletePhase,
  }
}

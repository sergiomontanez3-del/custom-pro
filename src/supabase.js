import { createClient } from '@supabase/supabase-js'

// Valores públicos de tu proyecto Supabase (la clave "publishable" está pensada para ir en el navegador;
// la seguridad la dan las reglas RLS del esquema). Las variables VITE_* de Netlify, si existen, tienen prioridad.
const DEFAULT_URL = 'https://uvyvskkoxcnjrzozuizq.supabase.co'
const DEFAULT_KEY = 'sb_publishable_pO0l_fErexNIztD95Zn1lw_uz0iqmFX'
const url = import.meta.env.VITE_SUPABASE_URL || DEFAULT_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_KEY

// Si faltan las variables, la app muestra una pantalla de configuración en vez de quedar en blanco.
export const configured = Boolean(url && key && !url.includes('TU-PROYECTO'))
export const supabase = configured ? createClient(url, key) : null

// Service worker v2: la app abre sin conexión y siempre intenta traer la versión más nueva.
const VERSION = 'pc-v16'
const SHELL = ['/', '/manifest.json', '/favicon.svg', '/icon-192.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const r = e.request
  const url = new URL(r.url)
  // Solo GET del mismo origen; Supabase, fuentes y demás van directo a la red.
  if (r.method !== 'GET' || url.origin !== self.location.origin) return

  // Archivos con hash (/assets/…): inmutables → caché primero.
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(
      caches.match(r).then((hit) => hit || fetch(r).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(r, copy)) }
        return res
      }))
    )
    return
  }

  // Páginas y demás: red primero, caché si no hay conexión.
  e.respondWith(
    fetch(r).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(r, copy)) }
      return res
    }).catch(() => caches.match(r).then((hit) => hit || (r.mode === 'navigate' ? caches.match('/') : Response.error())))
  )
})

// Avisos del navegador (solo mientras la app o la PWA está abierta). No hay avisos con la app cerrada.
import { store } from './lib'

export const notifySupported = () => typeof Notification !== 'undefined'
export const notifyPerm = () => (notifySupported() ? Notification.permission : 'unsupported')
export const notifyOn = () => store.get('obra.notify', false) === true && notifyPerm() === 'granted'
export const setNotifyOn = (v) => store.set('obra.notify', !!v)

export async function askNotify() {
  if (!notifySupported()) return 'unsupported'
  try { return await Notification.requestPermission() } catch { return 'denied' }
}

// Un aviso por elemento y por día
export async function fireNotify(key, title, body, today) {
  if (!notifyOn()) return false
  const seen = store.get('obra.notified', {})
  if (seen.day !== today) { seen.day = today; seen.keys = [] }
  if ((seen.keys || []).includes(key)) return false
  seen.keys = [...(seen.keys || []), key].slice(-200)
  store.set('obra.notified', seen)
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.()
    if (reg?.showNotification) await reg.showNotification(title, { body, icon: '/icon-192.png', tag: key })
    else new Notification(title, { body, icon: '/icon-192.png', tag: key })
    return true
  } catch { try { new Notification(title, { body }); return true } catch { return false } }
}

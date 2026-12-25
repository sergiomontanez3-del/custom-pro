// Verificación de firma de webhooks de Stripe (HMAC-SHA256, sin SDK).
// https://docs.stripe.com/webhooks#verify-manually
const enc = new TextEncoder()
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')

export async function hmacHex(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(msg)))
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

/** true solo si la cabecera Stripe-Signature es válida y reciente (tolerancia 5 min). */
export async function verifyStripe(payload: string, header: string | null, secret: string, nowSec = Math.floor(Date.now() / 1000), tolerance = 300): Promise<boolean> {
  if (!header || !secret) return false
  const parts = header.split(',').map((p) => p.trim().split('='))
  const t = parts.find((p) => p[0] === 't')?.[1]
  const sigs = parts.filter((p) => p[0] === 'v1').map((p) => p[1])
  if (!t || !sigs.length || !/^\d+$/.test(t)) return false
  if (Math.abs(nowSec - Number(t)) > tolerance) return false
  const expected = await hmacHex(secret, `${t}.${payload}`)
  return sigs.some((s) => safeEqual(s, expected))
}

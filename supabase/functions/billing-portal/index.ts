// Abre el portal de Stripe: cambiar de plan, actualizar tarjeta, descargar facturas, cancelar. Solo administradores.
// Secretos: STRIPE_SECRET_KEY, SITE_URL.  Activa el portal en Stripe: Settings > Billing > Customer portal.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const sb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return json({ error: 'No autenticado / Not signed in' }, 401)
    const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: prof } = await db.from('profiles').select('role,companies(stripe_customer_id)').eq('id', user.id).single()
    if (!prof || prof.role !== 'admin') return json({ error: 'Solo administradores / Admins only' }, 403)
    const customer = (prof as any).companies?.stripe_customer_id
    if (!customer) return json({ error: 'Aún no hay suscripción / No subscription yet' }, 400)

    const r = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('STRIPE_SECRET_KEY')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ customer, return_url: `${Deno.env.get('SITE_URL')}/` }),
    })
    const out = await r.json()
    if (!r.ok) return json({ error: out?.error?.message ?? 'Stripe error' }, 502)
    return json({ url: out.url })
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500)
  }
})

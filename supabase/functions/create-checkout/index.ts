// Crea una sesión de Stripe Checkout para suscribirse a un plan. Solo administradores.
// Secretos: STRIPE_SECRET_KEY, STRIPE_PRICE_STARTER, STRIPE_PRICE_PRO, SITE_URL (https://tu-dominio.com)
// Opcional: STRIPE_AUTOMATIC_TAX=true (requiere configurar Stripe Tax: cobra GST/HST/PST según la dirección del cliente)
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })

async function stripe(path: string, params: Record<string, string>) {
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('STRIPE_SECRET_KEY')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  })
  const out = await r.json()
  if (!r.ok) throw new Error(out?.error?.message ?? 'Stripe error')
  return out
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const sb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return json({ error: 'No autenticado / Not signed in' }, 401)
    const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: prof } = await db.from('profiles').select('company_id,role,companies(name,trial_ends_at,stripe_customer_id,sub_status)').eq('id', user.id).single()
    if (!prof || prof.role !== 'admin') return json({ error: 'Solo administradores / Admins only' }, 403)

    const { plan } = await req.json()
    const price = plan === 'pro' ? Deno.env.get('STRIPE_PRICE_PRO') : plan === 'starter' ? Deno.env.get('STRIPE_PRICE_STARTER') : null
    const site = Deno.env.get('SITE_URL')
    if (!price || !site) return json({ error: 'Plan o SITE_URL no configurado / Plan or SITE_URL not configured' }, 400)

    const co: any = (prof as any).companies
    let customer: string | null = co.stripe_customer_id
    if (!customer) {
      const c = await stripe('customers', { email: user.email ?? '', name: co.name ?? '', 'metadata[company_id]': prof.company_id })
      customer = c.id
      await db.from('companies').update({ stripe_customer_id: customer }).eq('id', prof.company_id)
    }

    const p: Record<string, string> = {
      mode: 'subscription', customer: customer!, client_reference_id: prof.company_id,
      'line_items[0][price]': price, 'line_items[0][quantity]': '1',
      'subscription_data[metadata][company_id]': prof.company_id,
      allow_promotion_codes: 'true', locale: 'auto',
      success_url: `${site}/?billing=success`, cancel_url: `${site}/?billing=cancel`,
    }
    // Si aún le quedan días de prueba, no se le cobra hasta que termine (Stripe exige >48 h de margen).
    const trialEnd = co.sub_status === 'trialing' && co.trial_ends_at ? Math.floor(new Date(co.trial_ends_at).getTime() / 1000) : 0
    if (trialEnd > Math.floor(Date.now() / 1000) + 49 * 3600) p['subscription_data[trial_end]'] = String(trialEnd)
    if (Deno.env.get('STRIPE_AUTOMATIC_TAX') === 'true') {
      p['automatic_tax[enabled]'] = 'true'; p['customer_update[address]'] = 'auto'; p['customer_update[name]'] = 'auto'
      p['billing_address_collection'] = 'required'; p['tax_id_collection[enabled]'] = 'true'
    }
    const session = await stripe('checkout/sessions', p)
    return json({ url: session.url })
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500)
  }
})

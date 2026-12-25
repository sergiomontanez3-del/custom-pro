// Recibe los eventos de Stripe y actualiza el estado de la suscripción de la empresa.
// Secretos:  STRIPE_WEBHOOK_SECRET (whsec_...), STRIPE_PRICE_STARTER, STRIPE_PRICE_PRO
// Despliegue: supabase functions deploy stripe-webhook --no-verify-jwt   (ya indicado en supabase/config.toml)
import { createClient } from 'npm:@supabase/supabase-js@2'
import { verifyStripe } from './verify.ts'


Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const payload = await req.text()
  const ok = await verifyStripe(payload, req.headers.get('stripe-signature'), Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '')
  if (!ok) return new Response('Bad signature', { status: 400 })

  const event = JSON.parse(payload)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const planOf = (priceId?: string) => priceId && priceId === Deno.env.get('STRIPE_PRICE_PRO') ? 'pro' : priceId && priceId === Deno.env.get('STRIPE_PRICE_STARTER') ? 'starter' : null

  try {
    const obj = event.data?.object ?? {}

    if (event.type === 'checkout.session.completed' && obj.mode === 'subscription') {
      const companyId = obj.client_reference_id
      if (companyId) await db.from('companies').update({ stripe_customer_id: obj.customer, stripe_subscription_id: obj.subscription }).eq('id', companyId)
    }

    if (['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted'].includes(event.type)) {
      const sub = obj
      let companyId: string | null = sub.metadata?.company_id ?? null
      if (!companyId) {
        const { data } = await db.from('companies').select('id').eq('stripe_customer_id', sub.customer).maybeSingle()
        companyId = data?.id ?? null
      }
      if (!companyId) return new Response('company not found', { status: 200 }) // evento de otro producto: se ignora

      const price = sub.items?.data?.[0]?.price?.id
      const plan = planOf(price)
      const periodEnd = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end ?? null
      // Stripe 'trialing' = ya dejó la tarjeta: se trata como activo.
      const status = event.type === 'customer.subscription.deleted' ? 'canceled'
        : ['active', 'trialing'].includes(sub.status) ? 'active'
        : sub.status === 'past_due' ? 'past_due'
        : ['canceled', 'unpaid', 'incomplete_expired'].includes(sub.status) ? 'canceled'
        : null
      if (status) {
        const patch: Record<string, unknown> = {
          sub_status: status, sub_plan: plan, stripe_customer_id: sub.customer, stripe_subscription_id: sub.id,
          current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
          cancel_at_period_end: Boolean(sub.cancel_at_period_end),
        }
        if (plan && status !== 'canceled') { patch.plan = plan }
        if (status === 'canceled') { patch.plan = 'free' }
        const { error } = await db.from('companies').update(patch).eq('id', companyId)
        if (error) throw error
      }
    }
  } catch (e) {
    console.error('webhook error', e)
    return new Response('error', { status: 500 }) // Stripe reintenta
  }
  return new Response('ok', { status: 200 })
})

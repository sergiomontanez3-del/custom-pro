# Lanzar Custom Pro al público (guía paso a paso)

Tiempo estimado: 2–3 horas la primera vez. Haz **todo primero en modo de prueba** (Stripe "Test mode") y solo al final pasa a cobros reales.

## 0. Qué vas a necesitar (y cuánto cuesta, aprox.)
| Servicio | Para qué | Costo |
|---|---|---|
| **Supabase** | Base de datos, usuarios y funciones de servidor | Gratis para empezar. Antes de cobrar a clientes reales, pasa a **Pro (≈US$25/mes)** para tener respaldos automáticos |
| **Netlify** | Publica la página web | Gratis al inicio |
| **Stripe** | Cobra las suscripciones | Sin mensualidad; comisión por cobro (≈2.9 % + 30¢ por tarjeta; verifica la tarifa vigente) |
| **Dominio** | Tu dirección (tuempresa.com) | ≈ CA$15–25 al año |

Las llaves (claves secretas) **nunca** se pegan en la página web ni se suben a GitHub. Van como "secrets" de Supabase.

## 1. Base de datos (Supabase)
1. Crea el proyecto en supabase.com. **Región: Canada (Central)** si está disponible (privacidad de datos canadienses).
2. SQL Editor → pega todo `supabase/schema.sql` → Run. (¿Ya tenías una versión anterior? Ejecuta solo las migraciones que falten: v2, v3, v4, v5.)
3. Authentication → URL Configuration: **Site URL** = `https://tu-dominio.com`; en **Redirect URLs** agrega la misma dirección.
4. Authentication → Providers: deja Email activo y **Confirm email** encendido.
5. **Importante:** el correo que trae Supabase por defecto envía muy pocos mensajes por hora. Antes de abrir al público configura tu propio correo (Authentication → SMTP Settings; sirven Resend, Postmark o Brevo, con plan gratis).
6. Project Settings → API: copia **Project URL** y la clave **anon public** (van en Netlify, paso 4).

## 2. Cobros (Stripe)
1. Crea tu cuenta en stripe.com (país: Canadá) y completa la verificación del negocio.
2. Mantén el interruptor **Test mode** encendido.
3. Product catalog → crea 2 productos con precio **mensual recurrente en CAD**: *Esencial* (29) y *Pro* (59). Si cambias los precios, cámbialos también en `src/pricing.js` (solo es el texto que ve el cliente).
   Copia el **Price ID** de cada uno (empieza con `price_`).
4. Settings → Billing → **Customer portal** → actívalo (cambio de plan, tarjeta, facturas, cancelación).
5. Opcional pero recomendable: **Stripe Tax** para cobrar GST/HST/PST automáticamente. Si lo activas, pon `STRIPE_AUTOMATIC_TAX=true` en el paso 3. Consulta con tu contador cuándo debes registrarte para GST/HST (en Canadá, normalmente al superar CA$30,000 en 4 trimestres seguidos).
6. Developers → API keys: copia la **Secret key** (`sk_test_...`).

## 3. Funciones de servidor (Supabase CLI)
Instala la CLI (supabase.com/docs/guides/cli) y, dentro de la carpeta del proyecto:
```
supabase login
supabase link --project-ref TU-PROYECTO
supabase secrets set STRIPE_SECRET_KEY=sk_test_...
supabase secrets set STRIPE_PRICE_STARTER=price_...
supabase secrets set STRIPE_PRICE_PRO=price_...
supabase secrets set SITE_URL=https://tu-dominio.com
# opcional: supabase secrets set STRIPE_AUTOMATIC_TAX=true
supabase functions deploy create-checkout
supabase functions deploy billing-portal
supabase functions deploy stripe-webhook
```
Ahora el **webhook** (así Stripe avisa a tu app cuando alguien paga):
1. Stripe → Developers → Webhooks → Add endpoint.
2. URL: `https://TU-PROYECTO.supabase.co/functions/v1/stripe-webhook`
3. Eventos: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`.
4. Copia el **Signing secret** (`whsec_...`) y guárdalo: `supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...`

## 4. Publicar la página (Netlify)
1. Sube la carpeta `obra` a un repositorio privado de GitHub.
2. Netlify → Add new site → Import from Git. Ya trae `netlify.toml` (build, redirecciones y cabeceras de seguridad).
3. Site settings → Environment variables, agrega: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_LEGAL_NAME`, `VITE_SUPPORT_EMAIL`, `VITE_LEGAL_PROVINCE`.
4. Domain management → agrega tu dominio. Netlify activa HTTPS solo (la instalación como app lo exige).
5. Vuelve a Supabase y confirma que **Site URL** y `SITE_URL` usan ese dominio.

### 4b. Alternativa: Vercel
El proyecto trae `vercel.json` (build, redirección de páginas y las mismas cabeceras de seguridad). Vercel → Add New Project → importa el repositorio → agrega las mismas variables de entorno. Usa **Netlify o Vercel, no los dos**.

### 4c. Página de inicio y precio fundador (opcional)
- La página pública de inicio está en `https://TU-DOMINIO/#/inicio`.
- Para mostrar una tarjeta de **precio fundador**, crea un Payment Link en Stripe y ponlo en `VITE_FOUNDER_LINK` (debe empezar con `https://buy.stripe.com/`). Detalles en `docs/LANZAMIENTO.md`.

## 5. Lista de pruebas (en modo de prueba de Stripe)
- [ ] Crear cuenta nueva → llega el correo de confirmación → entras y ves "Prueba gratis · 14 días".
- [ ] Ajustes → **Elegir Pro** → en Stripe usa la tarjeta de prueba `4242 4242 4242 4242`, cualquier fecha futura y cualquier CVC.
- [ ] Al volver, en unos segundos Ajustes muestra el plan Pro y la fecha de renovación (si no, revisa Webhooks → Recent deliveries en Stripe).
- [ ] "Facturas, tarjeta y cancelar" abre el portal de Stripe. Cancela → la app dice "Tu suscripción termina el…".
- [ ] Simula una prueba vencida (SQL Editor): `update companies set sub_status='trialing', trial_ends_at = now() - interval '1 day' where name='TU EMPRESA';` → la app muestra "Tu prueba terminó", se puede descargar los datos y no se puede guardar.
- [ ] Tarjeta que falla: `4000 0000 0000 0341` → debe aparecer el aviso de pago pendiente.
- [ ] Plan Esencial: no aparece la pestaña Nómina. Plan Pro: sí.
- [ ] Registrar un operador con el código de invitación: no ve precios ni nómina.
- [ ] Botón **Comentarios** → el mensaje aparece en Supabase → Table Editor → `feedback`.
- [ ] Instalar como app (Chrome/Edge: botón "Instalar app"; iPhone: Compartir → Añadir a pantalla de inicio).

## 6. Pasar a cobros reales
1. Stripe: apaga Test mode. Repite el paso 2.3 (productos y precios) y 2.4 (portal) en modo real, y crea el webhook real (paso 3).
2. Actualiza los secrets con las llaves **live**: `STRIPE_SECRET_KEY` (`sk_live_...`), `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_PRO`, `STRIPE_WEBHOOK_SECRET`.
3. Haz una compra real pequeña con tu propia tarjeta y cancélala (te devuelves el cobro desde Stripe).

## 7. Antes de abrir al público (legal y negocio)
- [ ] Completa `VITE_LEGAL_NAME`, `VITE_SUPPORT_EMAIL` y `VITE_LEGAL_PROVINCE`.
- [ ] **Pide a un abogado que revise** `Términos` y `Privacidad` (`src/Public.jsx`): son una base razonable, no asesoría legal. Revisa en especial: 90 días de conservación de datos, política de reembolsos y límite de responsabilidad.
- [ ] Registro del negocio y cuenta bancaria comercial en la provincia donde operas.
- [ ] Consulta con un contador sobre GST/HST y el ingreso de las suscripciones.
- [ ] Un correo de soporte que de verdad leas.

## 8. Operar durante el periodo de prueba
- **Comentarios:** Supabase → Table Editor → `feedback`.
- **Quién se registró y su estado:** Table Editor → `companies` (columnas `sub_status`, `sub_plan`, `trial_ends_at`).
- **Regalar acceso Pro a un cliente piloto:** `update companies set sub_status='active', sub_plan='pro', current_period_end=null where name='EMPRESA';` (sin fecha de fin = sin cobro).
- **Alargar una prueba:** `update companies set trial_ends_at = now() + interval '14 days' where name='EMPRESA';`
- **Si una llave se filtra:** recréala en Stripe/Supabase y actualiza el secret.

## Qué NO está probado aún
Todo el flujo con Stripe real (incluido el Payment Link fundador), el despliegue de las funciones, Vercel y las cabeceras de seguridad en Netlify solo se probaron por partes (la verificación de firma del webhook y las reglas de la base de datos sí se probaron en local). Por eso el paso 5 es obligatorio antes de cobrar.


## Pendientes y Cobros (v13)
Si ya tenías la base de datos creada, ejecuta **una vez** `supabase/migration_v6.sql` en Supabase → SQL Editor (se puede repetir sin daño). Instalaciones nuevas: `schema.sql` ya lo incluye. Sin este paso la pestaña muestra un aviso en rojo. Los operadores no pueden ver ni crear cobros (lo impide la base de datos, no solo la pantalla). Avisos: solo con la app abierta.

### Proveedores, Inventario y Cronograma (v14)
Si ya tenías la base creada, ejecuta **una vez** `supabase/migration_v7.sql` (se puede repetir). Instalaciones nuevas: `schema.sql` ya la incluye. Para el tiempo real, el script agrega las tablas a la publicación `supabase_realtime`; si tu proyecto no la tiene, la app igual funciona y se actualiza al volver a la pantalla.


> v13.2: el lector de planos con IA ya no existe. No hay llave de Anthropic, ni función `analyze-plan`, ni gasto por uso. Si ya habías desplegado `analyze-plan`, puedes borrarla desde Supabase → Edge Functions. Vuelve a desplegar `stripe-webhook` (`supabase functions deploy stripe-webhook`): ya no escribe el límite de IA.

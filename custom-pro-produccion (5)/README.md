# Custom Pro

PWA de estimación y planos para contratistas (React + Vite + Tailwind + Supabase).
Mide planos, calcula materiales por etapa, controla herramientas y genera propuestas con portada para el cliente.

## Puesta en marcha
1. **Base de datos** — Supabase > SQL Editor:
   - Proyecto nuevo: pega y ejecuta `supabase/schema.sql`.
   - Ya usabas la v1: ejecuta en orden `migration_v2.sql` hasta `migration_v7.sql` (conserva tus datos).
   - Ya usabas una versión anterior: ejecuta solo las migraciones que falten, en orden (v4 = nómina, v5 = suscripciones, v6 = Pendientes y Cobros).
   En Auth > Providers deja Email activo.
2. `cp .env.example .env` y completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. `npm install && npm run dev`
4. Producción: `npm run build` y sube `dist/` a Netlify/Vercel (HTTPS obligatorio para la PWA). `netlify.toml` ya incluido.

## Nómina y Excel (solo administrador)
1. SQL Editor: ejecuta `supabase/migration_v4.sql` (instalación nueva: ya viene en `schema.sql`).
2. Pestaña **Nómina**: empleados, horas por día, extras, vacaciones, CPP/CPP2, EI, impuesto estimado, recibos imprimibles y remesas estimadas.
3. **Exportar a Excel**: libro `.xlsx` con fórmulas vivas (celdas azules = datos editables) y hoja de parámetros. También hay Excel del presupuesto en Materiales.
Es una **estimación**, no un sistema de nómina certificado: los parámetros 2026 son valores de partida editables; confírmalos cada año con la CRA. Quebec (QPP/QPIP) no está soportado. No guardes números de seguro social (SIN).

## Calculadoras
Escaleras (con verificación contra el NBC 2020), pies y pulgadas, concreto, techo y madera, escala de planos y conversiones. Escaleras y concreto pueden enviar su lista de materiales a la obra.

## Lanzamiento público y cobros
Ver **DEPLOY.md**: Supabase, Stripe (suscripciones mensuales con 14 días de prueba), Netlify, dominio, lista de pruebas y requisitos legales. Migración nueva: `supabase/migration_v5.sql` (prueba gratis, planes, comentarios).

## Lista de precios y catálogo
Ajustes → *Lista de precios*: descarga tu catálogo (Excel/CSV), edítalo y súbelo con vista previa. El catálogo inicial trae 98 materiales; los que no se calculan solos se agregan desde Materiales → *Tomar del catálogo*.

## Hoja de ruta, QuickBooks y validación
Ver **docs/LANZAMIENTO.md**: fases V0/V1/V2, CSV para QuickBooks (propuesta y nómina), precio fundador con Payment Link, guion de video y de entrega asistida, y lista de precisión con tus presupuestos reales. Las pruebas de cálculo se ejecutan con `npm test`. Página de inicio pública: `#/inicio`.

## Roles
- **Administrador**: el primer usuario de cada empresa. Ve precios, guarda obras, genera propuestas, gestiona catálogo, equipo y herramientas.
- **Operador**: se registra con el *código de invitación* (Ajustes → Equipo). Ve cantidades, mide planos y retira/devuelve herramientas. **No recibe los precios desde la base de datos** (vista `materials_basic`).

## Qué cambió en esta versión
Ver `MEJORAS.md` (análisis completo, bugs corregidos y siguientes pasos).

## Estructura
`src/App.jsx` estado y navegación · `Auth.jsx` portada/acceso · `Calc.jsx` obra · `Plans.jsx` medición · `Materials.jsx` · `Tools.jsx` · `Proposal.jsx` (PDF cliente) · `Projects.jsx` · `Settings.jsx` · `lib.js` fórmulas y totales · `data.js` catálogo/impuestos · `i18n.js` textos ES/EN.
- v13: pestaña Pendientes y Cobros (ver MEJORAS.md). Requiere migration_v6.sql.
- v14: proveedores por provincia, inventario en tiempo real, cronograma y conteos en planos. Requiere migration_v7.sql.

- v13.2: el lector de planos con IA fue eliminado por completo (código, función de servidor, pruebas y textos). Planos conserva la medición en pantalla.

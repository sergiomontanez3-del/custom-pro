# Custom Pro: guía de validación y lanzamiento (hoja de ruta aplicada)

Este documento convierte la **Hoja de Ruta** en pasos concretos y dice qué ya está hecho en la app.

## 1. Fases y estado

| Fase | Qué incluye | Estado |
|---|---|---|
| **V0 / MVP** | Obras guardadas, catálogo de precios editable, márgenes e impuestos, propuesta imprimible/PDF, **CSV para QuickBooks** | Hecho |
| **V1** | Cuentas, base de datos en la nube, roles (administrador/operador), suscripción mensual con prueba gratis | Hecho (falta que tú lo publiques: ver `DEPLOY.md`) |
| **V2** | Integración directa con la API de QuickBooks Online (OAuth) | **No construido a propósito** (ver sección 3) |

Sobre la recomendación de no construir cobros automáticos antes de tener clientes: el sistema de suscripciones ya está hecho, así que no cuesta nada tenerlo. Pero para los primeros 5 a 20 contratistas puedes usar el camino simple de la sección 2 y activar el cobro automático después.

## 2. Validación rápida con los primeros contratistas

1. **Página de inicio:** comparte `https://TU-DOMINIO/#/inicio`. Tiene la promesa "Del plano al presupuesto en minutos", capturas reales y el botón de prueba gratis.
2. **Precio fundador con enlace de pago:**
   - En Stripe: *Payment Links → New*. Crea un producto (por ejemplo "Custom Pro, acceso fundador") con el precio que decidas, mensual o pago único.
   - Copia el enlace (empieza con `https://buy.stripe.com/`) y ponlo en Netlify o Vercel como variable `VITE_FOUNDER_LINK`. Opcional: `VITE_FOUNDER_TEXT` con el título de la tarjeta. Vuelve a publicar.
   - La tarjeta de precio fundador aparece sola en la página de inicio. Si dejas la variable vacía, no aparece.
3. **Entrega asistida (el enlace de pago no crea la cuenta):** pídele a cada cliente que, antes o después de pagar, se registre en la app con el mismo correo. Luego activa su empresa en Supabase con el SQL de `DEPLOY.md` sección 8 (*Regalar acceso Pro*) o alarga su prueba.
4. **Sesión corta con cada cliente (20 a 30 minutos):**
   - Cargar sus 15 a 30 materiales más usados con sus precios (Ajustes → Catálogo).
   - Fijar su margen y mano de obra.
   - Cotizar juntos una obra real y descargar la propuesta.
5. **Guion del video de 2 minutos para cada cliente nuevo:**
   - (0:00) Entrar y elegir el tipo de obra.
   - (0:20) Subir un plano y mostrar la lectura con las dudas marcadas.
   - (0:50) Ver materiales por etapa y ajustar un precio.
   - (1:20) Ver la propuesta para el cliente e imprimir a PDF.
   - (1:45) Descargar el CSV de QuickBooks y mostrar el aviso de respaldo.
6. **Video demo de 60 a 90 segundos para mostrar a 10 o 20 contratistas de confianza:** cotiza una remodelación de sótano o garaje, de plano a propuesta, sin cortes. Muéstralo por mensaje directo o en persona, con la pregunta "¿pagarías X al mes por esto?".
7. **Qué medir:** cuántos terminan una cotización en la primera semana, cuántos vuelven, qué piden en el botón *Comentarios* (tabla `feedback`) y cuántos pagan al terminar la prueba.

**Primera sesión con cada cliente:** pídele su lista de precios del proveedor (Excel o CSV) y súbela en Ajustes → Lista de precios. En 5 minutos tiene su catálogo con sus precios.

**Diferenciador para tu mercado:** la propuesta bilingüe. El contratista usa la app en español y el cliente recibe el documento en inglés, con el alcance, los términos y las notas escritos en cada idioma. Enséñalo primero en el video de 60 a 90 segundos.

## 3. QuickBooks

**Etapa 1 (hecha, sin costo ni API):**
- **Propuesta → CSV para QuickBooks.** Columnas: `Cliente, Concepto, Cantidad, Precio, Impuestos`, más `Tasa de impuesto (%)` y `Referencia`. Una fila por etapa de la obra; los precios ya incluyen mano de obra y margen, y no se ven precios unitarios. La suma de precios es el subtotal y la suma de impuestos es el GST/HST y PST, exactos al centavo.
- **Nómina → CSV de horas.** Columnas: `Nombre de empleado, Fecha, Horas` (una fila por empleado y día). También hay un **CSV resumen** con bruto, CPP, CPP2, EI, impuesto, neto y costo total, pensado para tu contador.
- QuickBooks cambia los nombres de columnas según el país y la herramienta de importación. Si tu importador pide otro orden o nombres, abre el CSV en Excel y reordénalo una vez; guarda esa plantilla.

**Etapa 2 (futura, no construida):** enviar propuestas como Estimates o Invoices y horas como Time Activities con OAuth. Necesita:
- Una cuenta de Intuit Developer.
- Un servidor propio que guarde el Client ID y el Client Secret (nunca en el navegador).
- Pruebas en el sandbox de Intuit.

Conviene hacerla solo cuando varios clientes pidan la integración.

**Aviso legal (siempre visible en Nómina):** estimación de referencia y simulador de costo laboral, no sistema de nómina certificado, no reemplaza al contador. Cubre CPP, CPP2, EI, WCB/WSIB e impuesto. El mismo aviso va en el recibo, en el Excel y en la landing.

## 4. Lista de precisión antes de abrir ventas

La app ya pasa 69 pruebas automáticas (`npm test`) con valores calculados aparte: tres presupuestos de referencia, 20 000 presupuestos aleatorios (suma al centavo), tasas de las 13 provincias, conversiones pies/pulgadas/métrico, cantidades de materiales y escaleras. **Eso no reemplaza** que verifiques con presupuestos tuyos:

Para cada uno de **3 presupuestos reales que ya cobraste o cotizaste**, rellena:

| | Presupuesto 1 | Presupuesto 2 | Presupuesto 3 |
|---|---|---|---|
| Tipo de obra y provincia | | | |
| Total de materiales (tu cálculo) | | | |
| Total de materiales (Custom Pro) | | | |
| Diferencia ($ y %) | | | |
| Mano de obra, margen e impuestos coinciden | | | |
| Cantidades que no te cuadran (cuáles) | | | |

Si una diferencia pasa del 5 % en materiales, revisa primero los precios del catálogo y luego las fórmulas de esa etapa. Cuéntame cuáles son y ajusto las fórmulas.

## 5. Respaldo local

Mientras una obra no esté guardada en la nube, vive solo en el navegador de ese equipo. La app muestra un aviso amarillo con los botones *Guardar en la nube* y *Respaldo*. Pide a tus clientes que guarden cada obra en la nube.

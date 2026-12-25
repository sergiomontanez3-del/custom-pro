# Análisis y mejoras — Custom Pro

## Problemas encontrados (y ya corregidos)
| Gravedad | Problema | Solución |
|---|---|---|
| **Alta (seguridad)** | Los operadores podían leer los precios llamando a la API de Supabase; la interfaz solo los "ocultaba". | Política RLS solo-admin en `materials` + vista `materials_basic` sin precios para operadores. |
| **Alta** | Un código de invitación mal escrito creaba en silencio una empresa nueva con rol **admin**. | El trigger rechaza códigos inválidos; la UI muestra un mensaje claro. |
| Media | Un operador podía renombrar o mover herramientas por la API. | Trigger `tools_guard`. |
| Media | Podía quedar una empresa sin administrador / cambiar de empresa. | Trigger `profiles_guard`. |
| Media | El CSV se rompía con comillas (`2x4 ... 92-5/8"`) y Excel mostraba mal los acentos. | Escapado correcto + BOM UTF-8. |
| Media | App en blanco si faltaban las variables `.env`. | Pantalla de configuración. |
| Media | "Guardar en la nube" siempre creaba un duplicado y no había forma de reabrir obras. | Pestaña **Proyectos**: guardar/actualizar, abrir y borrar. |
| Media | Importar respaldo ignoraba errores y JSON inválido rompía la app. | Validación + aviso. |
| Baja | `localStorage` sin protección; un precio guardado por cada tecla; `alert()`/`prompt()`; archivo >15 MB igual se cargaba; service worker cacheaba cualquier cosa. | Almacenamiento seguro, guardado al salir del campo, avisos propios, calibración en línea, SW v2. |
| Baja | Sin recuperación de contraseña, invitación sin copiar/rotar, sin nombre del usuario. | Añadidos. |
| Baja | Código minificado en una línea, imposible de mantener. | Reescrito en módulos legibles. |

## Diseño y presentación
- **Portada de entrada** con ilustración de framing, propuesta de valor y 4 ventajas; formulario con mostrar contraseña, "tengo código" vs "crear empresa".
- Identidad nueva: logo, íconos PWA (incluye *maskable*), favicon, imagen para compartir (`og-cover.png`), tipografías Fraunces + Inter.
- Navegación inferior en móvil, indicador **sin conexión**, avisos tipo toast, estados vacíos.
- **Propuesta para el cliente** (imprimir/PDF): portada + alcance por etapa + impuestos + términos + firmas. Oculta precios unitarios y margen.

## Funciones nuevas
Descuento de puertas/ventanas, materiales extra, tarjetas por etapa con subtotales, impuestos editables (13 provincias/territorios), historial de herramientas, equipo y roles, código de invitación rotativo, medición con etiquetas, deshacer, atajos de teclado y múltiples trazos acumulados.

## Pendiente recomendado (próximos pasos)
1. **Verificar las fórmulas** con un presupuesto real tuyo: son estimaciones (no cubren techo, puertas, ventanas, concreto, clavos/tornillos, instalación eléctrica).
2. Verificar tasas de impuestos y precios: cambian; los del catálogo son solo de partida.
3. PDF de planos (hoy solo PNG/JPG) con pdf.js.
4. Cola de cambios sin conexión (hoy se puede calcular offline, pero guardar en la nube requiere internet).
5. Pruebas automáticas de `lib.js` y de las políticas RLS.
6. Para monetizar: plan por empresa (p. ej. gratis 1 obra guardada, de pago ilimitado) con Stripe + límite en la base de datos.


---
# Versión 3 — lector de planos y obra completa en madera

## Lector de planos con IA
- Acepta **PDF** (se envía completo) y **JPG/PNG** (se envía la hoja entera y, en "lectura detallada", 4 acercamientos para cotas pequeñas).
- Lee cuadro de título (cliente, dirección, revisión), notas, alturas de cielo, **cotas escritas**, ventanas y puertas (tamaño, cantidad, antepecho), y deduce el **alcance por oficio**.
- Marca lo que **falta confirmar** (notas "Confirm", cotas contradictorias, plano sin firmar) y lo que es **supuesto**; si el plano dice "do not scale" usa solo cotas escritas y deja en blanco lo que no se puede deducir.
- Tú revisas y editas la lectura (medidas, aberturas, cantidades) y la aplicas a la obra: se rellenan medidas, aberturas por tamaño, alcance de trabajo y pendientes, que luego salen en la propuesta.
- Probado con el plano adjunto "Window proposal side of house": ver `src/sample.js` (botón "Ver ejemplo de lectura").
- Control de costo: límite mensual por empresa + registro de uso (`ai_usage`).

## Obra completa en madera
Nuevas etapas y fórmulas: estructura de piso (viguetas, rim), techo (cerchas, OSB, underlayment, tejas, drip edge, aislante de ático), revestimiento exterior, dinteles/ventanas/puertas, molduras, e instalaciones como asignación por sq ft. Muros ahora separados en exteriores e interiores, altura >8.5 ft usa montantes largos, y las aberturas se descuentan del muro.

## Para sistematizar y diversificar
- **Tipo de obra** (nueva, renovación, ventanas y puertas, techo, pisos, pintura, drywall) con etapas incluidas ajustables: ya no se cotiza framing en un trabajo de ventanas.
- **Estado de la cotización** (borrador, enviada, aprobada, perdida) visible en Proyectos.
- Aviso de líneas sin precio antes de enviar; pendientes por confirmar y supuestos visibles solo para ti.

## Limitaciones honestas
- La lectura con IA **no se probó contra el servicio real** (no hay llave ni red en mi entorno): se probó el flujo de la app con una respuesta simulada. Haz una primera lectura con un plano que ya conozcas y compara.
- Un plano de ventanas no trae muros ni áreas: la IA debe dejarlos en blanco; para obra nueva necesita plantas con cotas.
- Los PDF se leen completos pero no se pueden medir a mano en pantalla (hacerlo requiere convertir la hoja a imagen).
- Las fórmulas de techo/piso son estimaciones de partida: no sustituyen el diseño estructural ni el cálculo de un proveedor de cerchas/viguetas.


# v4 — Custom Pro
- **Nombre e imagen:** la app ahora es *Custom Pro* (se conserva el ícono de la casa).
- **Nómina + Excel:** módulo de nómina semanal con horas, extras, CPP/CPP2/EI, recibos y remesas; exportación `.xlsx` con fórmulas (verificada recalculando en LibreOffice: coincide con la app) y Excel del presupuesto.
- **Calculadoras:** escaleras (código NBC), pies-pulgadas, concreto, techo/madera, escala y conversiones.
- **Lector de planos más fiable:** transcripción de cotas + cálculo en código, validaciones de coherencia, revisión doble opcional, respuestas a dudas con relectura, clasificación de hojas.
- **Pendiente / límites:** la lectura con IA y la función `analyze-plan` actualizada no se ejecutaron contra el servicio real; la nómina es estimada (impuesto sobre la renta como % fijo, sin QPP, sin reglas diarias de horas extra de BC/AB); los PDF aún no se miden a mano en pantalla.

# v5 — Lanzamiento público
- **Cobro:** suscripciones mensuales con Stripe (Esencial CA$29, Pro CA$59, editables), 14 días de prueba sin tarjeta, portal de facturación, estado de pago atrasado con 3 días de gracia.
- **Seguridad del cobro:** el estado de la suscripción solo lo escribe el servidor (webhook con firma verificada); la base de datos bloquea escribir cuando la cuenta venció (los datos siguen visibles y descargables) y limita la nómina al plan Pro.
- **Cara pública:** precios, términos y privacidad (plantillas para revisar con un abogado), aceptación al registrarse, instalación como app, botón de comentarios.
- **Probado:** reglas de la base de datos en un Postgres local, verificación de firma del webhook, cabeceras de seguridad contra la app. **No probado:** el flujo real con Stripe, el despliegue de las funciones y Netlify (ver DEPLOY.md, sección 5).


## v7: hoja de ruta aplicada
- **QuickBooks (etapa 1):** CSV de propuesta (Cliente, Concepto, Cantidad, Precio, Impuestos) y CSV de horas y resumen de nómina. Sumas exactas al centavo.
- **Aviso legal de nómina permanente** (pantalla, recibo, Excel) con CPP, CPP2, EI, WCB/WSIB e impuesto.
- **Aviso de respaldo local** en obras no guardadas en la nube.
- **Error corregido:** en ~3 de cada 10 presupuestos el total mostrado podía diferir 1 centavo de la suma de sus partes. Ahora todo se redondea una vez, en centavos enteros (pantalla, propuesta, Excel y CSV).
- **Error corregido:** en pantallas de 1280 px la tabla de Nómina se cortaba y escondía el botón del recibo.
- **Pruebas:** `npm test` (69 comprobaciones, con valores calculados aparte).
- **Página de inicio pública** (`#/inicio`) con capturas reales, tarjeta opcional de precio fundador y botón de prueba gratis.
- **Vercel:** `vercel.json` como alternativa a Netlify.

## v8: propuesta bilingüe
- **Idioma de la propuesta independiente** del idioma de la app: tú trabajas en español y el cliente recibe el PDF en inglés (o al revés). El selector está en Propuesta y se guarda con la obra.
- Cambian en el documento: portada, etapas, totales, fechas, títulos, firmas y los términos estándar.
- **Textos que escribes tú** (términos, notas y cada línea del alcance) se guardan por idioma. Si falta una línea en inglés, la pantalla avisa cuántas faltan y las escribes ahí mismo.
- **Lector de planos:** ahora devuelve cada trabajo del alcance en español y en inglés. **Hay que volver a desplegar `analyze-plan`**; sin eso, las obras nuevas traerán el alcance solo en español y tendrás que escribir el inglés.
- Obras anteriores: siguen funcionando; el alcance en inglés queda por escribir.
- No hay traducción automática de textos libres: lo que escribes tú, lo escribes en cada idioma. A propósito: una mala traducción en un contrato cuesta más que escribirla una vez.

## v9: lista de precios y catálogo ampliado
- **Importar precios desde Excel o CSV** (Ajustes → Lista de precios). Descargas tu catálogo, cambias los precios en Excel y lo vuelves a subir; también puedes subir la lista de tu proveedor. Las filas se emparejan por código, SKU o nombre.
- **Vista previa antes de guardar:** ves cuántos precios cambian, cuáles son nuevos y cuáles se omiten (y por qué). Los cambios de más del 50 % se marcan como posible error. Puedes desmarcar filas.
- Lee `.xlsx` y `.csv` (separador coma, punto y coma o tabulador; precios como `$1,234.56` o `1.234,56`). El `.xls` antiguo no se lee: guárdalo como `.xlsx`. Máximo 5 MB.
- **Catálogo ampliado a 98 materiales** (antes 32): fijaciones y consumibles, sótano y aislamiento, baño, cocina, terraza, garaje y exterior, pisos y pintura extra, servicios y alquileres (permiso, contenedor, flete, andamio).
- Los materiales nuevos **no se calculan solos**: se agregan a la obra desde Materiales → "Tomar del catálogo" (ahora con búsqueda y grupos) y tú pones la cantidad. Los 32 originales siguen calculándose desde las medidas.
- Los precios nuevos son de referencia y puede que estén desactualizados: ajústalos con tu proveedor.
- Si ya tenías catálogo, la app muestra el aviso "Tu catálogo no tiene los materiales nuevos": al pulsarlo se agregan sin tocar tus precios.

## v10: más carácter de obra
- **Un color por etapa** (cada etapa tiene el color de su material típico: concreto, madera, aislante rosa, techo naranja, ventanas azul, etc.). Se ve en las etapas de la obra, en el resumen del total y en las cabeceras de Materiales. El texto sobre cada color se elige para que se lea bien.
- **Fondo de papel de plano** (cuadrícula tenue) y títulos de página con barra amarilla.
- **Tarjetas con borde superior oscuro**, cabeceras de tabla en banda con línea gruesa (como una hoja de especificaciones) y tira de precaución en la tarjeta del total.
- Colores nuevos disponibles: acero, azul de plano, naranja de seguridad, madera y concreto. Las etiquetas (pills) ahora son azul de plano.
- No cambió ninguna función. La impresión y el PDF no llevan la cuadrícula.


## v11 — Auditoría profunda y nuevas funciones

**Auditoría (qué se encontró y se corrigió)**
- Se probó el motor con entradas hostiles (vacías, nulas, negativas, infinitas, absurdas). Hallazgos corregidos:
  - `totals()` daba NaN con precio o porcentajes vacíos → ahora los coacciona y nunca devuelve negativos.
  - Escaleras: una altura absurda podía congelar la pestaña (bucle sin tope) y los parámetros nulos lanzaban error → fórmula cerrada y límites de rango.
  - Concreto: devolvía valores no finitos con entradas vacías → ahora usa 0.
  - Nómina: horas, tarifa, deducciones o impuesto negativos producían pagos negativos → se limitan (horas 0–24 por día, impuesto 0–100 %, sin negativos).
- Accesibilidad: el texto gris claro (contraste 2.9–4.4:1) se oscureció para llegar a 4.5:1 o más; el selector de rol ahora tiene etiqueta.
- 168 pruebas automáticas (antes 103). Las nuevas cubren entradas hostiles, imprevistos, calendario de pagos y presupuestado vs real.

**Funciones nuevas**
- **Imprevistos (%)**: reserva sobre materiales + mano de obra; el margen se calcula encima. Sale en Obra, Materiales y en el Excel (recalculado en LibreOffice: coincide al centavo).
- **Calendario de pagos en la propuesta**: depósito, avance y pago final; las partes suman el total exacto. Es bilingüe.
- **Retención (holdback)**: campo opcional que aparece como nota en la propuesta. La app NO trae porcentajes por provincia: la ley provincial los fija y hay que confirmarlos.
- **Presupuestado vs real** (Materiales, solo administrador): anotas lo gastado por etapa y ves diferencia, margen planeado contra margen real y las etapas que se pasaron de 10 %.
- **Foto del plano con la cámara** (celular) y botón **Compartir** de la propuesta donde el navegador lo permite.

No cambia la base de datos ni la función `analyze-plan`: los campos nuevos viajan dentro de los datos de cada obra.


## v12 — Lector de planos con IA: arreglos de fiabilidad

Solo se tocó la lectura de planos. Causas probables de que "no funcionara", ya cubiertas:
- **Demo engañosa:** en la demo, "Leer plano" siempre devolvía el mismo plano de ejemplo, sin importar el archivo. Ahora lo avisa con un cuadro rojo.
- **Errores ilegibles:** antes salían textos como "Edge Function returned a non-2xx status code". Ahora cada fallo dice la causa y cómo arreglarla (llave inválida, sin saldo, modelo inexistente, archivo demasiado grande, prueba vencida, función sin desplegar, sesión rechazada, tiempo agotado, límite mensual).
- **Botón "Probar conexión":** revisa sesión, perfil, suscripción, cupo, llave y modelo sin gastar lecturas, y muestra la versión desplegada para detectar una función vieja.
- **Verificación de sesión del gateway:** `verify_jwt = false` en `config.toml` (la función ya valida al usuario).
- **Tiempo:** Supabase corta a ~150 s. La función ahora cancela a los 138 s con un mensaje claro, reintenta una vez si Anthropic está saturado, omite la revisión doble si no queda tiempo (y no la cobra) y conserva la primera lectura si la segunda falla. Se pide una lectura más breve para que termine antes.
- **Lecturas incompletas:** si el modelo omite campos, se completan para que la pantalla no falle. Una lectura que se corta sin datos útiles no se cobra.
- **Archivos:** se avisa antes de subir si pasa de 20 MB; las imágenes de más de ~5 MB se rechazan con mensaje claro.
- Pruebas: `npm run test:fn` (31 escenarios con Supabase y Anthropic simulados) y 8 pantallas de error en navegador.

**Sin probar:** la lectura real contra Anthropic. Eso solo se puede comprobar con tu llave.

## v13 — Pendientes y Cobros
- Nueva pestaña **Pendientes** (todos los usuarios): trabajo por terminar, material por llevar a una obra y material por comprar. Cada pendiente tiene obra, fecha límite, cantidad/unidad, material del catálogo, notas y a quién se asigna (una persona o todo el equipo). Cualquier miembro puede crear y marcar como hecho; se ve quién lo completó.
- **Por comprar**: lista consolidada (suma el mismo material pedido por varias obras), marcar comprado cierra todas las solicitudes, copiar/compartir (WhatsApp).
- **Por llevar a obra**: agrupado por obra, copiar/compartir.
- **Clientes por cobrar** (solo administrador): monto, vencimiento, pagos parciales, totales por cobrar/vencido/cobrado, mensaje de cobro cortés en español o inglés (correo o WhatsApp). Dinero en centavos enteros.
- **Recordatorios**: insignia roja en el menú (vencidos + de hoy, míos o de todo el equipo; cobros para admin), aviso al entrar y avisos del navegador opcionales (un aviso por elemento y por día).
- **Límite honesto**: los avisos del navegador solo salen mientras la app/PWA está abierta. Aviso con la app cerrada (correo diario o notificaciones push) NO está construido.
- Materiales → «Crear lista de compras» (no duplica). Propuesta → «Crear cobros del calendario» (fechas hoy, +30 y +60 días, editables).
- Base de datos: `supabase/migration_v6.sql` (tablas `tasks` y `receivables` con RLS; probado en Postgres 16: 23 pruebas de permisos correctas).
- Corrección: botones de Materiales ahora saltan de línea en celular.

### v13.0.1 — auditoría profunda y correcciones
- Base de datos: nuevo blindaje (`tasks_guard`, `receivables_guard`, ya incluido en `migration_v6.sql` y `schema.sql`): nadie puede cambiar el autor o la empresa de una tarea; la obra y la persona asignada deben ser de la misma empresa; quién completó una tarea y cuándo lo sella el servidor (antes lo mandaba el navegador y se podía falsear); los pagos de un cobro deben ser una lista. 35 pruebas de permisos (antes 23), todas correctas.
- Cobros: el campo «concepto» permitía 300 caracteres pero la base solo 200 → el guardado fallaba; ahora 200 en ambos lados.
- Pendientes: ya no se pierden tareas abiertas antiguas (antes se cargaban solo las 500 más nuevas en total; ahora todas las abiertas + las 100 hechas más recientes). «Hoy» se recalcula si la app queda abierta pasada la medianoche. Mensajes de cobro con formato $2,200.00. Fechas imposibles (30 de febrero) y datos corruptos se ignoran sin romper la pantalla. «Crear lista de compras» no duplica aunque la obra aún no esté guardada.
- Revisión de toda la app: 24 combinaciones (6 estados de cuenta × 2 roles × 2 idiomas) recorriendo todas las pestañas sin errores de JavaScript, sin textos crudos/NaN; sin secretos, `innerHTML` ni `eval` en el código; todas las claves de idioma definidas.

## v13.1 — lector de planos con IA apagado por defecto
- Decisión: el lector es el mayor riesgo técnico y el único con costo por uso, así que sale de la primera prueba con clientes. No se borró código: `VITE_AI_READER=on` lo enciende (probado: con el interruptor encendido pasan sus pruebas de navegador y el bilingüe).
- Apagado: Planos conserva el medidor en pantalla; no hay tarjeta de IA en Ajustes; los precios no anuncian lecturas; la portada habla de «medir» y usa la captura de materiales; los términos y la política no mencionan IA ni a Anthropic.
- Con IA apagada, la prueba `ai_t.js` y la parte «Ver ejemplo» de `bil.js` no aplican (requieren el lector).

## v13.2 — lector de planos con IA eliminado
- Se quitó por completo: pantalla (`AIReader`), función de servidor `analyze-plan`, tabla `ai_usage` y columna `ai_monthly_limit` del esquema nuevo, pruebas de la función (`test:fn`), interruptor `VITE_AI_READER`, textos de ayuda, precios, portada, términos y política de privacidad (ya no se nombra a Anthropic).
- Se conserva la medición en pantalla de Planos y la edición manual del alcance de la propuesta. Las obras guardadas antes con datos de la IA se abren igual (sus partidas aparecen como extras normales).
- Bases ya creadas: no hace falta tocar nada; la tabla `ai_usage` y la columna quedan sin uso. Hay que volver a desplegar `stripe-webhook`.

### v14.0.0 — Proveedores por provincia, Inventario en tiempo real, Cronograma y mediciones
- **Requiere `supabase/migration_v7.sql`** (idempotente; ya incluida al final de `schema.sql`). Sin ella, las pantallas nuevas avisan y el resto de la app sigue igual.
- **Proveedores por provincia:** pestaña Inventario → Proveedores. Las 13 provincias y territorios, búsqueda, contacto con un toque. El administrador agrega proveedores y **sube catálogos de precios (CSV/Excel)** con vista previa antes de importar (actualiza precios de lo que ya existe, agrega lo nuevo). "Comparar precios" une artículos de todos los proveedores y marca el más barato. Los precios solo los ve el administrador. La app NO trae proveedores precargados: no se inventan negocios reales.
- **Inventario en tiempo real:** existencias por artículo/ubicación con mínimo; entradas, salidas (por obra) y ajustes. Las existencias solo cambian por movimientos (la base lo exige y dos personas a la vez no se pisan); las salidas no pueden dejar negativo. Cambios de un compañero aparecen solos (Realtime de Supabase; si no conecta, se actualiza al volver a la pantalla). "Por reponer" crea la compra en Pendientes sin duplicar.
- **Cronograma ligado a Pendientes:** Pendientes → Cronograma. Fases por obra (nombre, inicio, fin), línea de tiempo con marca de hoy, avance calculado con las tareas ligadas, aviso si una tarea queda fuera de las fechas de su fase.
- **Mediciones en planos (sin IA):** además de calibrar y medir muros/áreas, ahora se cuentan ventanas y puertas (exteriores/interiores) con un clic, se nombran los cuartos y se quita cualquier medida; "Enviar a la obra" llena también las cantidades de ventanas y puertas. Los PDF siguen sin medirse en pantalla (conviértelos a JPG).
- Pruebas: 275 de lógica, 31 de seguridad en Postgres local, y navegador (inventario, proveedores, catálogo, cronograma, planos, operador y móvil).

### v13.3.0 — logo nuevo (escuadra de carpintero + casa)
- El casco se sustituye por una escuadra de carpintero (medir) con una casa (la obra): `Logo` en `src/ui.jsx`, favicon, íconos PWA (incluido maskable con margen seguro), apple-touch-icon y portada social `og-cover.png`. El nombre "Custom Pro" no cambia.
- Caché del service worker `pc-v15`.

### v13.2.1 — botones que no respondían (eliminar, pausar, editar)
- Causa principal: todos los «Eliminar» usaban `window.confirm()`. Muchos visores (vistas previas incrustadas, iframes con `sandbox`) bloquean esos diálogos sin avisar y el botón parece muerto. Ahora hay un diálogo de confirmación propio dentro de la app (accesible: Escape cancela, foco en el botón, clic fuera cancela). Aplica a empleados, obras, herramientas, código de invitación, tareas y cobros.
- Empleados: «Pausar/Activar» ahora muestra una insignia «En pausa» y un aviso; «Editar» lleva a la pantalla al formulario y enfoca el nombre (antes el formulario quedaba fuera de vista en pantallas angostas y parecía que no pasaba nada); «Eliminar» avisa cuando termina.
- Solo demo: la base simulada no conservaba los cambios de obras ni herramientas (borrar no tenía efecto, agregar herramienta nacía en estado incorrecto). Corregido. En una base real de Supabase esto no ocurría.
- Pruebas nuevas: empleados (pausar, activar, editar, guardar, cancelar, eliminar) y borrados de tareas, cobros, obras y herramientas, en navegador normal y dentro de un iframe con sandbox sin permiso de diálogos.

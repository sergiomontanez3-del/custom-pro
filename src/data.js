// Datos constantes: etapas, herramientas, catálogo inicial e impuestos.
// Formato bilingüe: [español, inglés]

export const STAGES = [
  ['Preparación y base', 'Site prep & base'],
  ['Framing', 'Framing'],
  ['Envolvente y aislamiento', 'Envelope & insulation'],
  ['Drywall', 'Drywall'],
  ['Pisos y terminación', 'Flooring & trim'],
  ['Pintura', 'Paint'],
  ['Estructura de piso', 'Floor framing'],
  ['Techo', 'Roof'],
  ['Revestimiento exterior', 'Exterior cladding'],
  ['Ventanas y puertas', 'Windows & doors'],
  ['Molduras y carpintería fina', 'Trim & finish carpentry'],
  ['Instalaciones (asignación)', 'Mechanical & electrical (allowance)'],
]

// Orden cronológico de obra (los índices de STAGES no cambian para no romper catálogos ya guardados).
// Un color por etapa (materiales reales de obra) para reconocerlas de un vistazo en pantalla.
export const STAGE_COLORS = ['#8d9399', '#c58b4a', '#e5809f', '#6f8fa8', '#8a5a3b', '#4fb3a9', '#d9a441', '#f26a1b', '#b5483a', '#2b6cb0', '#8e6bbf', '#2f855a']
// Texto legible sobre el color de una etapa: oscuro o blanco, según cuál contraste más.
export const onStage = (i) => {
  const h = STAGE_COLORS[i].slice(1), c = [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.058 ? '#ffffff' : '#14171a'
}
export const ORDER = [0, 6, 1, 7, 2, 8, 9, 3, 4, 10, 5, 11]

export const TOOLS = [
  ["Nivel láser, cinta 25', chalk line, taladro percutor, sierra circular", "Laser level, 25' tape, chalk line, hammer drill, circular saw"],
  ['Clavadora de framing, compresor, speed square, ingletadora, martillo', 'Framing nailer, compressor, speed square, miter saw, hammer'],
  ['Engrapadora, cuchillo retráctil, N95, gafas, guantes', 'Hammer tacker, utility knife, N95, goggles, gloves'],
  ['Atornillador drywall, levantador de paneles, espátulas 6/10/12", lijadora de poste', 'Drywall screw gun, panel lift, 6/10/12" knives, pole sander'],
  ['Brad nailer 18GA, sierra de mesa, multi-herramienta, bloque de impacto', '18GA brad nailer, table saw, oscillating tool, pull bar'],
  ['Rodillos 9"/4", brochas angulares, bandejas, cinta de pintor, lonas', '9"/4" rollers, angled brushes, trays, painter tape, drop cloths'],
  ['Sierra circular, nivel 4\', clavadora de framing, pistola de adhesivo, tensores', 'Circular saw, 4\' level, framing nailer, subfloor adhesive gun, clamps'],
  ['Arnés y líneas de vida, clavadora de techo, cuchillo de gancho, escalera, andamio', 'Harness & lifelines, roofing nailer, hook knife, ladder, scaffold'],
  ['Cortadora de siding, clavadora de acabado, nivel, escalera, tijeras de hojalata', 'Siding cutter, finish nailer, level, ladder, tin snips'],
  ['Nivel 6\', calzas, espuma de relleno, pistola de silicón, taladro, serrucho recíproco', '6\' level, shims, foam gun, caulk gun, drill, reciprocating saw'],
  ['Ingletadora, brad nailer 18GA, cuchillo, masilla para madera, lijadora orbital', 'Miter saw, 18GA brad nailer, utility knife, wood filler, orbital sander'],
  ['Contratistas especializados (electricista y plomero con licencia)', 'Licensed subcontractors (electrician & plumber)'],
]

// [key, nombre_es, nombre_en, unidad, precio CAD de referencia, etapa, grupo]
// Los precios son solo de partida: cada empresa debe ajustarlos a su proveedor.
export const SEED = [
  ['stud', 'Montante 2x4 SPF 92-5/8"', '2x4 SPF stud 92-5/8"', 'pc', 4.2, 1, 'auto'],
  ['plate', "Solera 2x4 SPF 8'", "2x4 SPF plate 8'", 'pc', 4.9, 1, 'auto'],
  ['ptl', "Madera tratada 2x6 12'", "Pressure-treated 2x6 12'", 'pc', 19.5, 0, 'auto'],
  ['poly', 'Poly 6 mil (rollo 1000 sq ft)', '6 mil poly (1000 sq ft roll)', 'rollo', 129, 0, 'auto'],
  ['osb', 'OSB 7/16" 4x8', 'OSB 7/16" 4x8', 'hoja', 21.5, 1, 'auto'],
  ['wrap', "Housewrap 9'x100'", "Housewrap 9'x100'", 'rollo', 165, 2, 'auto'],
  ['batt', 'Aislante R-20 (106 sq ft)', 'R-20 batt (106 sq ft)', 'bolsa', 92, 2, 'auto'],
  ['dw', 'Drywall 1/2" 4x8', '1/2" drywall 4x8', 'hoja', 17.8, 3, 'auto'],
  ['mud', 'Masilla (pail 17 L)', 'Joint compound (17 L pail)', 'pail', 24, 3, 'auto'],
  ['sub', 'Subfloor OSB T&G 3/4" 4x8', 'OSB T&G subfloor 3/4" 4x8', 'hoja', 48, 4, 'auto'],
  ['lvp', 'Piso LVP (caja 20 sq ft)', 'LVP flooring (20 sq ft box)', 'caja', 58, 4, 'auto'],
  ['prim', 'Primer', 'Primer', 'galón', 38, 5, 'auto'],
  ['paint', 'Pintura de pared', 'Wall paint', 'galón', 55, 5, 'auto'],
  ['stud9', 'Montante 2x4 SPF 104-5/8"', '2x4 SPF stud 104-5/8"', 'pc', 5.6, 1, 'auto'],
  ['joist', "Vigueta de piso 2x10 SPF 16'", "2x10 SPF floor joist 16'", 'pc', 38, 6, 'auto'],
  ['rim', "Rim board 2x10 SPF 16'", "2x10 SPF rim board 16'", 'pc', 38, 6, 'auto'],
  ['truss', 'Cercha de techo (prefabricada)', 'Roof truss (prefab)', 'pc', 210, 7, 'auto'],
  ['roofsh', 'OSB 5/8" techo 4x8', '5/8" OSB roof sheathing 4x8', 'hoja', 33, 7, 'auto'],
  ['uly', 'Underlayment sintético (rollo 1000 sq ft)', 'Synthetic underlayment (1000 sq ft roll)', 'rollo', 150, 7, 'auto'],
  ['shing', 'Tejas asfálticas (paquete)', 'Asphalt shingles (bundle)', 'paquete', 48, 7, 'auto'],
  ['drip', "Drip edge 10'", "Drip edge 10'", 'pc', 9, 7, 'auto'],
  ['attic', 'Aislante de ático soplado R-50 (bolsa)', 'Blown attic insulation R-50 (bag)', 'bolsa', 32, 7, 'auto'],
  ['siding', 'Revestimiento exterior (siding)', 'Exterior siding', 'sq ft', 4.5, 8, 'auto'],
  ['hdr', "Dintel 2x10 SPF 12'", "2x10 SPF header 12'", 'pc', 34, 9, 'auto'],
  ['win', 'Ventana (unidad estándar)', 'Window (standard unit)', 'pc', 450, 9, 'auto'],
  ['dext', 'Puerta exterior', 'Exterior door', 'pc', 900, 9, 'auto'],
  ['dint', 'Puerta interior', 'Interior door', 'pc', 120, 9, 'auto'],
  ['base', 'Zócalo (baseboard)', 'Baseboard', 'ft', 1.8, 10, 'auto'],
  ['casing', 'Marcos de puertas y ventanas (casing)', 'Door & window casing', 'ft', 1.6, 10, 'auto'],
  ['elec', 'Eléctrico (asignación por sq ft)', 'Electrical (allowance per sq ft)', 'sq ft', 6, 11, 'auto'],
  ['plumb', 'Plomería (asignación por sq ft)', 'Plumbing (allowance per sq ft)', 'sq ft', 4, 11, 'auto'],
  ['hvac', 'Calefacción y ventilación (asignación por sq ft)', 'HVAC (allowance per sq ft)', 'sq ft', 7, 11, 'auto'],

  // ---- Catálogo ampliado: no se calcula solo; se agrega a la obra desde "Del catálogo" (Materiales) ----
  ['nail_fr', 'Clavos de framing 3-1/4" (caja 2,000)', 'Framing nails 3-1/4" (box of 2,000)', 'caja', 42, 1, 'fix'],
  ['scr_wood', 'Tornillos para madera #8 2-1/2" (caja 1 lb)', '#8 2-1/2" wood screws (1 lb box)', 'caja', 18, 1, 'fix'],
  ['adh', 'Adhesivo de construcción (tubo 828 ml)', 'Construction adhesive (828 ml tube)', 'tubo', 8.5, 1, 'fix'],
  ['shim', 'Calzas de madera (paquete)', 'Wood shims (pack)', 'paquete', 6, 9, 'fix'],
  ['foam', 'Espuma de poliuretano (lata)', 'Polyurethane foam (can)', 'lata', 9.5, 2, 'fix'],
  ['wrap_tape', 'Cinta para housewrap (rollo)', 'Housewrap tape (roll)', 'rollo', 17, 2, 'fix'],
  ['flash_tape', 'Cinta de flashing autoadhesiva (rollo)', 'Self-adhesive flashing tape (roll)', 'rollo', 38, 9, 'fix'],
  ['scr_dw', 'Tornillos de drywall 1-5/8" (caja 5 lb)', 'Drywall screws 1-5/8" (5 lb box)', 'caja', 32, 3, 'fix'],
  ['tape_dw', 'Cinta de papel para drywall (rollo 75 m)', 'Paper drywall tape (75 m roll)', 'rollo', 7.5, 3, 'fix'],
  ['bead', 'Esquinero metálico de drywall 8\'', 'Metal drywall corner bead 8\'', 'pc', 4.6, 3, 'fix'],
  ['nail_fin', 'Clavos de acabado 2" (caja 2,500)', 'Finish nails 2" (box of 2,500)', 'caja', 28, 10, 'fix'],
  ['caulk', 'Sellador acrílico/silicón (tubo)', 'Acrylic/silicone caulk (tube)', 'tubo', 9, 10, 'fix'],
  ['conc', 'Concreto premezclado', 'Ready-mix concrete', 'm³', 260, 0, 'basement'],
  ['rebar', 'Varilla 10M 20\'', '10M rebar 20\'', 'pc', 14, 0, 'basement'],
  ['sono', 'Tubo de concreto (Sonotube) 12" x 8\'', 'Concrete form tube (Sonotube) 12" x 8\'', 'pc', 26, 0, 'basement'],
  ['dimple', 'Membrana drenante (rollo 1.5 x 20 m)', 'Dimple drainage membrane (1.5 x 20 m roll)', 'rollo', 210, 0, 'basement'],
  ['xps2', 'Aislante rígido XPS 2" 4x8', 'XPS rigid insulation 2" 4x8', 'hoja', 46, 2, 'basement'],
  ['mw', 'Lana mineral acústica/ignífuga (bolsa)', 'Mineral wool batts, sound/fire (bag)', 'bolsa', 78, 2, 'basement'],
  ['sleeper', 'Madera tratada 2x4 8\' (soleras de sótano)', 'Pressure-treated 2x4 8\' (basement sill/sleepers)', 'pc', 9.5, 1, 'basement'],
  ['dricore', 'Subpiso DRIcore 2x2 ft', 'DRIcore subfloor panel 2x2 ft', 'pc', 11.5, 4, 'basement'],
  ['dw_mr', 'Drywall resistente a humedad 1/2" 4x8', 'Moisture-resistant drywall 1/2" 4x8', 'hoja', 24.5, 3, 'basement'],
  ['sump', 'Bomba de sumidero (sump pump) 1/3 HP', 'Sump pump 1/3 HP', 'pc', 230, 11, 'basement'],
  ['backer', 'Cement board 1/2" 3x5', 'Cement board 1/2" 3x5', 'hoja', 19, 3, 'bath'],
  ['memb', 'Membrana impermeabilizante de ducha (kit)', 'Shower waterproofing membrane (kit)', 'kit', 135, 4, 'bath'],
  ['tile', 'Cerámica / porcelanato', 'Ceramic / porcelain tile', 'sq ft', 5.5, 4, 'bath'],
  ['thinset', 'Mortero adhesivo (bolsa 22.7 kg)', 'Thinset mortar (22.7 kg bag)', 'bolsa', 26, 4, 'bath'],
  ['grout', 'Lechada (bolsa 4.5 kg)', 'Grout (4.5 kg bag)', 'bolsa', 24, 4, 'bath'],
  ['vanity', 'Mueble de baño con lavabo 36"', 'Bathroom vanity with sink 36"', 'pc', 520, 10, 'bath'],
  ['toilet', 'Inodoro', 'Toilet', 'pc', 280, 11, 'bath'],
  ['tub', 'Tina 60"', 'Bathtub 60"', 'pc', 540, 11, 'bath'],
  ['showerbase', 'Base de ducha 60x32', 'Shower base 60x32', 'pc', 620, 11, 'bath'],
  ['showervalve', 'Válvula y regadera de ducha', 'Shower valve and trim', 'kit', 280, 11, 'bath'],
  ['fan', 'Extractor de baño con ventilador', 'Bathroom exhaust fan', 'pc', 140, 11, 'bath'],
  ['faucet', 'Grifo de lavabo', 'Bathroom faucet', 'pc', 150, 11, 'bath'],
  ['cab', 'Gabinetes de cocina (por pie lineal)', 'Kitchen cabinets (per linear foot)', 'ft', 230, 10, 'kitchen'],
  ['ctop', 'Cubierta de cuarzo', 'Quartz countertop', 'sq ft', 85, 10, 'kitchen'],
  ['ksink', 'Fregadero de acero inoxidable', 'Stainless steel sink', 'pc', 320, 11, 'kitchen'],
  ['kfaucet', 'Grifo de cocina', 'Kitchen faucet', 'pc', 210, 11, 'kitchen'],
  ['hood', 'Campana extractora', 'Range hood', 'pc', 380, 11, 'kitchen'],
  ['bsplash', 'Backsplash de cerámica', 'Ceramic backsplash', 'sq ft', 12, 4, 'kitchen'],
  ['pt4x4', 'Poste 4x4 madera tratada 8\'', 'Pressure-treated 4x4 post 8\'', 'pc', 22, 8, 'deck'],
  ['pt6x6', 'Poste 6x6 madera tratada 8\'', 'Pressure-treated 6x6 post 8\'', 'pc', 62, 8, 'deck'],
  ['ptj', 'Vigueta 2x8 madera tratada 12\'', 'Pressure-treated 2x8 joist 12\'', 'pc', 29, 8, 'deck'],
  ['deckb', 'Tabla de terraza 5/4x6 madera tratada 12\'', 'Pressure-treated 5/4x6 deck board 12\'', 'pc', 26, 8, 'deck'],
  ['compdeck', 'Tabla de terraza compuesta 12\'', 'Composite deck board 12\'', 'pc', 58, 8, 'deck'],
  ['hanger', 'Soportes de viguetas (caja 50)', 'Joist hangers (box of 50)', 'caja', 82, 8, 'deck'],
  ['rail', 'Sistema de barandal (tramo 6\')', 'Railing system (6\' section)', 'tramo', 185, 8, 'deck'],
  ['scr_deck', 'Tornillos de terraza #10 3" (caja 5 lb)', 'Deck screws #10 3" (5 lb box)', 'caja', 58, 8, 'deck'],
  ['gdoor', 'Puerta de garaje aislada 9x7', 'Insulated garage door 9x7', 'pc', 1650, 9, 'garage'],
  ['dw_x', 'Drywall 5/8" Tipo X 4x8', '5/8" Type X drywall 4x8', 'hoja', 24, 3, 'garage'],
  ['gutter', 'Canalón 5" (10 ft)', '5" eavestrough (10 ft)', 'pc', 12, 8, 'garage'],
  ['dspout', 'Bajante 2x3 (10 ft)', '2x3 downspout (10 ft)', 'pc', 14, 8, 'garage'],
  ['fascia', 'Fascia de aluminio (10\')', 'Aluminum fascia (10\')', 'pc', 26, 8, 'garage'],
  ['soffit', 'Soffit ventilado (12\')', 'Vented soffit (12\')', 'pc', 24, 8, 'garage'],
  ['hw', 'Piso de madera ingeniería', 'Engineered hardwood flooring', 'sq ft', 6.5, 4, 'finish'],
  ['underlay', 'Underlay para piso flotante (rollo 100 sq ft)', 'Floating-floor underlay (100 sq ft roll)', 'rollo', 36, 4, 'finish'],
  ['trans', 'Transiciones / reducers de piso', 'Floor transitions / reducers', 'pc', 28, 4, 'finish'],
  ['ptape', 'Cinta de pintor (rollo)', 'Painter\'s tape (roll)', 'rollo', 7, 5, 'finish'],
  ['spackle', 'Masilla de relleno (spackle) 1 L', 'Spackle 1 L', 'pc', 13, 5, 'finish'],
  ['ceilp', 'Pintura de cielo (galón)', 'Ceiling paint (gallon)', 'galón', 48, 5, 'finish'],
  ['stain', 'Barniz / tinte para madera (galón)', 'Wood stain / varnish (gallon)', 'galón', 68, 5, 'finish'],
  ['permit', 'Permiso de construcción (asignación)', 'Building permit (allowance)', 'u', 600, 0, 'services'],
  ['bin', 'Contenedor de escombros 14 yd', 'Dumpster bin 14 yd', 'pc', 520, 0, 'services'],
  ['deliv', 'Flete / entrega de materiales', 'Material delivery', 'viaje', 95, 0, 'services'],
  ['scaf', 'Alquiler de andamio (semana)', 'Scaffold rental (week)', 'semana', 140, 0, 'services'],
  ['porta', 'Baño portátil (mes)', 'Portable toilet (month)', 'mes', 160, 0, 'services'],
]

export const SEED_BY_KEY = Object.fromEntries(
  SEED.map(([key, name_es, name_en, unit, price, stage, group]) => [key, { key, name_es, name_en, unit, price, stage, group }])
)


// Grupos del catálogo (para ordenar el selector "Del catálogo"). 'auto' = se calcula solo desde las medidas de la obra.
export const GROUPS = {
  auto: ['Se calcula solo desde la obra', 'Calculated automatically from the job'],
  fix: ['Fijaciones y consumibles', 'Fasteners & consumables'],
  basement: ['Sótano y aislamiento', 'Basement & insulation'],
  bath: ['Baño', 'Bathroom'],
  kitchen: ['Cocina', 'Kitchen'],
  deck: ['Terraza (deck)', 'Deck'],
  garage: ['Garaje y exterior', 'Garage & exterior'],
  finish: ['Pisos y pintura (extras)', 'Flooring & paint (extras)'],
  services: ['Servicios y alquileres', 'Services & rentals'],
  custom: ['Otros (míos)', 'Other (mine)'],
}

// Impuestos de referencia por provincia/territorio: [GST/HST %, PST/QST %].
// Las tasas cambian: el administrador puede editarlas por proyecto en la pestaña Obra.
export const PROV = {
  AB: [5, 0], BC: [5, 7], MB: [5, 7], NB: [15, 0], NL: [15, 0], NS: [15, 0], NT: [5, 0],
  NU: [5, 0], ON: [13, 0], PE: [15, 0], QC: [5, 9.975], SK: [5, 6], YT: [5, 0],
}

// Tipos de obra: qué etapas se cotizan por defecto (null = todas). Se pueden ajustar etapa por etapa.
export const JOB_TYPES = {
  new: { es: 'Construcción nueva', en: 'New build', stages: null },
  reno: { es: 'Renovación interior', en: 'Interior renovation', stages: [1, 3, 4, 5, 9, 10, 11] },
  windows: { es: 'Ventanas y puertas', en: 'Windows & doors', stages: [9, 10] },
  roof: { es: 'Techo', en: 'Roofing', stages: [7] },
  floor: { es: 'Pisos', en: 'Flooring', stages: [4, 10] },
  paint: { es: 'Pintura', en: 'Painting', stages: [5] },
  drywall: { es: 'Drywall y pintura', en: 'Drywall & paint', stages: [3, 5] },
}

export const STATUS = ['draft', 'sent', 'won', 'lost']

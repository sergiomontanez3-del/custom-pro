export const PROVINCES = [
  ['BC', 'Columbia Británica', 'British Columbia'], ['AB', 'Alberta', 'Alberta'], ['SK', 'Saskatchewan', 'Saskatchewan'],
  ['MB', 'Manitoba', 'Manitoba'], ['ON', 'Ontario', 'Ontario'], ['QC', 'Quebec', 'Quebec'], ['NB', 'Nuevo Brunswick', 'New Brunswick'],
  ['NS', 'Nueva Escocia', 'Nova Scotia'], ['PE', 'Isla del Príncipe Eduardo', 'Prince Edward Island'],
  ['NL', 'Terranova y Labrador', 'Newfoundland and Labrador'], ['YT', 'Yukón', 'Yukon'],
  ['NT', 'Territorios del Noroeste', 'Northwest Territories'], ['NU', 'Nunavut', 'Nunavut'],
]
export const PROV_CODES = PROVINCES.map((p) => p[0])
export const provName = (code, lang = 'es') => { const p = PROVINCES.find((x) => x[0] === code); return p ? (lang === 'en' ? p[2] : p[1]) : code || '' }

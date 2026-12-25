// Datos del negocio. Se configuran con variables VITE_* (ver .env.example) y se usan en las páginas legales.
const env = import.meta.env || {}
export const CONFIG = {
  name: 'Custom Pro',
  legalName: env.VITE_LEGAL_NAME || 'Custom Pro',
  email: env.VITE_SUPPORT_EMAIL || 'soporte@tu-dominio.com',
  province: env.VITE_LEGAL_PROVINCE || 'British Columbia',
  trialDays: 14,
  // Enlace de pago fundador (Stripe Payment Link). Solo se acepta un enlace https://buy.stripe.com/…
  founderLink: /^https:\/\/buy\.stripe\.com\//.test(env.VITE_FOUNDER_LINK || '') ? env.VITE_FOUNDER_LINK : '',
  founderText: env.VITE_FOUNDER_TEXT || 'Precio fundador',
  updated: '2026-12-18',
}

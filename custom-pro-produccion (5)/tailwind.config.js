/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1c2024',
        pine: '#2a3036',
        deep: '#14171a',
        sand: '#e9e7e1',
        paper: '#f3f2ee',
        ochre: '#ffc20e',
        rust: '#a85d00',
        steel: '#5a6872',
        blueprint: '#1d4e89',
        safety: '#f26a1b',
        timber: '#c58b4a',
        concrete: '#c9cbc9',
      },
      fontFamily: {
        display: ['"Barlow Condensed"', '"Arial Narrow"', 'Impact', 'sans-serif'],
        sans: ['Inter', 'system-ui', '"Segoe UI"', 'sans-serif'],
      },
      boxShadow: { soft: '0 1px 2px rgba(20,23,26,.07), 0 6px 18px rgba(20,23,26,.07)' },
    },
  },
  plugins: [],
}

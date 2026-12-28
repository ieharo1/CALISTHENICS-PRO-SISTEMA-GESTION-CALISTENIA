/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Figtree', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Figtree', 'system-ui', 'sans-serif'],
      },
      colors: {
        // color de marca de cada gimnasio, inyectado como variable CSS
        brand: {
          DEFAULT: 'rgb(var(--brand) / <alpha-value>)',
          soft: 'rgb(var(--brand) / 0.15)',
        },
        // grafito acero: base azulada, no negro puro
        ink: {
          950: '#0F131A',
          900: '#151A23',
          850: '#1A2029',
          800: '#222936',
          700: '#2D3544',
          600: '#3C4557',
          500: '#6E798E',
          400: '#98A2B5',
          300: '#CBD2DD',
          100: '#F0F3F7',
        },
        // papel de tiza para las ilustraciones de ejercicios
        chalk: { DEFAULT: '#F2F0EA', line: '#E2DED3' },
        ok: '#34D399',
      },
      borderRadius: {
        card: '18px',
        hero: '28px',
      },
      boxShadow: {
        glow: '0 10px 30px -10px rgb(var(--brand) / 0.65)',
        lift: '0 1px 0 0 rgb(255 255 255 / 0.04) inset, 0 20px 40px -24px rgb(0 0 0 / 0.6)',
      },
      keyframes: {
        'fade-up': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: { 'fade-up': 'fade-up .35s ease both' },
    },
  },
  plugins: [],
}

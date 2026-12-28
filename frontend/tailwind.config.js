/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        // color de marca de cada gimnasio, inyectado como variable CSS
        brand: {
          DEFAULT: 'rgb(var(--brand) / <alpha-value>)',
          soft: 'rgb(var(--brand) / 0.15)',
        },
        ink: {
          950: '#09090B',
          900: '#111114',
          850: '#16161A',
          800: '#1C1C21',
          700: '#2A2A31',
          600: '#3A3A43',
          500: '#71717A',
          400: '#A1A1AA',
          300: '#D4D4D8',
          100: '#F4F4F5',
        },
      },
      boxShadow: {
        glow: '0 0 0 1px rgb(var(--brand) / 0.35), 0 8px 30px -8px rgb(var(--brand) / 0.45)',
      },
      keyframes: {
        'fade-up': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: { 'fade-up': 'fade-up .35s ease both' },
    },
  },
  plugins: [],
}

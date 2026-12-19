/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#07090F',
        navy: { 900: '#0B1120', 800: '#0F172A', 700: '#16213A' },
        line: 'rgba(255,255,255,0.08)',
        lime: { DEFAULT: '#B8FF3B', dim: '#9AD92F' },
        muted: '#8B95A7',
      },
      fontFamily: {
        ui: ['"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
        display: ['Cairo', '"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '14px' },
    },
  },
  plugins: [],
}

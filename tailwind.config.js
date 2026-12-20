/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#05070C',
        navy: { 900: '#0A0F1B', 800: '#0F1626', 700: '#172138' },
        line: 'rgba(255,255,255,0.075)',
        lime: { DEFAULT: '#B8FF3B', dim: '#9AD92F' },
        signal: '#FF3B47',
        muted: '#8B95A7',
      },
      fontFamily: {
        ui: ['"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
        display: ['Cairo', '"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '16px' },
    },
  },
  plugins: [],
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#030604',
        navy: { 900: '#08110c', 800: '#0d1a12', 700: '#14261b' },
        line: 'rgba(184,255,59,0.13)',
        lime: { DEFAULT: '#B8FF3B', dim: '#9AD92F' },
        signal: '#FF3B47',
        muted: '#8FA095',
      },
      fontFamily: {
        ui: ['"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
        display: ['Cairo', '"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '10px' },
    },
  },
  plugins: [],
}

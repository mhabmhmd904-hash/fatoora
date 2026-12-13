/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Tajawal', 'IBM Plex Sans Arabic', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef7f5',
          100: '#d5ece7',
          200: '#aedbd3',
          300: '#7cc3b8',
          400: '#4aa79b',
          500: '#12897c',
          600: '#0d6f65',
          700: '#0b5a52',
          800: '#0a4842',
          900: '#083a36',
        },
      },
    },
  },
  plugins: [],
}

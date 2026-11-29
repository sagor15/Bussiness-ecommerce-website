/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: { 950: '#101a17', 900: '#17251f', 800: '#24372e' },
        gold: { 300: '#e8cf91', 400: '#d8b76e', 500: '#bd9650' }
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui'] }
    }
  },
  plugins: []
};

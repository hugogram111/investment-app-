/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      colors: {
        navy: {
          50: '#f0f5fb',
          100: '#dce8f7',
          200: '#bdd3f0',
          300: '#8fb3e6',
          400: '#5b8dd9',
          500: '#3a6fca',
          600: '#2a57ae',
          700: '#23468d',
          800: '#1e3a72',
          900: '#16294e',
          950: '#0d1a35',
        },
        sky2: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
        },
      },
      boxShadow: {
        pop: '0 4px 16px rgba(13, 26, 53, 0.10)',
        glow: '0 0 0 1px rgba(58, 111, 202, 0.15), 0 8px 24px rgba(13, 26, 53, 0.10)',
      },
    },
  },
  plugins: [],
};

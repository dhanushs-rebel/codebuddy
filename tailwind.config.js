/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        hand: ['"Caveat"', 'cursive'],
        ink: ['"Kalam"', 'cursive'],
        body: ['"Nunito Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        paper: {
          DEFAULT: '#faf7ef',
          warm: '#f4eedf',
          deep: '#eae1cc',
          line: '#d9cfba',
        },
        ink: {
          DEFAULT: '#22252e',
          soft: '#4c505c',
          faint: '#7a7b85',
        },
        pencil: {
          blue: '#3d6ea8',
          purple: '#6f5a9e',
          yellow: '#f2df9a',
          green: '#4a8a6b',
          red: '#b45b54',
        },
        night: {
          DEFAULT: '#191c24',
          sheet: '#232732',
          line: '#313745',
          ink: '#e9e5d8',
        },
      },
      boxShadow: {
        sheet: '0 1px 2px rgba(34,37,46,0.05), 0 8px 24px -10px rgba(34,37,46,0.16)',
        sticky: '2px 4px 0 rgba(34,37,46,0.08), 0 10px 20px -8px rgba(34,37,46,0.18)',
      },
      keyframes: {
        draw: { '0%': { strokeDashoffset: '400' }, '100%': { strokeDashoffset: '0' } },
        floatIn: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        pop: { '0%': { transform: 'scale(0.94)' }, '60%': { transform: 'scale(1.03)' }, '100%': { transform: 'scale(1)' } },
      },
      animation: {
        draw: 'draw 1.1s ease-out forwards',
        floatIn: 'floatIn 0.28s ease-out both',
        pop: 'pop 0.35s ease-out both',
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          0: '#121624',   // Deep midnight ink stage
          1: '#FFFDF9',   // Crisp warm paper cards
          2: '#1C2236',   // Elevated dark slate
          3: '#F6B23A',   // Warm yellow-gold highlight
          dark: '#0B0E18',
        },
        brand: {
          black: '#141B29',
          charcoal: '#283347',
          muted: '#94A3B8',
        },
        accent: {
          emerald: '#059669',
          gold: '#D97706',
          blue: '#2563EB',
          rose: '#DC2626',
        },
      },
      fontFamily: {
        display: ['Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        hard: '5px 5px 0px #F6B23A',
        'hard-sm': '3px 3px 0px #F6B23A',
        'hard-lg': '7px 7px 0px #F6B23A',
        'hard-emerald': '5px 5px 0px #059669',
        'hard-gold': '5px 5px 0px #F6B23A',
        'hard-blue': '5px 5px 0px #2563EB',
      },
    },
  },
  plugins: [],
};

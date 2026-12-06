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
          0: '#191436',   // Deep indigo-purple stage
          1: '#FFFDF9',   // Crisp warm paper cards
          2: '#231D4D',   // Elevated royal indigo
          3: '#F6B23A',   // Warm yellow-gold highlight
          dark: '#0E0B24',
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

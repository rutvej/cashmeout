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
          0: '#E8F0FE',   // CashMeOut cool sky-mist stage
          1: '#FFFFFF',   // Crisp white cards
          2: '#F1F5F9',   // Soft slate-tint
          3: '#FDE68A',   // Warm amber pick highlight
          dark: '#141B29', // Deep navy-slate ink
        },
        brand: {
          black: '#141B29',
          charcoal: '#283347',
          muted: '#526075',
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
        hard: '5px 5px 0px #141B29',
        'hard-sm': '3px 3px 0px #141B29',
        'hard-lg': '7px 7px 0px #141B29',
        'hard-emerald': '5px 5px 0px #059669',
        'hard-gold': '5px 5px 0px #141B29',
        'hard-blue': '5px 5px 0px #2563EB',
      },
    },
  },
  plugins: [],
};

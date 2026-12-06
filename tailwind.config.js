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
          0: '#F6B23A',   // Syluneo marigold stage
          1: '#FFFDF6',   // Warm paper cards
          2: '#EFEBE0',   // Soft warm beige
          3: '#FFD84D',   // Highlight pick yellow
          dark: '#1B1A2B', // Syluneo deep ink
        },
        brand: {
          black: '#1B1A2B',
          charcoal: '#2E2D45',
          muted: '#5B5870',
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
        hard: '7px 7px 0px #1B1A2B',
        'hard-sm': '4px 4px 0px #1B1A2B',
        'hard-lg': '9px 9px 0px #1B1A2B',
        'hard-emerald': '5px 5px 0px #059669',
        'hard-gold': '5px 5px 0px #1B1A2B',
        'hard-blue': '5px 5px 0px #2563EB',
      },
    },
  },
  plugins: [],
};

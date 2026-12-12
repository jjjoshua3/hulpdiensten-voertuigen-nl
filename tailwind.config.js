/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        slate: {
          950: '#0A0E17',
          900: '#111827',
          800: '#1F2937',
        },
        signal: {
          yellow: '#FACC15',
          blue: '#38BDF8',
        },
        brandweer: '#EF4444',
        tactical: {
          orange: '#F97316',
          blue: '#3B82F6',
        },
        lifeliner: {
          yellow: '#EAB308',
          cyan: '#06B6D4',
        },
        organ: '#10B981',
        sanquin: '#DC2626',
        prorail: '#F59E0B',
        rescue: {
          orange: '#FB923C',
          blue: '#0EA5E9',
        },
        plate: '#F5C71A',
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}

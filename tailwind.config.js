/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        lilac: {
          50: '#F8F6FC',
          100: '#F0ECF8',
          200: '#E2DAF2',
          300: '#CBBCE8',
          400: '#AE97DB',
          500: '#8E71CA',
          600: '#7454B5',
          700: '#5F4199',
          800: '#4E367C',
          900: '#402D65',
          950: '#271A40',
        },
        slateBlue: {
          50: '#F3F6FA',
          100: '#E6EDF5',
          200: '#CFDCEB',
          300: '#ACC3DC',
          400: '#82A2C6',
          500: '#5F84B0',
          600: '#4A6B94',
          700: '#3D5778',
          800: '#354964',
          900: '#2F3F54',
          950: '#1E2836',
        },
        surface: {
          light: '#FFFFFF',
          subtle: '#F7F8FC',
          muted: '#F0EFF6',
          dark: '#14151F',
          darkCard: '#1C1D2A',
          darkSubtle: '#232535',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(47, 63, 84, 0.06), 0 1px 2px rgba(47, 63, 84, 0.04)',
        cardHover: '0 8px 24px rgba(116, 84, 181, 0.09), 0 2px 6px rgba(47, 63, 84, 0.05)',
        soft: '0 4px 16px rgba(47, 63, 84, 0.08)',
      },
    },
  },
  plugins: [],
};

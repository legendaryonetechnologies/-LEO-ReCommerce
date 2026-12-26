/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        charcoal: {
          50: '#F4F4F6',
          100: '#E6E7EC',
          200: '#CCCED8',
          300: '#A5A8B8',
          400: '#777C92',
          500: '#585C70',
          600: '#424556',
          700: '#323542',
          800: '#232530',
          900: '#181A22',
          950: '#111218',
        },
        coral: {
          50: '#FFF3F1',
          100: '#FFE4DF',
          200: '#FFCDC4',
          300: '#FFA99A',
          400: '#F77B66',
          500: '#E85D4A',
          600: '#D14331',
          700: '#AF3323',
          800: '#912D21',
          900: '#792B21',
        },
        lilac: {
          50: '#F7F5FD',
          100: '#EFEBF9',
          200: '#E1DAF5',
          300: '#CBC0ED',
          400: '#AE9DE1',
          500: '#8F7AD0',
          600: '#765EBC',
          700: '#624CA1',
          800: '#513F84',
          900: '#44366D',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(17, 18, 24, 0.04), 0 1px 3px rgba(17, 18, 24, 0.06)',
        panel: '0 4px 16px rgba(17, 18, 24, 0.08)',
      },
    },
  },
  plugins: [],
};

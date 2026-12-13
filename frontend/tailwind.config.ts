import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F1F5F9',
          100: '#E2E8F0',
          600: '#334155',
          800: '#1E293B',
          900: '#0F172A',
          950: '#090F1D',
        },
        coral: {
          50: '#FFF1F2',
          100: '#FFE4E6',
          500: '#F43F5E',
          600: '#E11D48',
          700: '#BE123C',
        },
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(15, 23, 42, 0.08)',
        floating: '0 20px 40px -12px rgba(15, 23, 42, 0.22)',
      },
    },
  },
  plugins: [],
};

export default config;

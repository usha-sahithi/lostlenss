/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ice: '#EAF6FF',
        sky: '#D9EEFF',
        soft: '#B9DFFF',
        primary: { DEFAULT: '#438FCB', light: '#6FAEDD', dark: '#2F73A6' },
        deep: '#24577F',
        navy: '#173B5E',
        softgrey: '#F5F9FC',
        ink: '#24384B',
        success: { DEFAULT: '#2E9D75', light: '#E4F5EE' },
        warning: { DEFAULT: '#E9A23B', light: '#FDF3E3' },
        error: { DEFAULT: '#D95C5C', light: '#FBEAEA' },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(23,59,94,0.05), 0 4px 16px rgba(23,59,94,0.06)',
        cardHover: '0 4px 8px rgba(23,59,94,0.07), 0 12px 32px rgba(23,59,94,0.12)',
        soft: '0 2px 8px rgba(23,59,94,0.06)',
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.25rem',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-14px)' },
        },
        scanline: {
          '0%': { top: '0%' },
          '100%': { top: '100%' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        float: 'float 7s ease-in-out infinite',
        scanline: 'scanline 1.4s linear infinite',
      },
    },
  },
  plugins: [],
};

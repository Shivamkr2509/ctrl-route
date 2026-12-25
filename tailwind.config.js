/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ctrl: {
          bg: '#08121B',
          surface: '#10263C',
          surfaceAlt: '#0C1D2E',
          elevated: '#14304B',
          border: '#1E3A56',
          cyan: '#22D3EE',
          cyanSoft: 'rgba(34, 211, 238, 0.12)',
          emerald: '#10B981',
          amber: '#F59E0B',
          rose: '#F43F5E',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        glowCyan: '0 0 24px rgba(34, 211, 238, 0.18)',
        glowRose: '0 0 24px rgba(244, 63, 94, 0.18)',
        glowEmerald: '0 0 20px rgba(16, 185, 129, 0.16)',
      },
    },
  },
  plugins: [],
};

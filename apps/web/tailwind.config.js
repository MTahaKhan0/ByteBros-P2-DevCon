/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        /* ── Clinical Dark palette ──────────────────────────────── */
        clinical: {
          50:  '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',   // Primary teal accent
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
          950: '#042f2e',
        },
        primary: {
          50:  '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
        },
        // Semantic medical colors
        emergency:   { DEFAULT: '#f43f5e', light: '#fff1f2', dark: '#9f1239' },
        urgent:      { DEFAULT: '#f59e0b', light: '#fffbeb', dark: '#92400e' },
        elective:    { DEFAULT: '#10b981', light: '#ecfdf5', dark: '#065f46' },
        sterile:     { DEFAULT: '#06b6d4', light: '#ecfeff', dark: '#155e75' },
        // Dark surface palette
        surface: {
          DEFAULT: '#0f172a',    // slate-900
          raised:  '#1e293b',    // slate-800
          overlay: '#334155',    // slate-700
          border:  '#475569',    // slate-600
          muted:   '#64748b',    // slate-500
        },
        glass: {
          DEFAULT: 'rgba(15, 23, 42, 0.6)',
          light:   'rgba(30, 41, 59, 0.4)',
          border:  'rgba(148, 163, 184, 0.12)',
        },
      },
      fontFamily: {
        sans:  ['Inter', 'system-ui', 'sans-serif'],
        mono:  ['JetBrains Mono', 'Fira Code', 'monospace'],
        display: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'xxs': ['0.625rem', { lineHeight: '0.875rem' }],
      },
      borderRadius: {
        '4xl': '2rem',
      },
      backdropBlur: {
        xs: '2px',
      },
      boxShadow: {
        'glow-emerald': '0 0 20px rgba(16, 185, 129, 0.3)',
        'glow-rose':    '0 0 20px rgba(244, 63, 94, 0.3)',
        'glow-amber':   '0 0 20px rgba(245, 158, 11, 0.3)',
        'glow-cyan':    '0 0 20px rgba(6, 182, 212, 0.3)',
        'glow-blue':    '0 0 20px rgba(59, 130, 246, 0.3)',
        'glass':        '0 8px 32px rgba(0, 0, 0, 0.12)',
        'glass-lg':     '0 16px 48px rgba(0, 0, 0, 0.2)',
        'inner-glow':   'inset 0 1px 0 rgba(148, 163, 184, 0.1)',
      },
      animation: {
        'pulse-slow':   'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'breathe':      'breathe 3s ease-in-out infinite',
        'spin-slow':    'spin 3s linear infinite',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'slide-in-up':    'slideInUp 0.2s ease-out',
        'fade-in':        'fadeIn 0.2s ease-out',
        'glow-pulse':     'glowPulse 2s ease-in-out infinite',
        'border-spin':    'borderSpin 2s linear infinite',
        'scan-line':      'scanLine 2s ease-in-out infinite',
        'shimmer':        'shimmer 2s linear infinite',
      },
      keyframes: {
        breathe: {
          '0%, 100%': { boxShadow: '0 0 8px rgba(16, 185, 129, 0.2)', borderColor: 'rgba(16, 185, 129, 0.3)' },
          '50%':      { boxShadow: '0 0 20px rgba(16, 185, 129, 0.5)', borderColor: 'rgba(16, 185, 129, 0.6)' },
        },
        slideInRight: {
          from: { transform: 'translateX(100%)', opacity: '0' },
          to:   { transform: 'translateX(0)', opacity: '1' },
        },
        slideInUp: {
          from: { transform: 'translateY(10px)', opacity: '0' },
          to:   { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
        glowPulse: {
          '0%, 100%': { opacity: '0.4' },
          '50%':      { opacity: '1' },
        },
        borderSpin: {
          '0%':   { '--border-angle': '0deg' },
          '100%': { '--border-angle': '360deg' },
        },
        scanLine: {
          '0%':   { transform: 'translateY(-100%)' },
          '50%':  { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(-100%)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};

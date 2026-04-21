/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        bg:       '#08090b',
        surface:  '#0f1117',
        card:     '#141720',
        border:   '#1e2330',
        border2:  '#2a3040',
        muted:    '#3d4558',
        dim:      '#64748b',
        text:     '#e2e8f0',
        subtle:   '#94a3b8',
        gold:     '#c9a96e',
        gold2:    '#8b6f3e',
        accent:   '#3b82f6',
        red:      '#ef4444',
        amber:    '#f59e0b',
        green:    '#10b981',
      },
      backgroundImage: {
        'grid': 'linear-gradient(rgba(30,35,48,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(30,35,48,0.4) 1px, transparent 1px)',
      },
      backgroundSize: {
        'grid': '40px 40px',
      }
    }
  },
  plugins: [],
}

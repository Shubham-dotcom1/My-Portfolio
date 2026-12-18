/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        space: {
          950: '#02040a',
          900: '#050a18',
          850: '#081126',
          800: '#0c1938',
          700: '#142754',
          600: '#1e3a7a',
        },
        cosmic: {
          cyan: '#00f2fe',
          blue: '#4facfe',
          purple: '#a855f7',
          pink: '#f43f5e',
          amber: '#fbbf24',
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Menlo', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      backdropBlur: {
        xs: '2px',
      },
      boxShadow: {
        'glow-cyan': '0 0 25px -5px rgba(0, 242, 254, 0.4)',
        'glow-purple': '0 0 25px -5px rgba(168, 85, 247, 0.4)',
        'glow-amber': '0 0 25px -5px rgba(251, 191, 36, 0.4)',
      }
    },
  },
  plugins: [],
};

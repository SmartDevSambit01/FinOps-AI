/** Tokens from DESIGN.md. */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        primary: '#17171c',
        ink: '#212121',
        soft: '#45454d',
        muted: '#6f6f82', // DESIGN slate, darkened slightly to pass 4.5:1 on stone washes
        hairline: '#d9d9dd',
        line: '#e5e7eb',
        stone: '#eeece7',
        forest: '#003c33',
        action: '#1863dc',
        wash: '#f1f5ff',
        coral: { DEFAULT: '#ff7759', soft: '#ffad9b' },
        good: '#0b6b47',
        warn: '#955200',
        bad: '#b30000',
      },
      borderRadius: { xs: '4px', DEFAULT: '8px', md: '16px', lg: '22px' },
    },
  },
  plugins: [],
};

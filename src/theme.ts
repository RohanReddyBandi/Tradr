// Colors for code that draws on a <canvas> (the charts), where Tailwind
// classes don't reach. Keep these in sync with the @theme block in index.css.
export const COLORS = {
  base: '#050505',
  card: '#0b0b0b',
  edge: '#1c1c1c',
  up: '#3ddc97',
  down: '#ef5b52',
  equity: '#3b8a63',
  grid: '#262626',
  axisText: '#999999',
  chalk: '#9a9a9a', // chart-pattern markup
  marker: '#f5d45e', // candlestick-pattern markup
  pen: '#6cb8ff', // your own drawings
}

// The Learn tab's textbook chart style.
export const LEARN = {
  support: '#4c8dff',
  resistance: '#f5a524',
  target: '#c9d1dc',
  marker: '#2970ea', // numbered swing points (dark enough for the white numbers on it)
  now: '#38bdf8', // the decision point
  yours: '#e8e8e8', // lines you draw in practice
}

export const MONO_FONT = "'Geist Mono Variable', ui-monospace, monospace"

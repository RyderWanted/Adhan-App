// The colour themes. Each one is three colours, and makePalette() works out all the
// others from them, once for light and once for dark, so the text is always readable.

// primary: the arch, headings and marks   secondary: the background   tertiary: buttons and highlights
export const themes = {
  green: { name: 'Green', primary: '#14573f', secondary: '#d6ebe1', tertiary: '#7fd0ab' },
  burgundy: { name: 'Burgundy and pear', primary: '#6b1730', secondary: '#f8cfc7', tertiary: '#d3e156' },
  ocean: { name: 'Ocean', primary: '#17426b', secondary: '#c9e2f2', tertiary: '#ffb072' },
  plum: { name: 'Plum', primary: '#4f2a6b', secondary: '#e5d3f0', tertiary: '#f2c14e' },
  sand: { name: 'Sand', primary: '#6b4423', secondary: '#f0dcb8', tertiary: '#6cbfae' },
}

// ---------- Colour maths ----------
// OKLCH describes a colour as lightness (0 to 1), chroma (how strong) and hue (which colour),
// so we can make a colour lighter or darker without changing what colour it is.

const toLinear = (part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4)
const fromLinear = (part) => (part <= 0.0031308 ? part * 12.92 : 1.055 * part ** (1 / 2.4) - 0.055)
const readHex = (hex) => [1, 3, 5].map((at) => toLinear(parseInt(hex.slice(at, at + 2), 16) / 255))

function toOklch(hex) {
  const [r, g, b] = readHex(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return {
    light: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    chroma: Math.hypot(x, y),
    hue: Math.atan2(y, x),
  }
}

function toHex({ light, chroma, hue }) {
  const x = chroma * Math.cos(hue)
  const y = chroma * Math.sin(hue)
  const l = (light + 0.3963377774 * x + 0.2158037573 * y) ** 3
  const m = (light - 0.1055613458 * x - 0.0638541728 * y) ** 3
  const s = (light - 0.0894841775 * x - 1.291485548 * y) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  // Too strong for a screen to show, so make it a little weaker and try again
  if (chroma > 0.002 && rgb.some((part) => part < -0.001 || part > 1.001)) {
    return toHex({ light, chroma: chroma * 0.95, hue })
  }
  return '#' + rgb.map((part) =>
    Math.round(fromLinear(Math.min(Math.max(part, 0), 1)) * 255).toString(16).padStart(2, '0')).join('')
}

function brightness(hex) {
  const [r, g, b] = readHex(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// How well two colours stand out from each other, from 1 to 21. Text needs at least 4.5.
export function contrast(one, two) {
  const [high, low] = [brightness(one), brightness(two)].sort((a, b) => b - a)
  return (high + 0.05) / (low + 0.05)
}

// The same colour, at another lightness and no stronger than mostChroma
function shade(hex, light, mostChroma) {
  const { chroma, hue } = toOklch(hex)
  return toHex({ light, chroma: Math.min(chroma, mostChroma), hue })
}

// Makes a colour darker (or lighter) in small steps, until it stands out enough
function standOut(hex, behind, enough, step) {
  let { light, chroma, hue } = toOklch(hex)
  let made = hex
  const end = step > 0 ? 1 : 0
  while (contrast(made, behind) < enough && light !== end) {
    light = Math.min(Math.max(light + step, 0), 1)
    made = toHex({ light, chroma, hue })
  }
  return made
}

// Dark or light text for on top of a colour, whichever is easier to read
function textOn(back, dark) {
  const best = contrast(dark, back) >= contrast('#ffffff', back) ? dark : '#ffffff'
  if (contrast(best, back) >= 4.5) return best
  return contrast('#000000', back) >= contrast('#ffffff', back) ? '#000000' : '#ffffff'
}

// Gives back every colour that style.css needs
export function makePalette({ primary, secondary, tertiary }, dark) {
  const arch = standOut(primary, '#ffffff', 7, -0.01) // white text goes on this
  const mint = dark ? shade(primary, 0.35, 0.09) : shade(secondary, 0.89, 0.06)
  const surface = dark ? shade(primary, 0.26, 0.075) : shade(secondary, 0.98, 0.012)
  const highlight = dark ? standOut(tertiary, surface, 3, 0.01) : tertiary
  const mark = dark ? standOut(highlight, mint, 4.5, 0.01) : standOut(primary, mint, 4.5, -0.01)
  const onHighlight = textOn(highlight, shade(primary, 0.26, 0.1))
  const tick = `%23${onHighlight.slice(1)}`

  return {
    '--ground': dark ? shade(primary, 0.2, 0.06) : shade(secondary, 0.945, 0.028),
    '--surface': surface,
    '--line': dark ? shade(primary, 0.38, 0.08) : shade(secondary, 0.86, 0.045),
    '--ink': dark ? shade(secondary, 0.95, 0.02) : shade(primary, 0.27, 0.1),
    '--soft': dark ? shade(secondary, 0.81, 0.05) : shade(primary, 0.45, 0.08),
    '--green': highlight,
    '--on-green': onHighlight,
    '--mark': mark,
    '--mint': mint,
    '--next': highlight,
    '--next-ink': onHighlight,
    '--switch': dark ? surface : mint,
    '--switch-on': dark ? shade(primary, 0.42, 0.11) : surface,
    '--brass': dark ? shade(secondary, 0.83, 0.08) : mark,
    '--arch-ground': arch,
    '--page': dark ? shade(primary, 0.22, 0.05) : shade(secondary, 0.985, 0.01),
    '--page-ink': dark ? shade(secondary, 0.95, 0.018) : shade(primary, 0.2, 0.05),
    '--page-line': dark ? shade(secondary, 0.69, 0.08) : mark,
    '--tick': `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 18 18' fill='none' stroke='${tick}' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 9.5l3.5 3.5L14 5.5'/%3E%3C/svg%3E")`,
  }
}

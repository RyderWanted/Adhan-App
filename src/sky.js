// The sky inside the arch on the Today screen. The sun is where it really is between
// sunrise and sunset, and at night the moon has the shape it has on that day of its month.
const box = document.querySelector('#sky')

// Top colour, colour at the horizon
const skies = {
  night: ['#0a1734', '#27487a'],
  dawn: ['#27406f', '#f0a884'],
  day: ['#2f7fb5', '#c4e6ec'],
  afternoon: ['#3f7fa8', '#f6d79b'],
  dusk: ['#2b2f63', '#ea8a5c'],
}

// The same arch as the app's icon, made wider
const arch = 'M0 340V136C0 74 106 62 180 0C254 62 360 74 360 136V340Z'
const horizon = 178

const stars = [
  [180, 26, 1.6], [138, 62, 1.1], [226, 58, 1.3], [96, 96, 1.4], [262, 92, 1], [48, 128, 1.2],
  [312, 118, 1.5], [146, 112, 0.9], [204, 122, 1.1], [120, 138, 1], [338, 152, 1], [22, 158, 1.1],
]

function findSky({ now, fajr, sunrise, asr, maghrib, isha }) {
  if (now < fajr || now >= isha) return 'night'
  if (now < sunrise) return 'dawn'
  if (now < asr) return 'day'
  if (now < maghrib) return 'afternoon'
  return 'dusk'
}

// How far along its path something is: 0 is the left end, 1 is the right end
function onPath(part) {
  const angle = Math.PI * Math.min(Math.max(part, 0), 1)
  return { x: 180 - 140 * Math.cos(angle), y: horizon - 104 * Math.sin(angle) }
}

function drawSun({ now, sunrise, maghrib }) {
  const { x, y } = onPath((now - sunrise) / (maghrib - sunrise))
  return `<circle cx="${x}" cy="${y}" r="34" fill="#fff" opacity=".22"/>
    <circle cx="${x}" cy="${y}" r="19" fill="#fff3c9"/>`
}

// day is the day of the Islamic month: 1 is a thin crescent, 15 is full, 29 is thin again
function drawMoon(day) {
  const phase = Math.min(Math.max(day, 1.5), 28.5) / 29.5
  const r = 21
  const bend = r * Math.cos(2 * Math.PI * phase) // how far the shadow's edge curves
  const growing = phase < 0.5
  // The lit half is on the right while the moon grows, and on the left while it shrinks
  const edge = `A${r} ${r} 0 0 ${growing ? 1 : 0} 0 ${r}`
  const shadow = `A${Math.abs(bend)} ${r} 0 0 ${growing === bend > 0 ? 0 : 1} 0 ${-r}`
  return `<g transform="translate(180 92) rotate(-18)">
    <circle r="${r}" fill="#fff" opacity=".1"/>
    <path d="M0 ${-r}${edge}${shadow}Z" fill="#fdf3d4"/></g>`
}

export function showSky(times) {
  const sky = findSky(times)
  const [top, bottom] = skies[sky]
  const dark = sky === 'night'
  const sunIsUp = sky === 'day' || sky === 'afternoon'
  const from = onPath(0)

  box.innerHTML = `<svg viewBox="0 0 360 340" preserveAspectRatio="none">
    <defs>
      <linearGradient id="sky-colour" x2="0" y2="${horizon}" gradientUnits="userSpaceOnUse">
        <stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/>
      </linearGradient>
      <clipPath id="arch"><path d="${arch}"/></clipPath>
    </defs>
    <g clip-path="url(#arch)">
      <path d="M0 0H360V${horizon + 1}H0Z" fill="url(#sky-colour)"/>
      ${dark ? stars.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".8"/>`).join('') : ''}
      ${sunIsUp ? `<path d="M${from.x} ${from.y}A140 104 0 0 1 320 ${horizon}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="2 7" stroke-linecap="round"/>` : ''}
      ${sunIsUp ? drawSun(times) : ''}
      ${dark ? drawMoon(times.moonDay) : ''}
      <path class="ground" d="M0 ${horizon}H360V340H0Z"/>
    </g>
  </svg>`
}

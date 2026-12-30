// The Qibla screen. On the phone it reads Android's own compass (CompassPlugin.java),
// and in a browser it uses the browser's compass.
import { registerPlugin } from '@capacitor/core'
import './compass.css'

const Compass = registerPlugin('Compass')

const qualities = {
  0: 'Compass accuracy: very low. Recalibrate it.',
  1: 'Compass accuracy: low. Recalibrate it.',
  2: 'Compass accuracy: medium',
  3: 'Compass accuracy: good',
}

// qibla is the direction of the Kaaba, in degrees clockwise from north
export function startCompass({ qibla, latitude, longitude, onPhone }) {
  const find = (selector) => document.querySelector(selector)
  const screen = find('#qibla')
  const compass = find('.compass')
  const help = find('#qibla-help')
  const quality = find('#compass-quality')
  const guide = find('#compass-guide')
  const button = find('#compass-fix')

  find('.needle').style.rotate = `${qibla}deg`
  find('#qibla-angle').textContent = `${Math.round(qibla)}° from north`

  let waiting // shows a message if no reading arrives

  // heading is where the phone points, in degrees clockwise from north
  function show(heading) {
    clearTimeout(waiting)
    compass.style.rotate = `${-heading}deg`

    // How far to turn: 0 is straight ahead, minus is left, plus is right
    const turn = ((qibla - heading + 540) % 360) - 180
    const facing = Math.abs(turn) < 5
    compass.classList.toggle('facing', facing)

    if (facing) help.textContent = 'You are facing the Qibla'
    else help.textContent = turn < 0 ? 'Turn left' : 'Turn right'
  }

  function showQuality({ accuracy, disturbed }) {
    quality.textContent = disturbed
      ? 'Something magnetic is close by. Move away from metal, magnets and phone cases with a magnet.'
      : qualities[accuracy] || ''
    quality.classList.toggle('bad', disturbed || accuracy === 0 || accuracy === 1)
  }

  // Starts the sensors, or starts them again if they were already on
  async function start() {
    clearTimeout(waiting)
    waiting = setTimeout(() => {
      help.textContent = 'No compass reading. Press Recalibrate, or use the number above with another compass.'
    }, 4000)
    if (!onPhone) return
    try {
      await Compass.start({ latitude, longitude })
    } catch (error) {
      clearTimeout(waiting)
      help.textContent = error.code === 'NO_COMPASS'
        ? "This phone has no compass. Use the number above with another compass."
        : `The compass didn't start: ${error.message}`
    }
  }

  function stop() {
    clearTimeout(waiting)
    guide.hidden = true
    button.hidden = false
    if (onPhone) Compass.stop()
  }

  button.addEventListener('click', () => {
    guide.hidden = false
    button.hidden = true
    help.textContent = 'Starting the compass again...'
    quality.textContent = ''
    start()
  })
  find('#compass-done').addEventListener('click', () => {
    guide.hidden = true
    button.hidden = false
  })

  if (onPhone) {
    Compass.addListener('heading', (reading) => {
      show(reading.heading)
      showQuality(reading)
    })
  } else {
    window.addEventListener('deviceorientationabsolute', (event) => {
      if (event.alpha !== null) show(360 - event.alpha)
    })
  }

  // The sensors only run while the Qibla screen is open
  new MutationObserver(() => (screen.hidden ? stop() : start()))
    .observe(screen, { attributeFilter: ['hidden'] })
}

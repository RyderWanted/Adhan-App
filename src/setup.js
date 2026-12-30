// First-run setup: four steps the first time the app opens.
// It borrows the real controls from Settings, and puts them back at the end.
import './setup.css'

const steps = [
  {
    // First, because signing in or restoring a backup starts the app again
    title: 'Where should we keep your progress?',
    text: 'You can use everything without an account, and change this later in Settings.',
    controls: ['#account'],
  },
  {
    title: 'Where are you?',
    text: 'Prayer times and the Qibla depend on your location. It is saved only on this phone. If you skip this, the app uses Dhaka.',
    controls: ['#place', '#find-place'],
  },
  {
    title: 'Your prayer times',
    text: 'Choose the method used in your country, or the one your mosque follows. Then choose your Asr time.',
    controls: ['#method-choices', '#method-info', '#asr-choices', '#asr-time'],
  },
  {
    title: 'Adhan alerts',
    text: 'Turn this on and allow notifications, so the adhan rings at each prayer. Then try the test.',
    controls: ['#alerts-row', '#alerts-help', '#alerts-test', '#phone-help'],
  },
]

export function startSetup() {
  if (localStorage.getItem('setup') === 'done') return

  // The row around the alerts switch has no id of its own yet
  const alertsRow = document.querySelector('#alerts-box')?.closest('label')
  if (alertsRow) alertsRow.id = 'alerts-row'

  const app = document.querySelector('#app')
  const setup = document.createElement('div')
  setup.id = 'setup'
  setup.innerHTML = `
    <div class="setup-page">
      <p id="setup-step"></p>
      <h1 id="setup-title" tabindex="-1"></h1>
      <p id="setup-text"></p>
      <div id="setup-controls"></div>
      <div class="setup-buttons">
        <button type="button" id="setup-back">Back</button>
        <button type="button" id="setup-next"></button>
      </div>
    </div>`
  document.body.append(setup)
  app.inert = true // nothing behind the setup can be tapped

  const find = (name) => setup.querySelector(`#setup-${name}`)
  let current = 0
  let borrowed = [] // each control, with a marker for where it came from

  function giveBack() {
    borrowed.forEach(({ control, marker }) => marker.replaceWith(control))
    borrowed = []
  }

  function borrow(selector) {
    const control = document.querySelector(selector)
    if (!control) return // not in this version of the app
    const marker = document.createComment('')
    control.replaceWith(marker)
    find('controls').append(control)
    borrowed.push({ control, marker })
  }

  function showStep(number) {
    giveBack()
    current = number
    const { title, text, controls } = steps[current]
    find('step').textContent = `Step ${current + 1} of ${steps.length}`
    find('title').textContent = title
    find('text').textContent = text
    controls.forEach(borrow)
    find('back').hidden = current === 0
    find('next').textContent = current === steps.length - 1 ? 'Finish' : 'Next'
    setup.scrollTo(0, 0)
    find('title').focus()
  }

  find('back').addEventListener('click', () => showStep(current - 1))
  find('next').addEventListener('click', () => {
    if (current < steps.length - 1) {
      showStep(current + 1)
      return
    }
    giveBack()
    localStorage.setItem('setup', 'done')
    app.inert = false
    setup.remove()
  })

  showStep(0)
}

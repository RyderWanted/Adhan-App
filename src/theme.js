// How the app looks: light or dark, and the colour theme.
// "Match my phone" follows the phone's own light or dark setting.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { themes, makePalette } from './colours.js'
import './theme.css'

const page = document.documentElement
const phoneIsDark = window.matchMedia('(prefers-color-scheme: dark)')
const choices = { phone: 'Match my phone', light: 'Light', dark: 'Dark' }

const customParts = {
  primary: 'Primary: the arch and marks',
  secondary: 'Secondary: the background',
  tertiary: 'Tertiary: buttons and highlights',
}

function readTheme() {
  const saved = localStorage.getItem('colour-theme')
  return saved === 'custom' || themes[saved] ? saved : 'green'
}

function readCustom() {
  const { primary, secondary, tertiary } = themes.green
  return JSON.parse(localStorage.getItem('custom-colours')) || { primary, secondary, tertiary }
}

function showTheme() {
  const theme = localStorage.getItem('theme') || (phoneIsDark.matches ? 'dark' : 'light')
  page.dataset.theme = theme

  const name = readTheme()
  // Green is already in style.css. The others go on top of it.
  // They are saved too, so index.html can show them at once the next time.
  const colours = name === 'custom' ? readCustom() : themes[name]
  const palettes = name === 'green' ? null : { light: makePalette(colours, false), dark: makePalette(colours, true) }
  localStorage.setItem('palettes', JSON.stringify(palettes))
  page.removeAttribute('style')
  Object.entries(palettes?.[theme] || {}).forEach(([key, value]) => page.style.setProperty(key, value))

  document.querySelector('#theme-name').textContent = name === 'custom' ? 'Custom' : themes[name].name

  // The clock and battery at the top of the screen: Dark means light icons, for a dark app
  if (Capacitor.isNativePlatform()) {
    SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
  }
}

// One row to choose from: a name, and a round button
function makeRow(group, value, label, checked, onChoose) {
  const row = document.createElement('label')
  row.className = 'choice'
  const name = document.createElement('span')
  name.textContent = label
  const option = document.createElement('input')
  option.type = 'radio'
  option.name = group
  option.value = value
  option.checked = checked
  option.addEventListener('change', onChoose)
  row.append(name, option)
  return row
}

// Three dots that show a theme's colours
function makeDots(colours) {
  const dots = document.createElement('span')
  dots.className = 'dots'
  Object.keys(customParts).forEach((part) => {
    const dot = document.createElement('i')
    dot.style.background = colours[part]
    dots.append(dot)
  })
  return dots
}

function addThemes() {
  const list = document.querySelector('#theme-list')
  const custom = document.querySelector('#theme-custom')

  function choose(name) {
    localStorage.setItem('colour-theme', name)
    custom.hidden = name !== 'custom'
    showTheme()
    if (name === 'custom') custom.scrollIntoView({ block: 'nearest' })
  }

  Object.entries(themes).forEach(([name, theme]) => {
    const row = makeRow('colour-theme', name, theme.name, name === readTheme(), () => choose(name))
    row.prepend(makeDots(theme))
    list.append(row)
  })

  const customRow = makeRow('colour-theme', 'custom', 'Custom', readTheme() === 'custom', () => choose('custom'))
  customRow.prepend(makeDots(readCustom()))
  list.append(customRow)
  custom.hidden = readTheme() !== 'custom'

  // Each custom colour has a picker, and a box for typing or pasting its code
  Object.entries(customParts).forEach(([part, label], i) => {
    const row = document.createElement('div')
    row.className = 'colour'
    const name = document.createElement('span')
    name.textContent = label
    const picker = document.createElement('input')
    picker.type = 'color'
    picker.ariaLabel = label
    const code = document.createElement('input')
    code.type = 'text'
    code.maxLength = 7
    code.spellcheck = false
    code.autocapitalize = 'off'
    code.ariaLabel = `${label}, colour code`
    picker.value = code.value = readCustom()[part]

    function save(colour) {
      picker.value = colour
      localStorage.setItem('custom-colours', JSON.stringify({ ...readCustom(), [part]: colour }))
      customRow.querySelectorAll('.dots i')[i].style.background = colour
      showTheme()
    }
    picker.addEventListener('input', () => {
      code.value = picker.value
      save(picker.value)
    })
    code.addEventListener('input', () => {
      const typed = code.value.trim().toLowerCase().replace(/^#?/, '#')
      if (/^#[0-9a-f]{6}$/.test(typed)) save(typed)
    })
    // A code that isn't finished goes back to the last good one
    code.addEventListener('change', () => { code.value = readCustom()[part] })
    row.append(name, picker, code)
    custom.append(row)
  })

  const overlay = document.querySelector('#theme-overlay')
  document.querySelector('#open-themes').addEventListener('click', () => overlay.showModal())
  document.querySelector('#theme-done').addEventListener('click', () => overlay.close())
}

export function startTheme() {
  const saved = localStorage.getItem('theme') || 'phone'
  Object.entries(choices).forEach(([choice, label]) => {
    document.querySelector('#theme-choices').append(makeRow('theme', choice, label, choice === saved, () => {
      if (choice === 'phone') localStorage.removeItem('theme')
      else localStorage.setItem('theme', choice)
      showTheme()
    }))
  })
  addThemes()

  phoneIsDark.addEventListener('change', showTheme)
  showTheme()
}

// Light or dark. "Match my phone" follows the phone's own setting.
// The colours themselves are at the top of style.css.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'

const phoneIsDark = window.matchMedia('(prefers-color-scheme: dark)')
const choices = { phone: 'Match my phone', light: 'Light', dark: 'Dark' }

function showTheme() {
  const theme = localStorage.getItem('theme') || (phoneIsDark.matches ? 'dark' : 'light')
  document.documentElement.dataset.theme = theme
  // The clock and battery at the top of the screen: Dark means light icons, for a dark app
  if (Capacitor.isNativePlatform()) {
    SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
  }
}

export function startTheme() {
  const saved = localStorage.getItem('theme') || 'phone'
  Object.entries(choices).forEach(([choice, label]) => {
    const row = document.createElement('label')
    row.className = 'choice'
    const name = document.createElement('span')
    name.textContent = label
    const option = document.createElement('input')
    option.type = 'radio'
    option.name = 'theme'
    option.value = choice
    option.checked = choice === saved
    option.addEventListener('change', () => {
      if (choice === 'phone') localStorage.removeItem('theme')
      else localStorage.setItem('theme', choice)
      showTheme()
    })
    row.append(name, option)
    document.querySelector('#theme-choices').append(row)
  })

  phoneIsDark.addEventListener('change', showTheme)
  showTheme()
}

// The donation buttons in Settings. Each one opens a page in the phone's browser.
// A button with no link stays hidden, and so does the whole part if none has a link.
const places = [
  { label: 'Donate on SupportKori', link: 'https://www.supportkori.com/ryderwxnted' },
  { label: 'Donate on Patreon', link: '' }, // for later, if you make a page there
]

export function addDonate() {
  const ready = places.filter(({ link }) => link.startsWith('https://'))
  document.querySelector('#support').hidden = ready.length === 0
  document.querySelector('#support-links').append(...ready.map(({ label, link }) => {
    const button = document.createElement('a')
    button.className = 'button'
    button.textContent = label
    button.href = link
    button.target = '_blank' // opens in the browser, not inside the app
    button.rel = 'noopener'
    return button
  }))
}

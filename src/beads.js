// The ring of beads around the Dhikr counter: one bead for each count
const ring = document.querySelector('#beads')

export function showBeads(count, goal) {
  if (ring.children.length !== goal) {
    ring.innerHTML = Array.from({ length: goal }, (_, i) => {
      const angle = (i / goal) * 2 * Math.PI // start at the top and go clockwise
      const x = 100 + 91 * Math.sin(angle)
      const y = 100 - 91 * Math.cos(angle)
      return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="6.6"/>`
    }).join('')
  }
  ;[...ring.children].forEach((bead, i) => bead.classList.toggle('counted', i < count))
}

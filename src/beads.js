// The ring of beads around the Dhikr counter: one bead for each count.
// Above 100 the beads would be too small to see, so 100 beads share the count.
const ring = document.querySelector('#beads')

export function showBeads(count, goal) {
  const beads = Math.min(goal, 100)
  if (ring.children.length !== beads) {
    // More beads means smaller ones, so they never touch
    const size = Math.min(6.6, 82 * Math.sin(Math.PI / (beads + 1)))
    ring.innerHTML = Array.from({ length: beads }, (_, i) => {
      const angle = (i / beads) * 2 * Math.PI // start at the top and go clockwise
      const x = 100 + 91 * Math.sin(angle)
      const y = 100 - 91 * Math.cos(angle)
      return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${size.toFixed(2)}"/>`
    }).join('')
  }
  const counted = Math.floor((count / goal) * beads)
  ;[...ring.children].forEach((bead, i) => bead.classList.toggle('counted', i < counted))
}

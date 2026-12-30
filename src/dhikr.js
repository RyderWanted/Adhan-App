// The Dhikr counter: Tasbih Fatimah, and the dhikrs people add themselves
import { showBeads } from './beads.js'

// This one is always in the list and can't be deleted
const tasbih = {
  id: 'tasbih-fatimah',
  name: 'Tasbih Fatimah',
  steps: [
    { name: 'SubhanAllah', goal: 33 },
    { name: 'Alhamdulillah', goal: 33 },
    { name: 'Allahu Akbar', goal: 34 },
  ],
}

const find = (selector) => document.querySelector(selector)
const menu = find('#saved-dhikrs')
const form = find('#new-dhikr')

// ---------- What is saved on the phone ----------

// Tasbih Fatimah: which of its three steps you are on, and the count (0 the first time)
let step = Number(localStorage.getItem('dhikr-step'))
let count = Number(localStorage.getItem('dhikr-count'))

// Your own dhikrs, like { id: 1767114736000, name: 'Astaghfirullah', goal: 100, count: 12 }.
// Each one keeps its own count, so you can switch and come back later.
let mine = JSON.parse(localStorage.getItem('dhikrs')) || []

// The one on the screen: 'tasbih-fatimah', or the id of one of yours
let chosen = localStorage.getItem('dhikr-chosen') || tasbih.id

function save() {
  localStorage.setItem('dhikr-step', step)
  localStorage.setItem('dhikr-count', count)
  localStorage.setItem('dhikrs', JSON.stringify(mine))
  localStorage.setItem('dhikr-chosen', chosen)
}

// Your dhikr that is on the screen, or undefined for Tasbih Fatimah
function getMine() {
  return mine.find((dhikr) => String(dhikr.id) === chosen)
}

// ---------- The counter ----------

function showDhikr() {
  const dhikr = getMine()
  const now = dhikr || { ...tasbih.steps[step], count }

  find('.dhikr-name').textContent = now.name
  find('.dhikr-name').classList.toggle('long', now.name.length > 30)
  find('.count').textContent = now.count
  find('.goal').textContent = `of ${now.goal}`
  showBeads(now.count, now.goal)
  save()
}

// Tapping the circle
find('.counter').addEventListener('click', () => {
  const dhikr = getMine()
  if (dhikr) {
    // Stays on the full amount when you finish, and the next tap starts again from 1
    dhikr.count = dhikr.count >= dhikr.goal ? 1 : dhikr.count + 1
  } else {
    count = count + 1
    if (count === tasbih.steps[step].goal) {
      step = (step + 1) % tasbih.steps.length
      count = 0
    }
  }
  showDhikr()
})

// Tapping Reset only changes the dhikr on the screen
find('.reset').addEventListener('click', () => {
  const dhikr = getMine()
  if (dhikr) {
    dhikr.count = 0
  } else {
    step = 0
    count = 0
  }
  showDhikr()
})

// ---------- The menu of saved dhikrs ----------

function choose(id) {
  chosen = String(id)
  showDhikr()
}

function makeRow({ id, name }, about) {
  const row = document.createElement('li')

  const pick = document.createElement('button')
  pick.type = 'button'
  pick.className = 'pick'
  if (String(id) === chosen) pick.setAttribute('aria-current', 'true')
  const title = document.createElement('span')
  title.dir = 'auto' // Arabic goes from right to left
  title.textContent = name
  const small = document.createElement('small')
  small.textContent = about
  pick.append(title, small)
  pick.addEventListener('click', () => {
    choose(id)
    menu.close()
  })
  row.append(pick)

  if (id !== tasbih.id) row.append(makeDelete(id, name))
  return row
}

// The first tap asks, the second one deletes
function makeDelete(id, name) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'delete'
  button.textContent = 'Delete'
  button.setAttribute('aria-label', `Delete ${name}`)

  button.addEventListener('click', () => {
    if (!button.classList.contains('sure')) {
      button.classList.add('sure')
      button.textContent = 'Sure?'
      button.setAttribute('aria-label', `Sure? Tap again to delete ${name}`)
      return
    }
    mine = mine.filter((dhikr) => dhikr.id !== id)
    if (chosen === String(id)) chosen = tasbih.id
    showDhikr()
    showMenu()
    find('#saved-close').focus()
  })
  // Tapping somewhere else means no
  button.addEventListener('blur', () => {
    button.classList.remove('sure')
    button.textContent = 'Delete'
    button.setAttribute('aria-label', `Delete ${name}`)
  })
  return button
}

function showMenu() {
  find('#saved-list').replaceChildren(
    makeRow(tasbih, tasbih.steps.map(({ goal }) => goal).join(' + ')),
    ...mine.map((dhikr) => makeRow(dhikr, `${dhikr.count} of ${dhikr.goal}`)),
  )
}

find('#open-saved').addEventListener('click', () => {
  showMenu()
  menu.showModal()
})
find('#saved-close').addEventListener('click', () => menu.close())

// ---------- Adding a new one ----------

const nameBox = find('#new-dhikr-name')
const goalBox = find('#new-dhikr-goal')
const problem = find('#new-dhikr-problem')

find('#open-new').addEventListener('click', () => {
  problem.textContent = ''
  form.showModal()
  nameBox.focus()
})
find('#new-dhikr-cancel').addEventListener('click', () => form.close())

form.querySelector('form').addEventListener('submit', (event) => {
  event.preventDefault() // don't load a new page
  const name = nameBox.value.trim()
  const goal = Number(goalBox.value)

  if (!name) {
    problem.textContent = 'Write the dhikr first.'
    nameBox.focus()
    return
  }
  if (!Number.isInteger(goal) || goal < 1 || goal > 9999) {
    problem.textContent = 'Choose an amount from 1 to 9999.'
    goalBox.focus()
    return
  }

  const id = Date.now() // the time in milliseconds, so every id is different
  mine.push({ id, name, goal, count: 0 })
  choose(id) // it's saved, and ready to count
  form.querySelector('form').reset()
  form.close()
})

// Tapping the dark part around an overlay closes it
for (const overlay of [menu, form]) {
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) overlay.close()
  })
}

showDhikr()

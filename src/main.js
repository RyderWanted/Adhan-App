import './style.css'
import duaData from './duas.json'
import {
        Coordinates, CalculationMethod, Madhab, PrayerTimes
    } from 'adhan'

const place = new Coordinates(23.8103, 90.4125) // Dhaka, Bangladesh
const params = CalculationMethod.Karachi()
params.madhab = Madhab.Hanafi

function toClock(date) {
    return date.toLocaleTimeString('en-GB', {
        hour:'2-digit', minute: '2-digit'
    })
}

function getPrayers() {
    const times = new PrayerTimes(place, new Date(), params)
    return [
        {name: 'Fajr', time: toClock(times.fajr)},
        {name: 'Dhuhr', time: toClock(times.dhuhr)},
        {name: 'Asr', time: toClock(times.asr)},
        {name: 'Maghrib', time: toClock(times.maghrib)},
        {name: 'Isha', time: toClock(times.isha)}
    ]
}

const rows = document.querySelectorAll('.prayer');
const nextName = document.querySelector('.countdown h2');
const timeLeft = document.querySelector('.time-left');

// '05:15' should become 315 minutes after midnight.
function toMinutes(time) {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
}

// Get the current time in minutes after midnight.
function getCurrentTimeInMinutes() {
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes(); 
    const prayers = getPrayers()


// Find the next prayer based on the current time.
let index = prayers.findIndex((p) => toMinutes(p.time) > nowMinutes)
if (index === -1) index = 0 // If all prayers have passed, start from the first prayer of the next day.
const left = (toMinutes(prayers[index].time) - nowMinutes + 1440) % 1440 // Calculate time left until the next prayer.
nextName.textContent = prayers[index].name
if (left < 60) {
  timeLeft.textContent = `in ${left}m`
} else {
  timeLeft.textContent = `in ${Math.floor(left / 60)}h ${left % 60}m`
}
rows.forEach((row, i) => {
  row.classList.toggle('next', i === index)
  row.lastElementChild.textContent = prayers[i].time
})
}
getCurrentTimeInMinutes()
setInterval(getCurrentTimeInMinutes, 1000) // Update every second

const tabs = document.querySelectorAll('.tabs a')
const screens = document.querySelectorAll('.screen')

function showScreen(id) {
    screens.forEach((screen) => {screen.hidden = screen.id !== id })
    tabs.forEach((tab) => tab.classList.toggle('active', tab.hash === '#' + id))
}

tabs.forEach((tab) => {
    tab.addEventListener('click', (event) => {
        event.preventDefault()
        showScreen(tab.hash.slice(1))
    })
})

const dhikrs = [
  { name: 'SubhanAllah', goal: 33 },
  { name: 'Alhamdulillah', goal: 33 },
  { name: 'Allahu Akbar', goal: 34 },
]

// Read the saved numbers (0 the first time)
let step = Number(localStorage.getItem('dhikr-step'))
let count = Number(localStorage.getItem('dhikr-count'))

function showDhikr() {
  document.querySelector('.dhikr-name').textContent = dhikrs[step].name
  document.querySelector('.count').textContent = count
  document.querySelector('.goal').textContent = `of ${dhikrs[step].goal}`

  // Save the numbers
  localStorage.setItem('dhikr-step', step)
  localStorage.setItem('dhikr-count', count)
}

// Tapping the circle
document.querySelector('.counter').addEventListener('click', () => {
  count = count + 1
  if (count === dhikrs[step].goal) {
    step = (step + 1) % dhikrs.length
    count = 0
  }
  showDhikr()
})

// Tapping Reset
document.querySelector('.reset').addEventListener('click', () => {
  step = 0
  count = 0
  showDhikr()
})

showDhikr()

// Button Functionality for switching between Dua & Dhikr
const switchButtons = document.querySelectorAll('.switch button')
const parts = document.querySelectorAll('.part')

switchButtons.forEach((button) => {
  button.addEventListener('click', () => {
    parts.forEach((part) => { 
        part.hidden = part.id !== button.dataset.part  })
    switchButtons.forEach((b) => b.classList.toggle('on', b === button))
  })
})

// Displaying Duas in two different formats
const browse = document.querySelector('#dua-browse')
const categoryList = document.querySelector('#dua-categories')
const reader = document.querySelector('#dua-reader')
const duaList = document.querySelector('#dua-list')
const viewButtons = document.querySelectorAll('.views buttons')

// the icons
const icons = {
  'morning-and-evening': '🌅',
  'sleep-and-waking': '🌙',
  'prayer-and-the-masjid': '🕌',
  'wudu-and-purification': '💧',
  'food-and-drink': '🍽️',
  'fasting': '🥛',
  'home-and-family': '🏠',
  'travel': '🧳',
  'hajj-and-umrah': '🕋',
  'weather-and-nature': '🌧️',
  'distress-and-anxiety': '💚',
  'illness-and-healing': '🩹',
  'protection-and-refuge': '🛡️',
  'forgiveness-and-repentance': '🤲',
  'provision-and-debt': '🪙',
  'knowledge-and-guidance': '📚',
  'gatherings-and-greetings': '👋',
  'death-and-the-deceased': '🕊️',
  'dhikr-and-praise': '📿',
}

// Makes one element with a class and some text
function make(tag, className, text) {
    const element = document.createElement(tag)
    element.className = className
    element.textContent = text
    return element
}

// Makes the card for one dua
function makeCard(dua) {
  const card = make('article', 'dua', '')
  const arabic = make('p', 'arabic', dua.arabic)
  arabic.lang = 'ar'
  arabic.dir = 'rtl'
  card.append(arabic, make('p', 'meaning', dua.meaning.en), make('p', 'source', dua.source))
  return card
}

function openCategory(category) {
  document.querySelector('#dua-title').textContent = category.title.en
  const duas = duaData.duas.filter((dua) => dua.categories.includes(category.id))
  duaList.replaceChildren(...duas.map(makeCard))

  browse.hidden = true
  reader.hidden = false
  window.scrollTo(0, 0)
}

// Button for each category
duaData.categories.forEach((category) => {
    const button = make('button', 'category', '')
    button.type = 'button'
    button.append(
        make('span', 'icon', icons[category.id]),
        make('span', 'name', category.title.en),
        make('span', 'total', category.count),
    )
    button.addEventListener('click', () => openCategory(category))
    categoryList.append(button)
})

document.querySelector('#dua-back').addEventListener('click', () => {
    reader.hidden = true
    browse.hidden = false
})

// Switches between list and grid, and remembers the choice
function showView(view) {
    categoryList.classList.toggle('grid', view === 'grid')
    viewButtons.forEach((button) => button.classList.toggle('on', button.dataset.view === view))
    localStorage.setItem('dua-view', view)
}

viewButtons.forEach((button) => {
    button.addEventListener('click', () => showView(button.dataset.view))
})

showView(localStorage.getItem('dua-view') || 'list')

// The search box, placed at the top of the Dua side

const searchBox = make('input', '', '')
searchBox.type = 'search'
searchBox.id = 'dua-search'
searchBox.placeholder = 'Search duas'
searchBox.ariaLabel = 'Search Duas'
browse.prepend(searchBox)

const results = document.querySelector('#dua-results')
const views = document.querySelector('.views')

// Ignores capital letters and the small Araic vowel marks.
function simplify(text) {
    return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ٱ/g, 'ا').toLowerCase()
}

searchBox.addEventListener('input', () => {
    const query = simplify(searchBox.value.trim())
    const searching = query !== ''

    categoryList.hidden = searching
    viewshidden = searching
    results.hidden = !searching
    results.replaceChildren()
    if (!searching) return

    const found = duaData.duas.filter((dua) =>
    simplify(`${dua.title.en} ${dua.meaning.en} ${dua.arabic}`).includes(query)
)
results.append(make('p', 'found', `${found.length} found`), ...found.map(makeCard))
})
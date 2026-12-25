import './style.css'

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

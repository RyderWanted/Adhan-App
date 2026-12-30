import '@fontsource-variable/reem-kufi'
import '@fontsource-variable/alexandria'
import './style.css'
import duaData from './duas.json'
import quranData from './quran.json'
import '@fontsource/amiri-quran'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { App } from '@capacitor/app'
import { addAccount } from './account.js'
import { startCompass } from './compass.js'
import { addHelp } from './help.js'
import { startSetup } from './setup.js'
import { startTheme } from './theme.js'
import { showSky } from './sky.js'
import { showBeads } from './beads.js'
import { addDonate } from './donate.js'
import { LocalNotifications } from '@capacitor/local-notifications'
import {
        Coordinates, CalculationMethod, CalculationParameters, Madhab, PrayerTimes, Qibla
    } from 'adhan'




// Your saved location, or Dhaka the first time
const saved = JSON.parse(localStorage.getItem('place'))
const { latitude, longitude } = saved || { latitude: 23.8103, longitude: 90.4125 }
const place = new Coordinates(latitude, longitude)
// Builds a method the library doesn't have, from its Fajr and Isha angles.
// ishaMinutes is for methods that count minutes after sunset instead.
function custom(fajr, isha, ishaMinutes = 0, maghribMinutes = 0) {
  const made = new CalculationParameters('Other', fajr, isha, ishaMinutes)
  made.adjustments.dhuhr = 1 // a minute after noon, like most of the library's methods
  made.adjustments.maghrib = maghribMinutes
  return made
}

// Every calculation method: its name, and how to make its settings
const methods = {
  algeria: ['Algeria (Ministry of Religious Affairs)', () => custom(18, 17)],
  dubai: ['Dubai', CalculationMethod.Dubai],
  egypt: ['Egypt (General Authority of Survey)', CalculationMethod.Egyptian],
  france: ['France (UOIF)', () => custom(12, 12)],
  germany: ['Germany', () => custom(18, 16.5)],
  gulf: ['Gulf Region', () => custom(19.5, 0, 90)],
  indonesia: ['Indonesia (Kemenag)', () => custom(20, 18)],
  jordan: ['Jordan (Ministry of Awqaf)', () => custom(18, 18, 0, 5)],
  karachi: ['Karachi (University of Islamic Sciences)', CalculationMethod.Karachi],
  kuwait: ['Kuwait', CalculationMethod.Kuwait],
  lisbon: ['Lisbon (Comunidade Islamica)', () => custom(18, 0, 77, 3)],
  makkah: ['Makkah (Umm Al-Qura University)', CalculationMethod.UmmAlQura],
  malaysia: ['Malaysia (JAKIM)', () => custom(20, 18)],
  morocco: ['Morocco', () => custom(19, 17)],
  mwl: ['Muslim World League', CalculationMethod.MuslimWorldLeague],
  isna: ['North America (ISNA)', CalculationMethod.NorthAmerica],
  qatar: ['Qatar', CalculationMethod.Qatar],
  russia: ['Russia (Spiritual Administration of Muslims)', () => custom(16, 15)],
  singapore: ['Singapore (MUIS)', CalculationMethod.Singapore],
  tunisia: ['Tunisia', () => custom(18, 18)],
  turkey: ['Turkey (Diyanet)', CalculationMethod.Turkey],
}

// Uses the saved method, or Karachi the first time
let params = methods[localStorage.getItem('method') || 'karachi'][1]()

// The Islamic date, using the Umm Al-Qura calendar: { day, month, year }
const hijriFormat = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  day: 'numeric', month: 'numeric', year: 'numeric',
})
function getHijri(date) {
  const parts = hijriFormat.formatToParts(date)
  const read = (type) => Number(parts.find((part) => part.type === type).value)
  return { day: read('day'), month: read('month'), year: read('year') }
}

// Asr time: uses the saved choice, or Hanafi the first time

// Asr time: uses the saved choice, or Hanafi the first time
function setAsr(choice) {
  params.madhab = choice === 'shafi' ? Madhab.Shafi : Madhab.Hanafi
  localStorage.setItem('asr', choice)
}
setAsr(localStorage.getItem('asr') || 'hanafi')

function toClock(date) {
    return date.toLocaleTimeString('en-GB', {
        hour:'2-digit', minute: '2-digit'
    })
}

// Minutes to add to each prayer, like { Dhuhr: 35 }
const delays = JSON.parse(localStorage.getItem('delays')) || {}

function getPrayers(day = new Date()) {
// Umm Al-Qura moves Isha 30 minutes later in Ramadan, the 9th month
if (params.method === 'UmmAlQura') {
  params.adjustments.isha = getHijri(day).month === 9 ? 30 : 0
}
  const times = new PrayerTimes(place, day, params)
  return ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((name) => {
    const start = times[name.toLowerCase()]
    const delay = delays[name] || 0
    const adhan = new Date(start.getTime() + delay * 60000) // 60000 milliseconds in a minute
    return { name, delay, adhan, start: toClock(start), time: toClock(adhan) }
  })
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
  const { name, delay, start, time } = prayers[i]
    row.firstElementChild.textContent = delay ? `${name} (starts ${start})` : name
    row.lastElementChild.textContent = time
})
}
getCurrentTimeInMinutes()
setInterval(getCurrentTimeInMinutes, 1000) // Update every second

// The date, and the sky in the arch. The sky only changes slowly, so once a minute is enough.
function showToday() {
  const now = new Date()
  const { fajr, sunrise, asr, maghrib, isha } = new PrayerTimes(place, now, params)
  document.querySelector('#today-date').textContent =
    now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  showSky({ now, fajr, sunrise, asr, maghrib, isha, moonDay: getHijri(now).day })
}
showToday()
setInterval(showToday, 60000)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) showToday()
})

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
  showBeads(count, dhikrs[step].goal)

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
document.querySelectorAll('.switch').forEach((group) => {
  const buttons = group.querySelectorAll('button')
  // Only the parts on the same screen as this switch
  const parts = group.closest('.screen').querySelectorAll('.part')

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      parts.forEach((part) => { part.hidden = part.id !== button.dataset.part })
      buttons.forEach((b) => b.classList.toggle('on', b === button))
    })
  })
})

// Displaying Duas in two different formats
const browse = document.querySelector('#dua-browse')
const categoryList = document.querySelector('#dua-categories')
const reader = document.querySelector('#dua-reader')
const duaList = document.querySelector('#dua-list')
const viewButtons = document.querySelectorAll('.views button')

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

// The shared version has no duas yet, so hide that side and its credit
if (duaData.duas.length === 0) {
  document.querySelector('#dhikr .switch').hidden = true
  document.querySelector('#dua-credit').closest('li').hidden = true
}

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
    views.hidden = searching
    results.hidden = !searching
    results.replaceChildren()
    if (!searching) return

    const found = duaData.duas.filter((dua) =>
    simplify(`${dua.title.en} ${dua.meaning.en} ${dua.arabic}`).includes(query)
)
results.append(make('p', 'found', `${found.length} found`), ...found.map(makeCard))
})

// Tracker: tick the prayers you've prayed today
const trackList = document.querySelector('#track-list')
const trackTotal = document.querySelector('#track-total')

// "2026-12-17", from the phone's own clock
function dayKey(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${date.getFullYear()}-${month}-${day}`
}

const trackDays = document.querySelector('#track-days')
let daysAgo = 0 // which day is open: 0 is today, 1 is yesterday

function dateFor(ago) {
  const date = new Date()
  date.setDate(date.getDate() - ago)
  return date
}

function getPrayed(key) {
  return JSON.parse(localStorage.getItem(key)) || []
}

// The row of 7 days, oldest first
function showDays() {
  trackDays.replaceChildren(...[6, 5, 4, 3, 2, 1, 0].map((ago) => {
    const date = dateFor(ago)
    const total = getPrayed('prayed-' + dayKey(date)).length
    const button = make('button', 'day', '')
    button.type = 'button'
    button.classList.toggle('on', ago === daysAgo)
    button.classList.toggle('full', total === 5)
    button.append(
      make('span', '', date.toLocaleDateString('en-GB', { weekday: 'short' })),
      make('strong', '', date.getDate()),
      make('span', '', `${total}/5`),
    )
    button.addEventListener('click', () => {
      daysAgo = ago
      showTracker()
    })
    return button
  }))
}

function showTracker() {
  const key = 'prayed-' + dayKey(dateFor(daysAgo))
  const prayed = getPrayed(key)

  function showTotal() {
    trackTotal.textContent = `${prayed.length} of 5 prayed`
    showDays()
  }

  trackList.replaceChildren(...getPrayers().map(({ name }) => {
    const row = make('label', 'track', '')
    const box = make('input', '', '')
    box.type = 'checkbox'
    box.checked = prayed.includes(name)
    box.addEventListener('change', () => {
      if (box.checked) prayed.push(name)
      else prayed.splice(prayed.indexOf(name), 1)
      localStorage.setItem(key, JSON.stringify(prayed))
      showTotal()
    })
    row.append(make('span', '', name), box)
    return row
  }))
  showTotal()
}

showTracker()
// Opening the tab always starts on today
document.querySelector('.tabs a[href="#tracker"]').addEventListener('click', () => {
  daysAgo = 0
  showTracker()
})

// Qibla: the compass itself is in compass.js
startCompass({ qibla: Qibla(place), latitude, longitude, onPhone: Capacitor.isNativePlatform() })

// Qur'an: a list of surahs, and tapping one opens it.

const surahList = document.querySelector('#surah-list')
const surahReader = document.querySelector('#surah-reader')
const surahVerses = document.querySelector('#surah-verses')
const bismillah = quranData[0].verses[0].text
let listPosition = 0 // how far down the list you were

// quran.json writes some marks in a way this font can't show,
// so swap each one for the version the font knows
const marks = {
  '\u0657': '\u08F0', // an ending
  '\u065E': '\u08F1', // un ending
  '\u0656': '\u08F2', // in ending
  '\u0652': '\u06DF', // small circle on a silent letter
}

function forFont(text) {
  return text
    .replaceAll('\u0623\u0653', '\u0640\u064E\u0654\u0627') // a hamza before a long a
    .replace(/[\u0657\u065E\u0656\u0652]/g, (mark) => marks[mark])
}

// One ayah, with its number in a green circle
function makeAyah(verse) {
  const ayah = make('p', 'ayah', forFont(verse.text) + ' ')
  // \u06DD is the ayah circle, and 'ar-EG' writes the number in Arabic
  const number = make('span', 'number', '\u06DD' + verse.id.toLocaleString('ar-EG'))
  ayah.append(number, ' ')
  return ayah
}

function openSurah(surah, ayah = 1) {
  if (!surahList.hidden) listPosition = window.scrollY
  document.querySelector('#surah-title').textContent = surah.transliteration
  surahVerses.replaceChildren(make('p', 'banner', 'سورة ' + surah.name))

  // Al-Fatihah already starts with the bismillah, and At-Tawbah has none
  if (surah.id !== 1 && surah.id !== 9) {
    surahVerses.append(make('p', 'bismillah', bismillah))
  }
  surahVerses.append(...surah.verses.map(makeAyah))

  surahList.hidden = true
  surahReader.hidden = false
  window.scrollTo(0, 0)
  if (ayah > 1) surahVerses.querySelectorAll('.ayah')[ayah - 1].scrollIntoView()
  saveLastRead(surah.id, ayah)
  showPull(0)
}

// A button for each surah
quranData.forEach((surah) => {
    const button = make('button', 'category', '')
    button.type = 'button'
    const arabicName = make('span', 'surah-name', surah.name)
    arabicName.lang = 'ar'
    button.append(
        make('span', 'total', surah.id),
        make('span', 'name', surah.transliteration),
        arabicName,
    )
    button.addEventListener('click', () => openSurah(surah))
    surahList.append(button)
})

document.querySelector('#surah-back').addEventListener('click', () => {
    surahReader.hidden = true
    surahList.hidden = false
    window.scrollTo(0, listPosition)
})

// Last read: remembers the surah and ayah you were on
const continueButton = document.querySelector('#continue')

function getLastRead() {
  return JSON.parse(localStorage.getItem('last-read'))
}

function saveLastRead(surahId, ayah) {
  localStorage.setItem('last-read', JSON.stringify({ surahId, ayah }))
  showContinue()
}

function showContinue() {
  const last = getLastRead()
  continueButton.hidden = !last || !surahReader.hidden
  if (!last) return
  const surah = quranData[last.surahId - 1]
  continueButton.textContent = `Continue: ${surah.transliteration}, ayah ${last.ayah}`
}

continueButton.addEventListener('click', () => {
  const last = getLastRead()
  openSurah(quranData[last.surahId - 1], last.ayah)
})

// While you scroll, find the first ayah still on screen
window.addEventListener('scroll', () => {
  if (surahReader.offsetParent === null) return // no surah is open
  const ayahs = [...surahVerses.querySelectorAll('.ayah')]
  const index = ayahs.findLastIndex((ayah) => ayah.getBoundingClientRect().top < 40)
    saveLastRead(getLastRead().surahId, Math.max(index, 0) + 1)
})

// Coming back to the tab returns to your ayah
document.querySelector('.tabs a[href="#quran"]').addEventListener('click', () => {
  if (surahReader.hidden) return
  surahVerses.querySelectorAll('.ayah')[getLastRead().ayah - 1].scrollIntoView()
})

document.querySelector('#surah-back').addEventListener('click', showContinue)
showContinue()

// Switches between a flowing page and a list of ayahs
const surahViewButton = document.querySelector('#surah-view')

function showSurahView(view) {
  surahVerses.classList.toggle('page', view === 'page')
  surahViewButton.textContent = view === 'page' ? 'Show as list' : 'Show as page'
  localStorage.setItem('surah-view', view)
}

surahViewButton.addEventListener('click', () => {
  const { ayah } = getLastRead()
  showSurahView(surahVerses.classList.contains('page') ? 'list' : 'page')
  // The text just moved, so go back to the same ayah
  if (ayah > 1) surahVerses.querySelectorAll('.ayah')[ayah - 1].scrollIntoView()
})

showSurahView(localStorage.getItem('surah-view') || 'page')

// Turning the page: pull past the end of a surah for the next one,
// or pull down at the top for the previous one
const nextButton = document.querySelector('#next-surah')
const prevButton = document.querySelector('#prev-surah')
const pullNeeded = 120 // how far to pull, in pixels
let pullStart = null // where the finger was when the page reached its edge
let pulled = 0 // plus is towards the next surah, minus is towards the previous one
let turning = false

// step is 1 for the next surah and -1 for the previous one
function getNearby(step) {
  return quranData[getLastRead().surahId - 1 + step]
}

function lift(degrees) {
  return `perspective(1200px) rotateY(${degrees}deg)`
}

// Next turns around the right edge, and previous turns around the left edge
function setHinge(step) {
  const middle = window.innerHeight / 2 - surahVerses.getBoundingClientRect().top
  surahVerses.style.transformOrigin = `${step === 1 ? 'right' : 'left'} ${middle}px`
}

function showButton(button, surah, part, words) {
  button.hidden = !surah // nothing before Al-Fatihah or after An-Nas
  if (!surah) return
  button.textContent = part === 1 ? 'Let go to turn the page' : `${words} ${surah.transliteration}`
  button.style.setProperty('--pulled', `${part * 100}%`)
}

function showPull(distance) {
  const step = distance < 0 ? -1 : 1
  if (!getNearby(step)) distance = 0
  if (pulled === 0 && distance !== 0) setHinge(step)
  pulled = distance

  const part = Math.min(Math.abs(distance) / pullNeeded, 1)
  showButton(nextButton, getNearby(1), step === 1 ? part : 0, 'Pull up for')
  showButton(prevButton, getNearby(-1), step === -1 ? part : 0, 'Pull down for')
  surahVerses.style.transform = part === 0 ? '' : lift(part * 15 * step)
}

async function turnPage(step) {
  const surah = getNearby(step)
  if (turning || !surah) return
  turning = true
  // Skip the animation for people who turned animations off on their phone
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!calm) {
    if (pulled === 0) setHinge(step)
    const from = surahVerses.style.transform || lift(0)
    await surahVerses.animate({ transform: [from, lift(90 * step)] }, { duration: 350, easing: 'ease-in' }).finished
  }
  if (step === 1) {
    openSurah(surah)
  } else {
    // Going back lands on the end of the surah, like in a book
    openSurah(surah, surah.verses.length)
    window.scrollTo(0, document.documentElement.scrollHeight)
  }
  if (!calm) surahVerses.animate({ opacity: [0, 1] }, 250)
  turning = false
}

function atTop() {
  return window.scrollY <= 0
}

function atEnd() {
  return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
}

window.addEventListener('touchmove', (event) => {
  if (surahReader.offsetParent === null || turning) return
  const finger = event.touches[0].clientY
  if (!atTop() && !atEnd()) pullStart = null
  else if (pullStart === null) pullStart = finger

  let distance = pullStart === null ? 0 : pullStart - finger
  if (distance > 0 && !atEnd()) distance = 0
  if (distance < 0 && !atTop()) distance = 0
  showPull(distance)
}, { passive: true })

window.addEventListener('touchend', () => {
  pullStart = null
  if (surahReader.offsetParent === null || turning) return
  if (Math.abs(pulled) >= pullNeeded) turnPage(Math.sign(pulled))
  else showPull(0)
})

nextButton.addEventListener('click', () => turnPage(1))
prevButton.addEventListener('click', () => turnPage(-1))
document.querySelector('#surah-end-back').addEventListener('click', () => {
  document.querySelector('#surah-back').click()
})

// Settings: opened from the gear on the Today screen
document.querySelector('#open-settings').addEventListener('click', () => {
  showScreen('settings')
  window.scrollTo(0, 0)
})
document.querySelector('#settings-back').addEventListener('click', () => showScreen('today'))

function showAsr() {
  const asr = getPrayers().find((prayer) => prayer.name === 'Asr')
  document.querySelector('#asr-time').textContent = `Asr starts today: ${asr.start}`
}

// One row for each choice
const asrChoices = {
  hanafi: 'Hanafi (later)',
  shafi: "Shafi'i, Maliki, Hanbali (earlier)",
}

Object.entries(asrChoices).forEach(([choice, label]) => {
  const row = make('label', 'choice', '')
  const option = make('input', '', '')
  option.type = 'radio'
  option.name = 'asr'
  option.value = choice
  option.checked = choice === localStorage.getItem('asr')
  option.addEventListener('change', () => {
    updateAlerts()
    setAsr(choice)
    showAsr()
  })
  row.append(make('span', '', label), option)
  document.querySelector('#asr-choices').append(row)
})
showAsr()

// Adhan delay: one number box for each prayer
getPrayers().forEach(({ name, delay }) => {
  const row = make('label', 'choice', '')
  const box = make('input', 'delay', '')
  box.type = 'number'
  box.min = 0
  box.max = 60
  box.value = delay
  box.addEventListener('change', () => {

// Keep it a whole number from 0 to 60
  const minutes = Math.min(Math.max(Math.round(Number(box.value)), 0), 60)
  box.value = minutes
  delays[name] = minutes
  localStorage.setItem('delays', JSON.stringify(delays))
  updateAlerts()
  })
  row.append(make('span', '', name), box)
  document.querySelector('#delays').append(row)
})

// Adhan alerts: the phone shows one at each adhan, even when the app is closed
const onPhone = Capacitor.isNativePlatform() // false in the browser on your PC
const alertsHelp = document.querySelector('#alerts-help')
const testButton = document.querySelector('#alerts-test')

const alertsBox = make('input', '', '')
alertsBox.type = 'checkbox'
alertsBox.checked = localStorage.getItem('alerts') === 'on'
alertsBox.disabled = !onPhone
document.querySelector('#alerts-box').append(alertsBox)

function showAlerts() {
  testButton.hidden = !alertsBox.checked || !onPhone
  alertsHelp.textContent = onPhone
    ? 'Open the app at least once a week to keep the alerts coming.'
    : 'Alerts only work in the phone app.'
}

// Our own Android code, in AdhanPlugin.java
const FullAdhan = registerPlugin('FullAdhan')

// Clears the old adhans, then sets new ones for the next 7 days
async function updateAlerts() {
  if (!onPhone) return
  // The old alerts, numbers 1 to 35, so you don't get two at once
  const old = Array.from({ length: 35 }, (_, i) => ({ id: i + 1 }))
  await LocalNotifications.cancel({ notifications: old })

  const alarms = []
  const permission = await LocalNotifications.checkPermissions()
  if (alertsBox.checked && permission.display === 'granted') {
    for (let day = 0; day < 7; day++) {
      // dateFor counts back, so a minus number counts forward
      getPrayers(dateFor(-day)).forEach(({ name, time, adhan }) => {
        if (adhan > new Date()) alarms.push({ name, time, at: adhan.getTime() })
      })
    }
  }
  await FullAdhan.set({ alarms }) // an empty list turns them all off
}

alertsBox.addEventListener('change', async () => {
  if (alertsBox.checked) {
    const permission = await LocalNotifications.requestPermissions()
    alertsBox.checked = permission.display === 'granted'
  }
  localStorage.setItem('alerts', alertsBox.checked ? 'on' : 'off')
  showAlerts()
  updateAlerts()
})

testButton.addEventListener('click', async () => {
  try {
    const { allowed } = await FullAdhan.check()
    if (!allowed) {
      alertsHelp.textContent = 'Allow full screen notifications, then come back and test again.'
      await FullAdhan.openSettings()
      return
    }
    await FullAdhan.test()
    alertsHelp.textContent = 'Lock your phone now. The adhan starts in 10 seconds.'
  } catch (error) {
    alertsHelp.textContent = `Error: ${error.message}`
  }
})

if (onPhone) {
  // A channel is a type of alert people can change in their phone's settings
  LocalNotifications.deleteChannel({ id: 'adhan' })
  LocalNotifications.deleteChannel({ id: 'adhan-sound' })
  // Set the next 7 days again each time the app is opened
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateAlerts()
  })
}

showAlerts()
updateAlerts()


// Adhan sound: people can choose their own file
const soundName = document.querySelector('#sound-name')
const soundPick = document.querySelector('#sound-pick')
const soundReset = document.querySelector('#sound-reset')

async function showSound() {
  soundPick.disabled = !onPhone
  if (!onPhone) {
    soundName.textContent = 'You can choose a sound in the phone app.'
    return
  }
  const { name, builtIn } = await FullAdhan.getSound()
  const original = builtIn ? "The app's own adhan" : "Your phone's alarm sound"
  soundName.textContent = `Playing: ${name || original}`
  soundReset.hidden = !name
}

soundPick.addEventListener('click', async () => {
  try {
    await FullAdhan.pickSound()
    await showSound()
  } catch (error) {
    soundName.textContent = `Error: ${error.message}`
  }
})

soundReset.addEventListener('click', async () => {
  await FullAdhan.resetSound()
  showSound()
})

showSound()

// Location: asks the phone where you are, then saves it
const placeText = document.querySelector('#place')
placeText.textContent = saved
  ? `Using your location: ${latitude.toFixed(2)}, ${longitude.toFixed(2)}`
  : 'Using Dhaka'

function savePosition(position) {
  const { latitude, longitude } = position.coords
  localStorage.setItem('place', JSON.stringify({ latitude, longitude }))
  location.reload() // start again, so every screen uses the new place
}

function showPlaceError(error) {
  placeText.textContent = error.code === 1 // 1 means the person said no
    ? 'Location is not allowed. Turn it on for this app in your phone settings.'
    : "Couldn't find your location. Check that location is on, then try again."
}

document.querySelector('#find-place').addEventListener('click', () => {
  placeText.textContent = 'Finding you...'
  navigator.geolocation.getCurrentPosition(savePosition, showPlaceError, { timeout: 20000 })
})

// Calculation method: a drop-down list with every method
const methodInfo = document.querySelector('#method-info')
const methodSelect = make('select', '', '')
methodSelect.ariaLabel = 'Calculation method'

Object.entries(methods).forEach(([id, [name]]) => {
  const option = make('option', '', name)
  option.value = id
  methodSelect.append(option)
})
methodSelect.value = localStorage.getItem('method') || 'karachi'
document.querySelector('#method-choices').append(methodSelect)

function showMethod() {
  const [fajr, , , , isha] = getPrayers()
  const ishaRule = params.ishaInterval ? `${params.ishaInterval} min after sunset` : `${params.ishaAngle}°`
  methodInfo.textContent = `Fajr ${params.fajrAngle}°, Isha ${ishaRule}. Today: Fajr ${fajr.start}, Isha ${isha.start}`
}

methodSelect.addEventListener('change', () => {
  localStorage.setItem('method', methodSelect.value)
  params = methods[methodSelect.value][1]()
  setAsr(localStorage.getItem('asr')) // the new settings need your Asr choice too
  showMethod()
  showAsr()
  updateAlerts()
})
showMethod()

// The phone's Back button: one step back inside the app
function goBack() {
  // If the screen has its own Back button, press that one.
  // offsetParent is null when a button is hidden.
  const backButtons = [...document.querySelectorAll('#setup-back, #settings-back, #surah-back, #dua-back')]
  const visible = backButtons.find((button) => button.offsetParent !== null)

  if (visible) visible.click()
  else if (document.querySelector('#today').hidden) showScreen('today')
  else App.minimizeApp() // already on Today, so leave the app
}

if (onPhone) App.addListener('backButton', goBack)

// Ramadan: one button for each day of fasting
const ramadanDays = document.querySelector('#ramadan-days')
const ramadanTotal = document.querySelector('#ramadan-total')

// Finds this Ramadan or the next one. It starts looking 60 days ago,
// so the last Ramadan stays for a month after it ends.
function findRamadan() {
  for (let ago = 60; ago > -330; ago--) {
    const date = dateFor(ago)
    const { day, month, year } = getHijri(date)
    if (month === 9 && day === 1) return { year, start: dayKey(date) }
  }
}

const ramadan = findRamadan()
const ramadanKey = `ramadan-${ramadan.year}` // each year is saved on its own
// Looks like { start: '2027-02-08', days: { 1: 'fasted', 2: 'makeup' } }
const fasting = JSON.parse(localStorage.getItem(ramadanKey)) || { start: ramadan.start, days: {} }

function saveFasting() {
  localStorage.setItem(ramadanKey, JSON.stringify(fasting))
  showRamadan()
}

// Day 1 is the start date, day 2 is one day later, and so on
function fastDate(number) {
  const [year, month, day] = fasting.start.split('-').map(Number)
  return new Date(year, month - 1, day + number - 1)
}

const nextMark = { fasted: 'makeup', makeup: undefined } // what the next tap does
const markNames = { fasted: 'fasted', makeup: 'to make up' }

function showRamadan() {
  const now = new Date()
  const marks = Object.values(fasting.days)
  const fasted = marks.filter((mark) => mark === 'fasted').length
  const makeUp = marks.filter((mark) => mark === 'makeup').length
  const daysLeft = Math.ceil((fastDate(1) - now) / 86400000) // milliseconds in a day
  ramadanTotal.textContent = daysLeft > 0
    ? `Ramadan ${ramadan.year} starts in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`
    : `Ramadan ${ramadan.year}: ${fasted} fasted, ${makeUp} to make up`

  const buttons = Array.from({ length: 30 }, (_, i) => {
    const number = i + 1
    const date = fastDate(number)
    const mark = fasting.days[number]
    const button = make('button', `fast ${mark || ''}`, '')
    button.type = 'button'
    button.disabled = date > now // you can't mark a day that hasn't come yet
    button.classList.toggle('today', dayKey(date) === dayKey(now))
    button.ariaLabel = `Day ${number}, ${markNames[mark] || 'not marked'}`
    button.append(
      make('strong', '', number),
      make('span', '', date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })),
    )
    button.addEventListener('click', () => {
      fasting.days[number] = mark ? nextMark[mark] : 'fasted'
      saveFasting()
    })
    return button
  })
  ramadanDays.replaceChildren(...buttons)
}

const startBox = make('input', '', '')
startBox.type = 'date'
startBox.ariaLabel = 'First day of fasting'
startBox.value = fasting.start
startBox.addEventListener('change', () => {
  if (!startBox.value) return // the date was cleared
  fasting.start = startBox.value
  saveFasting()
})
document.querySelector('#ramadan-start').append(startBox)

showRamadan()

// Today's fast: from the start of Fajr to the start of Maghrib, without your adhan delays
function showFastTimes() {
  const [fajr, , , maghrib] = getPrayers()
  document.querySelector('#fast-times').textContent =
    `Today: suhoor ends ${fajr.start}, iftar ${maghrib.start}`
}
showFastTimes()
document.querySelector('.tabs a[href="#tracker"]').addEventListener('click', showFastTimes)

// Opening the tab updates which day is today
document.querySelector('.tabs a[href="#tracker"]').addEventListener('click', showRamadan)

// Optional accounts, in Settings
addAccount()

// Light or dark, and the donation buttons, in Settings
startTheme()
addDonate()

// Help for phones that block the adhan, then the first-run setup
addHelp(FullAdhan, onPhone)
startSetup()

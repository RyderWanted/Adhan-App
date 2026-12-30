// Backup files, for people who keep their progress on this phone without an account
import { Capacitor, registerPlugin } from '@capacitor/core'
import quranData from './quran.json'
import { merge, isSynced } from './merge.js'
import { themes } from './colours.js'

const Backup = registerPlugin('Backup') // BackupPlugin.java

export function readPhone() {
  return Object.fromEntries(Object.entries(localStorage).filter(([key]) => isSynced(key)))
}

// Gives back false if they went back without saving
export async function saveBackup() {
  const now = new Date()
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((number) => String(number).padStart(2, '0')).join('-')
  const name = `adhan-app-backup-${day}.json`
  const text = JSON.stringify({ app: 'adhan-app', version: 1, saved: now.toISOString(), data: readPhone() }, null, 2)

  if (Capacitor.isNativePlatform()) return (await Backup.save({ name, text })).saved

  // In a browser, it downloads like any other file
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  return true
}

// ---------- Checking a file, so a damaged one can't break the app ----------

const prayers = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isWhole = (value, most) => Number.isInteger(value) && value >= 0 && value <= most
const isDate = (value) => /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value))
const oneOf = (...choices) => (text) => choices.includes(text)

const checks = {
  'dhikr-step': (text) => /^[0-2]$/.test(text),
  'dhikr-count': (text) => /^\d\d?$/.test(text) && Number(text) < 34,
  dhikrs: (text) => {
    const dhikrs = JSON.parse(text)
    return Array.isArray(dhikrs) && dhikrs.every((dhikr) => isObject(dhikr) && isWhole(dhikr.id, Number.MAX_SAFE_INTEGER)
      && typeof dhikr.name === 'string' && dhikr.name.trim() !== '' && dhikr.name.length <= 200
      && isWhole(dhikr.goal, 9999) && dhikr.goal > 0 && isWhole(dhikr.count, dhikr.goal))
  },
  'dhikr-chosen': (text) => /^(tasbih-fatimah|\d{1,16})$/.test(text),
  'dua-view': oneOf('list', 'grid'),
  'surah-view': oneOf('list', 'page'),
  asr: oneOf('hanafi', 'shafi'),
  'colour-theme': oneOf('custom', ...Object.keys(themes)),
  'custom-colours': (text) => {
    const colours = JSON.parse(text)
    return isObject(colours) && Object.keys(colours).length === 3
      && ['primary', 'secondary', 'tertiary'].every((part) => /^#[0-9a-f]{6}$/.test(colours[part]))
  },
  method: (text) => [...document.querySelectorAll('#method-choices option')].some((option) => option.value === text),
  delays: (text) => {
    const delays = JSON.parse(text)
    return isObject(delays) && Object.entries(delays).every(([name, minutes]) => prayers.includes(name) && isWhole(minutes, 60))
  },
  'last-read': (text) => {
    const { surahId, ayah } = JSON.parse(text)
    const surah = quranData.find(({ id }) => id === surahId)
    return Boolean(surah) && isWhole(ayah, surah.verses.length) && ayah > 0
  },
}

function checkPrayed(text) {
  const prayed = JSON.parse(text)
  return Array.isArray(prayed) && prayed.every((name) => prayers.includes(name))
}

function checkRamadan(text) {
  const { start, days } = JSON.parse(text)
  return isDate(start) && isObject(days) && Object.entries(days).every(([day, mark]) =>
    /^([1-9]|[12]\d|30)$/.test(day) && ['fasted', 'makeup'].includes(mark))
}

function isGood(key, text) {
  if (!isSynced(key) || typeof text !== 'string') return false
  try {
    if (key.startsWith('prayed-')) return checkPrayed(text)
    if (key.startsWith('ramadan-')) return checkRamadan(text)
    return checks[key](text)
  } catch {
    return false
  }
}

// Gives back { data, about }, or null if this isn't a backup of this app
export async function readBackup(file) {
  if (file.size > 5000000) return null
  let backup
  try {
    backup = JSON.parse(await file.text())
  } catch {
    return null
  }
  if (!isObject(backup) || backup.app !== 'adhan-app' || !isObject(backup.data)) return null

  const data = Object.fromEntries(Object.entries(backup.data).filter(([key, text]) => isGood(key, text)))
  const skipped = Object.keys(backup.data).length - Object.keys(data).length
  const days = Object.keys(data).filter((key) => key.startsWith('prayed-') && data[key] !== '[]').length
  const saved = new Date(backup.saved)
  const date = Number.isNaN(saved.getTime())
    ? 'an unknown date'
    : saved.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const about = `Backup from ${date}, with ${days} ${days === 1 ? 'day' : 'days'} of prayers.`
    + (skipped ? ` ${skipped} damaged or unknown items will be left out.` : '')
  return { data, about }
}

// Adds the backup to what is on this phone: prayer ticks add up, and settings come from the file
export function restoreBackup(data) {
  Object.entries(merge(readPhone(), data, null)).forEach(([key, value]) => localStorage.setItem(key, value))
  location.reload() // start again, so every screen shows the new records
}

// Decides what to keep when the phone and the account both have records.
// All three are lists of saved items, like { 'prayed-2026-12-30': '["Fajr"]' }.
//   phone: what this phone has now
//   cloud: what the account has now
//   base:  what both had after the last sync, or null the first time

// Everything that syncs. Your location and adhan alerts stay on each phone.
const synced = /^(prayed-\d{4}-\d\d-\d\d|ramadan-\d{4}|last-read|dhikr-step|dhikr-count|dhikrs|dhikr-chosen|dua-view|surah-view|asr|method|delays|colour-theme|custom-colours)$/

export function isSynced(key) {
  return synced.test(key)
}

export function isRecord(key) {
  return /^(prayed|ramadan)-/.test(key)
}

// Whoever changed something since the last sync wins.
// If both did, the phone wins, except the first time: then the account wins,
// because a new phone only has the starting settings.
function choose(phone, cloud, base, firstTime) {
  if (phone === cloud) return phone
  if (phone === base) return cloud
  if (cloud === base) return phone
  return firstTime ? cloud : phone
}

// ["Fajr", "Asr"]: chooses for each prayer, so ticks from two phones add up
function mergePrayed(phone, cloud, base) {
  const [onPhone, inCloud, before] = [phone, cloud, base].map((text) => JSON.parse(text || '[]'))
  const names = [...new Set([...inCloud, ...onPhone])]
  return JSON.stringify(names.filter((name) =>
    choose(onPhone.includes(name), inCloud.includes(name), before.includes(name)),
  ))
}

// { start, days: { 1: 'fasted' } }: chooses for each day of fasting
function mergeRamadan(phone, cloud, base, firstTime) {
  const [onPhone, inCloud, before] = [phone, cloud, base].map((text) => JSON.parse(text || '{"days":{}}'))
  const days = {}
  for (let day = 1; day <= 30; day++) {
    const mark = choose(onPhone.days[day], inCloud.days[day], before.days[day], firstTime)
    if (mark) days[day] = mark
  }
  return JSON.stringify({ start: choose(onPhone.start, inCloud.start, before.start, firstTime), days })
}

// [{ id, name, goal, count }]: chooses for each dhikr, so ones added on two phones are all kept
function mergeDhikrs(phone, cloud, base, firstTime) {
  const [onPhone, inCloud, before] = [phone, cloud, base].map((text) =>
    Object.fromEntries(JSON.parse(text || '[]').map((dhikr) => [dhikr.id, JSON.stringify(dhikr)])))
  const ids = Object.keys({ ...inCloud, ...onPhone }).sort((one, two) => one - two) // oldest first
  const kept = ids.map((id) => choose(onPhone[id], inCloud[id], before[id], firstTime))
  return JSON.stringify(kept.filter(Boolean).map((text) => JSON.parse(text)))
}

export function merge(phone, cloud, base) {
  const firstTime = base === null
  const before = base || {}
  const merged = {}
  new Set([...Object.keys(phone), ...Object.keys(cloud)]).forEach((key) => {
    if (!isSynced(key)) return
    const both = [phone[key], cloud[key], before[key]]
    if (phone[key] === undefined || cloud[key] === undefined || phone[key] === cloud[key]) {
      merged[key] = phone[key] ?? cloud[key]
    } else if (key.startsWith('prayed-')) merged[key] = mergePrayed(...both)
    else if (key.startsWith('ramadan-')) merged[key] = mergeRamadan(...both, firstTime)
    else if (key === 'dhikrs') merged[key] = mergeDhikrs(...both, firstTime)
    else merged[key] = choose(...both, firstTime)
  })
  return merged
}

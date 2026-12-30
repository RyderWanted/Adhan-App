// Where your progress is kept: on this phone only, or in an account that syncs between phones.
// Without an account, this app doesn't send your progress anywhere.
import { initializeApp } from 'firebase/app'
import {
  initializeAuth, indexedDBLocalPersistence, onAuthStateChanged,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification,
  sendPasswordResetEmail, signOut, deleteUser, reauthenticateWithCredential, EmailAuthProvider,
} from 'firebase/auth'
import { getFirestore, doc, runTransaction, deleteDoc } from 'firebase/firestore/lite'
import { firebaseConfig } from './firebase-config.js'
import { merge, isRecord } from './merge.js'
import { readPhone, saveBackup, readBackup, restoreBackup } from './backup.js'
import './account.css'

const app = initializeApp(firebaseConfig)
const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence }) // stay signed in
const db = getFirestore(app)

// ---------- Sync ----------

// What this phone and the account both had after the last sync
function readBase(uid) {
  const saved = JSON.parse(localStorage.getItem('sync-base'))
  return saved && saved.uid === uid ? saved.data : null
}

function same(one, two) {
  const keys = new Set([...Object.keys(one), ...Object.keys(two)])
  return [...keys].every((key) => one[key] === two[key])
}

const noInternet = { code: 'auth/network-request-failed' } // see problems below
let running = null // the sync that is happening now, if any
let paused = false // true while an account is being signed out or deleted

function sync() {
  running ??= syncNow().finally(() => { running = null })
  return running
}

// Gives back true if this phone got new records
async function syncNow(checked = false) {
  const user = auth.currentUser
  const { uid } = user
  const place = doc(db, 'users', uid)
  let phone, merged, missing

  if (!navigator.onLine) throw noInternet
  // A transaction starts again if another phone saves at the same moment
  const saving = runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(place)
    missing = !snapshot.exists() && !checked && readBase(uid) !== null
    if (missing) return
    const cloud = snapshot.exists() ? JSON.parse(snapshot.data().data) : {}
    phone = readPhone()
    merged = merge(phone, cloud, readBase(uid))
    if (!snapshot.exists() || !same(merged, cloud)) {
      transaction.set(place, { data: JSON.stringify(merged) })
    }
  })
  // Give up after 15 seconds, so a bad connection doesn't leave you waiting
  const tooLong = new Promise((_, reject) => { setTimeout(reject, 15000, noInternet) })
  await Promise.race([saving, tooLong])

  // Synced before, but now it's gone: maybe the account was deleted on another phone.
  // reload() asks Firebase, and signs you out here too if it was.
  if (missing) {
    await user.reload()
    return syncNow(true)
  }

  if (!same(phone, readPhone())) return syncNow(checked) // you changed something meanwhile
  localStorage.setItem('sync-base', JSON.stringify({ uid, data: merged }))
  if (same(phone, merged)) return false
  Object.entries(merged).forEach(([key, value]) => localStorage.setItem(key, value))
  return true
}

// ---------- The Your progress part of Settings ----------

const problems = {
  'auth/invalid-credential': 'The email or password is wrong.',
  'auth/invalid-email': "That doesn't look like an email address.",
  'auth/email-already-in-use': 'This email already has an account. Press Sign in instead.',
  'auth/weak-password': 'Choose a longer password, with at least 6 characters.',
  'auth/password-does-not-meet-requirements': 'Choose a longer password.',
  'auth/missing-password': 'Type your password.',
  'auth/too-many-requests': 'Too many tries. Wait a while, then try again.',
  'auth/network-request-failed': "Couldn't connect. Check your internet, then try again.",
}

function explain(error) {
  if (problems[error.code]) return problems[error.code]
  if (String(error.code).startsWith('auth/')) return `Something went wrong. Check your internet, then try again. (${error.code})`
  return `Something went wrong: ${error.message}`
}

export function addAccount() {
  const section = document.createElement('section')
  section.id = 'account'
  section.innerHTML = `
    <h2>Your progress</h2>
    <div id="account-choice">
      <label class="choice"><span>Keep it on this phone only</span><input type="radio" name="keep" value="phone"></label>
      <label class="choice"><span>Sync it with an account</span><input type="radio" name="keep" value="account"></label>
    </div>
    <div id="account-phone">
      <p>No account needed. This app doesn't send your progress anywhere. Removing the app deletes it, so save a backup file before you do that or change phones.</p>
      <button type="button" id="account-save">Save a backup file</button>
      <button type="button" id="account-open">Restore a backup</button>
      <input type="file" id="account-file" aria-label="Backup file" hidden>
      <div id="account-found" hidden>
        <p><span id="account-about"></span> It will be added to what's on this phone. If a setting is different, the one in the backup is used.</p>
        <button type="button" id="account-restore">Add it to this phone</button>
        <button type="button" id="account-cancel">Cancel</button>
      </div>
      <p class="small">The file has your prayer and fasting records, last read, saved dhikrs with their counts, and settings. Your location, alerts and adhan sound are not in it. Your phone's own Google backup may also keep a copy of the app's data.</p>
    </div>
    <form id="account-out" hidden>
      <p>Your progress is kept online and shows on your other phones.</p>
      <label>Email <input type="email" id="account-email" autocomplete="email" required></label>
      <label>Password <input type="password" id="account-password" autocomplete="current-password" required></label>
      <p class="small">An account saves your prayer and fasting records, last read, saved dhikrs with their counts, and settings with Google Firebase. The people who run this app could technically see them. Your location is not saved.</p>
      <button type="submit">Sign in</button>
      <button type="button" id="account-create">Create account</button>
      <button type="button" id="account-forgot">Forgot password?</button>
    </form>
    <div id="account-in" hidden>
      <p>Signed in as <strong id="account-name"></strong></p>
      <button type="button" id="account-sync">Sync now</button>
      <button type="button" id="account-leave">Sign out</button>
      <p class="small">Signing out removes your prayer and fasting records from this phone. They stay in your account.</p>
      <details>
        <summary>Delete account</summary>
        <form id="account-delete">
          <p>This deletes your account and everything saved online. The records on this phone stay.</p>
          <label>Password <input type="password" id="account-check" autocomplete="current-password" required></label>
          <button type="submit">Delete my account</button>
        </form>
      </details>
    </div>
    <p id="account-status" role="status"></p>`

  // It goes just above Credits
  document.querySelector('#settings .credits').previousElementSibling.before(section)

  const find = (name) => section.querySelector(`#account-${name}`)
  const say = (text) => { find('status').textContent = text }

  // Runs one job at a time, and shows a message if it fails
  async function run(busyText, job) {
    const buttons = section.querySelectorAll('button')
    buttons.forEach((button) => { button.disabled = true })
    say(busyText)
    try {
      say(await job() || '')
    } catch (error) {
      say(explain(error))
    }
    buttons.forEach((button) => { button.disabled = false })
  }

  // Shows the part that fits the choice, or the account when someone is signed in
  function showChoice() {
    const signedIn = Boolean(auth.currentUser)
    const keep = localStorage.getItem('keep') || 'phone'
    find('choice').hidden = signedIn
    find('in').hidden = !signedIn
    find('phone').hidden = signedIn || keep !== 'phone'
    find('out').hidden = signedIn || keep !== 'account'
    section.querySelectorAll('[name=keep]').forEach((option) => { option.checked = option.value === keep })
  }

  find('choice').addEventListener('change', (event) => {
    localStorage.setItem('keep', event.target.value)
    say('')
    showChoice()
  })

  find('save').addEventListener('click', () => run('', async () => (
    await saveBackup() ? 'Backup saved. Keep the file somewhere safe.' : 'No backup was saved.'
  )))

  let found = null // the backup they chose, waiting for a yes
  function showFound(backup) {
    found = backup
    find('found').hidden = !backup
    if (backup) find('about').textContent = backup.about
  }

  find('open').addEventListener('click', () => find('file').click())
  find('file').addEventListener('change', () => run('Reading the file...', async () => {
    const [file] = find('file').files
    const backup = file ? await readBackup(file) : null
    find('file').value = '' // so the same file can be chosen again
    showFound(backup)
    return file && !backup ? "This isn't a backup file from this app." : ''
  }))
  find('restore').addEventListener('click', () => restoreBackup(found.data))
  find('cancel').addEventListener('click', () => showFound(null))

  async function syncAndSay() {
    if (!auth.currentUser || paused) return
    try {
      if (await sync()) location.reload() // start again, so every screen shows the new records
      const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      say(`Synced at ${time}`)
    } catch {
      say(auth.currentUser
        ? "Couldn't sync. Your records are safe on this phone, and it will try again."
        : 'You were signed out. Your records are still on this phone.')
    }
  }

  find('out').addEventListener('submit', (event) => {
    event.preventDefault() // don't load a new page
    run('Signing in...', async () => {
      await signInWithEmailAndPassword(auth, find('email').value.trim(), find('password').value)
    })
  })

  find('create').addEventListener('click', () => {
    if (!find('out').reportValidity()) return
    run('Creating your account...', async () => {
      const { user } = await createUserWithEmailAndPassword(auth, find('email').value.trim(), find('password').value)
      await sendEmailVerification(user).catch(() => {}) // the account works without it
    })
  })

  find('forgot').addEventListener('click', () => {
    if (!find('email').reportValidity()) return
    run('Sending...', async () => {
      await sendPasswordResetEmail(auth, find('email').value.trim())
      return 'If this email has an account, a link to choose a new password is on its way. Check your spam folder too.'
    })
  })

  find('sync').addEventListener('click', () => run('Syncing...', async () => {
    await syncAndSay()
    return find('status').textContent
  }))

  find('leave').addEventListener('click', () => run('Signing out...', async () => {
    await sync() // if this fails, you stay signed in and nothing is lost
    paused = true
    try {
      await signOut(auth)
      Object.keys(localStorage)
        .filter((key) => isRecord(key) || ['sync-base', 'last-read', 'dhikr-step', 'dhikr-count', 'dhikrs', 'dhikr-chosen'].includes(key))
        .forEach((key) => localStorage.removeItem(key))
      location.reload()
    } finally {
      paused = false
    }
  }))

  find('delete').addEventListener('submit', (event) => {
    event.preventDefault()
    run('Deleting...', async () => {
      const user = auth.currentUser
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, find('check').value))
      paused = true
      try {
        await running?.catch(() => {})
        await deleteDoc(doc(db, 'users', user.uid))
        await deleteUser(user)
        localStorage.removeItem('sync-base')
      } finally {
        paused = false
      }
      return 'Your account is deleted.'
    })
  })

  showChoice()

  // Runs when the app opens, and each time someone signs in or out
  onAuthStateChanged(auth, (user) => {
    showChoice()
    section.querySelectorAll('form input').forEach((input) => { input.value = '' })
    if (!user) return
    find('name').textContent = user.email
    syncAndSay()
  })

  // Sync when you open or leave the app, and every 2 minutes if something changed
  document.addEventListener('visibilitychange', syncAndSay)
  setInterval(() => {
    if (document.hidden || !auth.currentUser) return
    if (!same(readPhone(), readBase(auth.currentUser.uid) || {})) syncAndSay()
  }, 120000)
}

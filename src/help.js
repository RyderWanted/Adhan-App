// "Adhan not ringing?" in Settings: some phones block the adhan to save battery,
// so this shows what to change on the phone you are using

const everyPhone = [
  'Turn up the alarm volume. The adhan uses it, not the media volume.',
  'Allow notifications for Adhan App.',
  'If you use Do Not Disturb, allow alarms in its settings.',
  'Open the app at least once a week, because it sets the adhan 7 days ahead.',
]

// Extra steps for each brand. Names can differ a little between phones.
const xiaomi = [
  'Under Other permissions, allow "Show on Lock screen" and "Open new windows while running in the background".',
  'In the app settings, turn on Autostart (or Background autostart).',
  'In the app settings, set Battery saver to "No restrictions".',
]
const oppo = [
  'In the app settings, open Battery usage. Allow auto launch and background activity.',
]
const brands = {
  xiaomi,
  redmi: xiaomi,
  poco: xiaomi,
  samsung: [
    'In the app settings, open Battery and choose "Unrestricted".',
    'In your phone\'s Battery settings, open Background usage limits. Add Adhan App to "Never sleeping apps" (or "Never auto sleeping apps").',
  ],
  oppo,
  realme: oppo,
  oneplus: oppo,
  vivo: [
    'In your phone\'s Battery settings, allow background power use for Adhan App.',
    'In the app settings, allow Autostart.',
  ],
  huawei: [
    'In your phone\'s Battery settings, open App launch. Set Adhan App to manual, and turn on all three switches.',
  ],
}

function makeList(items) {
  const list = document.createElement('ul')
  list.append(...items.map((text) => {
    const item = document.createElement('li')
    item.textContent = text
    return item
  }))
  return list
}

export async function addHelp(FullAdhan, onPhone) {
  const help = document.createElement('details') // the browser opens and closes this by itself
  help.id = 'phone-help'
  const title = document.createElement('summary')
  title.textContent = 'Adhan not ringing?'
  help.append(title, makeList(everyPhone))
  document.querySelector('#alerts-test').after(help)
  if (!onPhone) return

  function addButton(text, page) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = text
    button.addEventListener('click', () => FullAdhan.openPage({ page }))
    help.append(button)
  }

  const { brand } = await FullAdhan.getPhone()
  if (brands[brand]) {
    const heading = document.createElement('strong')
    heading.textContent = 'Your phone also needs this:'
    help.append(heading, makeList(brands[brand]))
  }
  addButton('Open app settings', 'app')
  if (brands[brand] === xiaomi) addButton('Open Other permissions', 'xiaomi')
}

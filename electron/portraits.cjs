// Saves the sheet of portraits that `src/malaga/portraits.ts` draws. See `npm run portraits`.
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
app.setPath('userData', fs.mkdtempSync(path.join(app.getPath('temp'), 'portraits-')))
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 600, height: 400, show: false, webPreferences: { backgroundThrottling: false } })
  let broken = ''
  win.webContents.on('console-message', (e) => { if (e.level === 'error') broken = e.message })
  await win.loadFile(path.join(root, 'dist-portraits/portraits.html'))
  let url = null
  for (let i = 0; i < 300 && !url && !broken; i++) {
    await new Promise((done) => setTimeout(done, 200))
    url = await win.webContents.executeJavaScript('window.sheet ?? null')
  }
  if (url) fs.writeFileSync(path.join(root, 'src/malaga/portraits.webp'), Buffer.from(url.split(',')[1], 'base64'))
  else console.error(broken || 'No sheet after a minute')
  app.exit(url ? 0 : 1)
})

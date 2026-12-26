const { app, BrowserWindow, screen } = require('electron')
const fs = require('fs')
const path = require('path')

const STRIP_HEIGHT = Number(process.env.HARBOR_HEIGHT) || 280
const shotPath = process.env.HARBOR_SHOT
const query = Object.fromEntries(new URLSearchParams(process.env.HARBOR_QUERY ?? ''))

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

app.whenReady().then(() => {
  const { workArea } = screen.getPrimaryDisplay()
  const win = new BrowserWindow({
    x: workArea.x,
    y: workArea.y + workArea.height - STRIP_HEIGHT,
    width: Number(process.env.HARBOR_WIDTH) || workArea.width,
    height: STRIP_HEIGHT,
    frame: false,
    resizable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: '#efe6d6',
    // Left on, so that the page is told when nobody can see it and stops drawing. The port keeps working (`unseen` in main.ts).
    webPreferences: { backgroundThrottling: true },
  })
  win.setAlwaysOnTop(true, 'floating')
  win.setVisibleOnAllWorkspaces(true)
  win.loadFile(path.join(__dirname, '../dist/index.html'), {
    query,
  })

  // The test switches below count their time from when the loading screen has gone.
  const loaded = new Promise((done) => win.webContents.once('did-finish-load', () => win.webContents.executeJavaScript(
    "new Promise((done) => { const look = () => (document.getElementById('load') ? setTimeout(look, 50) : done()); look() })",
  ).then(done, done)))
  const later = (run, ms) => loaded.then(() => setTimeout(run, ms))

  // Test switches: HARBOR_POINT="x,y" moves a real pointer there after 5 s, HARBOR_CLICK="x,y" then clicks.
  const spot = (value) => {
    const [x, y] = value.split(',').map(Number)
    return { x, y }
  }
  if (process.env.HARBOR_POINT) {
    later(() => win.webContents.sendInputEvent({ type: 'mouseMove', ...spot(process.env.HARBOR_POINT) }), 5000)
  }
  if (process.env.HARBOR_CLICK) {
    const at = { ...spot(process.env.HARBOR_CLICK), button: 'left', clickCount: 1 }
    later(() => {
      win.webContents.sendInputEvent({ type: 'mouseMove', ...at })
      win.webContents.sendInputEvent({ type: 'mouseDown', ...at })
      win.webContents.sendInputEvent({ type: 'mouseUp', ...at })
    }, 5300)
  }

  // HARBOR_DRAG="x1,y1,x2,y2" presses at the first point, drags to the second and lets go.
  if (process.env.HARBOR_DRAG) {
    const [x1, y1, x2, y2] = process.env.HARBOR_DRAG.split(',').map(Number)
    later(() => {
      const send = (event) => win.webContents.sendInputEvent(event)
      send({ type: 'mouseMove', x: x1, y: y1 })
      send({ type: 'mouseDown', x: x1, y: y1, button: 'left', clickCount: 1 })
      for (let i = 1; i <= 10; i++) {
        send({
          type: 'mouseMove', x: x1 + ((x2 - x1) * i) / 10, y: y1 + ((y2 - y1) * i) / 10,
          movementX: (x2 - x1) / 10, movementY: (y2 - y1) / 10, button: 'left', modifiers: ['leftButtonDown'],
        })
      }
      send({ type: 'mouseUp', x: x2, y: y2, button: 'left', clickCount: 1 })
    }, 5300)
  }

  if (shotPath) {
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.message))
    later(async () => {
      const image = await win.webContents.capturePage()
      fs.writeFileSync(shotPath, image.toPNG())
      app.quit()
    }, Number(process.env.HARBOR_SHOT_AT ?? 7000))
  }
})

app.on('window-all-closed', () => app.quit())

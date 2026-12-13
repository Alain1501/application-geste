const { app, BrowserWindow, session, systemPreferences, Menu, globalShortcut } = require('electron');
const http = require('http'), fs = require('fs'), path = require('path');

/* rendu et sons fluides : GPU activé, lecture audio sans clic préalable */
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

const ROOT = path.join(__dirname, 'app');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.data': 'application/octet-stream', '.binarypb': 'application/octet-stream', '.tflite': 'application/octet-stream', '.ico': 'image/x-icon' };

/* petit serveur local : le jeu fonctionne sans internet et la caméra est autorisée (adresse 127.0.0.1) */
function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
      const f = path.normalize(path.join(ROOT, p));
      if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      fs.readFile(f, (e, d) => {
        if (e) { res.writeHead(404); return res.end('introuvable'); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
        res.end(d);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv.address().port));
  });
}

async function createWindow() {
  if (process.platform === 'darwin' && systemPreferences.askForMediaAccess) { try { await systemPreferences.askForMediaAccess('camera'); } catch (e) {} }
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(['media', 'fullscreen', 'audioCapture', 'videoCapture'].includes(permission)));
  const port = await serve();
  const win = new BrowserWindow({
    width: 1280, height: 720, fullscreen: true, backgroundColor: '#050a1c', autoHideMenuBar: true, title: 'Jeu Vaccination',
    webPreferences: { backgroundThrottling: false, contextIsolation: true, autoplayPolicy: 'no-user-gesture-required' }
  });
  win.loadURL('http://127.0.0.1:' + port + '/index.html');
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Jeu', submenu: [
      { label: 'Plein écran', accelerator: 'F', click: () => win.setFullScreen(!win.isFullScreen()) },
      { label: 'Recharger', accelerator: 'CmdOrCtrl+R', click: () => win.reload() },
      { type: 'separator' },
      { role: 'quit', label: 'Quitter', accelerator: 'CmdOrCtrl+Q' }
    ] }
  ]));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

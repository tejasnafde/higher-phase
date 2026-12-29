// The desktop shell: one window that shows the built game from the files in the package.
import { app, BrowserWindow, dialog, ipcMain, Menu, powerMonitor, powerSaveBlocker, protocol, screen, session, shell } from 'electron';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildZip, gpuParts, stamp, stripPaths } from './report.mjs';

const started = process.getCreationTime() ?? Date.now();
const here = import.meta.dirname;
const dist = app.isPackaged ? path.join(here, 'dist') : path.join(here, '..', 'dist');
const ORIGIN = 'app://game';
const mac = process.platform === 'darwin';
// For check.mjs: a window that never takes the mouse or the keyboard from whoever is at the computer.
const checking = app.commandLine.hasSwitch('check');
if (checking && mac) app.setActivationPolicy('accessory');

// Sound must start for a player who only holds a controller.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// A laptop with two graphics cards: use the fast one.
app.commandLine.appendSwitch('force_high_performance_gpu');
// A covered window keeps its frames, or a host would stall everyone else.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-pinch');

// Makes app:// behave like a web address: modules, workers and storage need that.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } },
]);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
};

// Everything comes from the package. Sockets are open for multiplayer rooms, and
// blob: workers for the one that works out the sounds.
const POLICY = [
  "default-src 'self'",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "connect-src 'self' ws: wss:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-src 'none'",
].join('; ');

/** Answers app://game/<path> with the file dist/<path>. */
async function serve(request) {
  const url = new URL(request.url);
  try {
    const file = path.join(dist, decodeURIComponent(url.pathname));
    if (url.host !== 'game' || !file.startsWith(dist + path.sep)) throw new Error('outside');
    return new Response(await readFile(file), {
      headers: {
        'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
        // Vite puts a hash in the names under assets/, so those never change.
        'Cache-Control': url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        'Content-Security-Policy': POLICY,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    log(`missing file ${url.pathname}`);
    return new Response('Not found', { status: 404 });
  }
}

// The log: one small text file, new at each start, with the last one kept beside it.
const MAX_LOG = 1024 * 1024;
const inData = (name) => path.join(app.getPath('userData'), name);
const homes = [app.getPath('userData'), path.dirname(app.getPath('exe')), here, os.homedir()];
let logged = 0;
function log(line) {
  const text = `${new Date().toISOString()} ${stripPaths(line, homes)}\n`;
  if (logged > MAX_LOG) return;
  logged += Buffer.byteLength(text);
  try {
    appendFileSync(inData('higher-phase.log'), logged > MAX_LOG ? 'The log is full and stops here.\n' : text);
  } catch {
    logged = Infinity; // The game matters more than its log.
  }
}

function build() {
  try {
    return JSON.parse(readFileSync(path.join(here, 'build-info.json'), 'utf8')).commit;
  } catch {
    return 'unknown';
  }
}

const sinceStart = (at) => `${((at - started) / 1000).toFixed(1)} s after the start`;
const displayOf = (d) => `${d.size.width}x${d.size.height} at scale ${d.scaleFactor}, ${Math.round(d.displayFrequency) || 'unknown'} Hz`;

function openLog() {
  try {
    mkdirSync(app.getPath('userData'), { recursive: true });
    if (existsSync(inData('higher-phase.log'))) renameSync(inData('higher-phase.log'), inData('higher-phase.previous.log'));
  } catch {
    // Then this start is written below the last one.
  }
  log(`Higher Phase ${app.getVersion()}, build ${build()}, Electron ${process.versions.electron}`);
  log(`System: ${process.platform} ${process.getSystemVersion()} ${process.arch}, ${os.cpus()[0]?.model.trim()}, ${Math.round(os.totalmem() / 2 ** 30)} GB of memory`);
  log(`Shell ready ${sinceStart(Date.now())}`);
  for (const d of screen.getAllDisplays()) log(`Display${d.id === screen.getPrimaryDisplay().id ? ' (main)' : ''}: ${displayOf(d)}`);
}

let win = null;
let stopping = false;
/** What the page last said about itself, for the report. */
let page = {};

// The page tells these through preload.cjs.
const HEARD = {
  firstFrame: ({ at, gpu }) => {
    page.gpu = gpu;
    log(`Graphics card in use: ${gpu}`);
    log(`First frame ${sinceStart(at)}`);
  },
  loaded: ({ at }) => log(`Loaded ${sinceStart(at)}`),
  mapShown: ({ at, wait }) => log(`Map shown ${sinceStart(at)}; the frame that opened it took ${wait} ms`),
  frames: (f) => {
    page.frames = f;
    log(`Frames on the ${f.where}: mean ${f.mean} ms, p95 ${f.p95} ms, worst ${f.worst} ms, ${f.count} in ${f.seconds} s, picture ${f.size}`);
  },
  contextLost: () => log('The graphics card dropped the picture (WebGL context lost)'),
  contextBack: () => log('The graphics card took the picture back (WebGL context restored)'),
  broken: () => {
    if (stopping) return;
    stopping = true;
    log('The game did not start: no page was drawn');
    stop('Higher Phase could not start', 'The graphics card did not give the game a picture to draw on. Updating the graphics driver often helps.');
  },
};

/** Says in a window what went wrong, then closes the game. */
function stop(title, text) {
  if (!checking) dialog.showErrorBox(title, `${text}\n\nThe log of this run is here:\n${inData('higher-phase.log')}`);
  app.quit();
}

const within = (promise, ms) => Promise.race([promise.catch(() => null), new Promise((done) => setTimeout(done, ms, null))]);

let saving = false;
/** Puts the logs, a report and a picture of the window into one zip on the desktop. */
async function saveReport() {
  if (saving || !win) return;
  saving = true;
  try {
    const [gpu, shot] = await Promise.all([within(app.getGPUInfo('complete'), 5000), within(win.webContents.capturePage(), 5000)]);
    const report = {
      made: new Date().toISOString(),
      game: { version: app.getVersion(), build: build(), electron: process.versions.electron },
      system: { platform: process.platform, version: process.getSystemVersion(), arch: process.arch, processor: os.cpus()[0]?.model.trim(), cores: os.cpus().length, memoryGB: Math.round(os.totalmem() / 2 ** 30) },
      displays: screen.getAllDisplays().map(displayOf),
      window: { fullScreen: win.isFullScreen(), ...win.getContentBounds() },
      page,
      gpu: gpuParts(gpu),
      gpuFeatures: app.getGPUFeatureStatus(),
    };
    const files = [{ name: 'report.json', data: Buffer.from(JSON.stringify(report, null, 2)) }];
    for (const name of ['higher-phase.log', 'higher-phase.previous.log']) if (existsSync(inData(name))) files.push({ name, data: readFileSync(inData(name)) });
    if (shot && !shot.isEmpty()) files.push({ name: 'screenshot.png', data: shot.toPNG() });
    const name = `higher-phase-report-${stamp(new Date())}.zip`;
    writeFileSync(checking ? inData(name) : path.join(app.getPath('desktop'), name), buildZip(files));
    log(`Report saved: ${name}`);
    win?.webContents.send('say', `Report saved on the desktop: ${name}`);
  } catch (error) {
    log(`Report not saved: ${error}`);
    win?.webContents.send('say', 'The report could not be saved.');
  } finally {
    saving = false;
  }
}

// Full screen or a window, as it was left last time. Full screen at the first start.
function startsFull() {
  try {
    return JSON.parse(readFileSync(inData('window.json'), 'utf8')).fullScreen !== false;
  } catch {
    return true;
  }
}
let closing = false;
function remember(fullScreen) {
  // A Mac leaves full screen by itself on the way out. That is not a choice.
  if (closing) return;
  try {
    writeFileSync(inData('window.json'), JSON.stringify({ fullScreen }));
  } catch {
    // Then it opens the way it did before.
  }
}

function createWindow() {
  const area = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1600, Math.round(area.width * 0.9)),
    height: Math.min(900, Math.round(area.height * 0.9)),
    minWidth: 960,
    minHeight: 600,
    useContentSize: true,
    show: false,
    backgroundColor: '#11161c',
    title: checking ? 'Higher Phase: automatic check, closes by itself' : 'Higher Phase',
    focusable: !checking,
    webPreferences: {
      preload: path.join(here, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      spellcheck: false,
      backgroundThrottling: false,
      devTools: !app.isPackaged,
    },
  });
  const contents = win.webContents;

  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  for (const type of ['will-navigate', 'will-redirect', 'will-frame-navigate']) {
    contents.on(type, (event) => {
      if (!event.url.startsWith(`${ORIGIN}/`)) event.preventDefault();
    });
  }
  contents.on('will-attach-webview', (event) => event.preventDefault());

  if (checking) {
    win.setIgnoreMouseEvents(true);
    win.on('page-title-updated', (event) => event.preventDefault());
  }

  contents.on('before-input-event', (event, key) => {
    if (key.type !== 'keyDown') return;
    const report = key.key === 'F8';
    const full = key.key === 'F11' || (key.key === 'Enter' && key.alt);
    if (!report && !full) return;
    event.preventDefault();
    if (key.isAutoRepeat) return;
    if (report) void saveReport();
    else win.setFullScreen(!win.isFullScreen());
  });
  win.on('enter-full-screen', () => remember(true));
  win.on('leave-full-screen', () => remember(false));

  // An error in the frame loop would come back with every frame, so each one is written three times at most.
  const seen = new Map();
  contents.on('console-message', ({ level, message }) => {
    if (level !== 'warning' && level !== 'error') return;
    const times = (seen.get(message) ?? 0) + 1;
    seen.set(message, times);
    if (times <= 3) log(`Page ${level}: ${message.slice(0, 2000)}${times === 3 ? ' (not written again)' : ''}`);
  });
  contents.on('render-process-gone', (_event, { reason, exitCode }) => {
    log(`The page stopped: ${reason} (${exitCode})`);
    if (reason !== 'clean-exit') stop('Higher Phase stopped', 'The game ran into an error and has to close.');
  });
  contents.on('unresponsive', () => log('The page does not answer'));
  contents.on('responsive', () => log('The page answers again'));

  // A controller does not count as activity, so the display would go dark in the middle of a game.
  let awake = null;
  win.on('focus', () => (awake ??= powerSaveBlocker.start('prevent-display-sleep')));
  const rest = () => {
    if (awake !== null) powerSaveBlocker.stop(awake);
    awake = null;
  };
  win.on('blur', rest);
  win.on('close', () => (closing = true));
  win.on('closed', () => {
    rest();
    win = null;
  });

  win.once('ready-to-show', () => {
    if (checking) return win.showInactive();
    win.show();
    if (startsFull()) win.setFullScreen(true);
  });
  void win.loadURL(`${ORIGIN}/index.html`);
}

// Windows gets no menu: its shortcuts would hit players. A Mac needs one for
// Cmd+Q and Ctrl+Cmd+F, and for pasting a room code.
function setMenu() {
  if (!mac) return Menu.setApplicationMenu(null);
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu' },
      { role: 'editMenu' },
      { label: 'View', submenu: [{ role: 'togglefullscreen' }] },
      { label: 'Window', submenu: [{ role: 'minimize' }] },
      {
        label: 'Help',
        submenu: [
          { label: 'Save a Report (F8)', click: () => void saveReport() },
          { label: 'Show the Log', click: () => shell.showItemInFolder(inData('higher-phase.log')) },
        ],
      },
    ]),
  );
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on('before-quit', () => (closing = true));
  app.on('window-all-closed', () => app.quit());
  app.on('child-process-gone', (_event, { type, reason, exitCode }) => {
    if (reason !== 'clean-exit') log(`${type} process stopped: ${reason} (${exitCode})`);
  });
  process.on('uncaughtException', (error) => log(`Shell error: ${error.stack}`));

  void app.whenReady().then(() => {
    openLog();
    // Frame times taken across a sleep mean nothing, so the log says when there was one.
    powerMonitor.on('suspend', () => log('The computer goes to sleep'));
    powerMonitor.on('resume', () => log('The computer woke up'));
    session.defaultSession.setPermissionRequestHandler((_page, _permission, done) => done(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    protocol.handle('app', serve);
    ipcMain.on('page', (_event, kind, data) => HEARD[kind]?.(data));
    setMenu();
    createWindow();
  });
}

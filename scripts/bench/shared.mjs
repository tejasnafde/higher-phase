// Asks the Electron the game ships with whether threads may share memory under the game's own address, with and without two
// headers, and whether WebAssembly may be compiled under the game's own content policy. Run it with that Electron.
import { app, BrowserWindow, protocol } from 'electron';

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
const ISOLATED = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };
const PAGE = `
globalThis.probe = async () => {
  const out = { isolated: crossOriginIsolated, sharedArrayBuffer: typeof SharedArrayBuffer };
  // (module (func (export "add") (param i32 i32) (result i32) local.get 0 local.get 1 i32.add))
  const bytes = Uint8Array.of(0,97,115,109,1,0,0,0,1,7,1,96,2,127,127,1,127,3,2,1,0,7,7,1,3,97,100,100,0,0,10,9,1,7,0,32,0,32,1,106,11);
  try { out.wasm = (await WebAssembly.instantiate(bytes)).instance.exports.add(2, 3); } catch (e) { out.wasm = String(e).slice(0, 120); }
  try {
    const memory = new WebAssembly.Memory({ initial: 1, maximum: 4, shared: true });
    const worker = new Worker('app://game/worker.js');
    const done = new Promise((ok) => { worker.onmessage = () => ok(); setTimeout(ok, 5000); });
    worker.postMessage(memory);
    await done;
    out.workerWrote = Atomics.load(new Int32Array(memory.buffer), 0);
  } catch (e) { out.shared = String(e).slice(0, 160); }
  return out;
};`;
const WORKER = "onmessage = (e) => { Atomics.store(new Int32Array(e.data.buffer), 0, 42); postMessage('done'); };";

let headers = {};
const serve = (request) => {
  const { pathname } = new URL(request.url);
  const [type, body] = pathname === '/page.js' ? ['text/javascript', PAGE] : pathname === '/worker.js' ? ['text/javascript', WORKER] : ['text/html', '<!doctype html><title>x</title><script src="/page.js"></script>'];
  return new Response(body, { headers: { 'Content-Type': type, ...headers } });
};
// Closing one window must not end the run.
app.on('window-all-closed', () => {});
setTimeout(() => { console.log('BENCH {"part":"shared","what":"stopped"}'); app.exit(1); }, 90000);
// The app is only ready once this module has run to its end, so nothing may wait for it here.
app.whenReady().then(async () => {
for (const [name, extra] of [
  ['as the game serves today', { 'Content-Security-Policy': "default-src 'self'; worker-src 'self' blob:" }],
  ['with both headers', { ...ISOLATED, 'Content-Security-Policy': "default-src 'self'; worker-src 'self' blob:" }],
  ['with both headers and wasm-unsafe-eval', { ...ISOLATED, 'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:" }],
]) {
  headers = extra;
  const win = new BrowserWindow({ show: false, webPreferences: { partition: name.replaceAll(' ', '-') } });
  win.webContents.session.protocol.handle('app', serve);
  await win.loadURL('app://game/index.html');
  const seen = await win.webContents.executeJavaScript('probe()');
  console.log(`BENCH ${JSON.stringify({ part: 'shared', electron: process.versions.electron, chrome: process.versions.chrome, served: name, ...seen })}`);
  win.destroy();
}
app.exit(0);
});

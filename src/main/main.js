const path = require('path');
const { app, safeStorage, BrowserWindow } = require('electron');
const { Store } = require('./store');
const { PasswordVault } = require('./vault');
const { AdBlockEngine } = require('./adblock');
const { ExtensionManager } = require('./extensions');
const { TranslatorService } = require('./translator');
const { SyncEngine } = require('./sync');
const { WindowManager } = require('./window-manager');

const isE2ETest = process.argv.includes('--e2e-test');
const appRootDir = path.resolve(__dirname, '..', '..');

// Prevent GPU issues on headless/virtual displays while preserving full GPU acceleration on Windows desktops
if (process.platform === 'linux' && (isE2ETest || !process.env.GPU_ENABLED)) {
  app.commandLine.appendSwitch('disable-gpu-sandbox');
}

// Single instance lock (disabled during automated E2E test runs)
const gotLock = isE2ETest ? true : app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let windowManager = null;

app.on('second-instance', (_event, argv) => {
  if (!windowManager) return;
  const urlArg = argv.find(a => /^https?:\/\//i.test(a));
  const firstCtx = Array.from(windowManager.windows.values())[0];
  if (firstCtx && !firstCtx.win.isDestroyed()) {
    if (firstCtx.win.isMinimized()) firstCtx.win.restore();
    firstCtx.win.focus();
    if (urlArg) {
      windowManager._createTab(firstCtx, { url: urlArg, active: true });
    }
  }
});

app.whenReady().then(async () => {
  const userDataDir = isE2ETest
    ? path.join(app.getPath('temp'), `jovqo-e2e-${Date.now()}`)
    : app.getPath('userData');

  const store = new Store(userDataDir);
  const vault = new PasswordVault(store, safeStorage);
  const adblock = new AdBlockEngine(store);
  const extensions = new ExtensionManager(store, appRootDir);
  const translator = new TranslatorService(store);
  const syncEngine = new SyncEngine(store, vault);

  windowManager = new WindowManager({
    store,
    vault,
    adblock,
    extensions,
    translator,
    syncEngine,
    appRootDir
  });

  const initialUrl = process.argv.find(a => /^https?:\/\//i.test(a)) || null;
  const mainCtx = await windowManager.createBrowserWindow({
    profileId: store.getActiveProfileId(),
    isIncognito: false,
    initialUrl
  });

  // Expose internal handles if running integrated E2E verifier
  if (isE2ETest) {
    global.__JOVQO_TEST__ = {
      app,
      store,
      vault,
      adblock,
      extensions,
      translator,
      syncEngine,
      windowManager,
      mainCtx
    };
    const { runE2E } = require(path.join(appRootDir, 'test', 'e2e-verify.js'));
    try {
      await runE2E(global.__JOVQO_TEST__);
      process.exit(0);
    } catch (err) {
      console.error('[E2E FAILED]', err);
      process.exit(1);
    }
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0 && windowManager) {
    windowManager.createBrowserWindow();
  }
});

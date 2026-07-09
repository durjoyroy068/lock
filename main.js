const {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  dialog
} = require('electron');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

const WIN_SYSTEM_POLICIES =
  'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System';
const WIN_EXPLORER_POLICIES =
  'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer';

let windowsLockdownActive = false;

let mainWindow = null;
let sessionComplete = false;
let shortcutsRegistered = false;
let isSessionLocked = false;

const DEFAULT_SESSION = {
  sessionActive: false,
  sessionStartTime: null,
  sessionDuration: 0,
  taskName: '',
  todayStreak: 0,
  lastSessionDate: '',
  totalSessionsCompleted: 0
};

function getSessionPath() {
  return path.join(app.getPath('userData'), 'session.json');
}

function readSession() {
  const sessionPath = getSessionPath();
  try {
    if (fs.existsSync(sessionPath)) {
      const data = JSON.parse(fs.readFileSync(sessionPath, 'utf8'));
      return { ...DEFAULT_SESSION, ...data };
    }
  } catch (err) {
    console.error('Failed to read session:', err);
  }
  return { ...DEFAULT_SESSION };
}

function writeSession(data) {
  const sessionPath = getSessionPath();
  fs.writeFileSync(sessionPath, JSON.stringify(data, null, 2), 'utf8');
}

function getTodayDate() {
  return new Date().toISOString().split('T')[0];
}

function createWindow(htmlFile = 'setup.html') {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadFile(path.join(__dirname, 'renderer', htmlFile));
    return mainWindow;
  }

  mainWindow = new BrowserWindow({
    fullscreen: true,
    alwaysOnTop: true,
    kiosk: true,
    frame: false,
    closable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    resizable: false,
    focusable: true,
    movable: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
      devTools: false
    }
  });

  mainWindow.setMenu(null);
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setFullScreen(true);
  mainWindow.setKiosk(true);
  mainWindow.setVisibleOnAllWorkspaces(true);
  mainWindow.setContentProtection(true);
  mainWindow.loadFile(path.join(__dirname, 'renderer', htmlFile));

  mainWindow.on('close', (event) => {
    if (!sessionComplete) {
      event.preventDefault();
    }
  });

  mainWindow.on('blur', () => {
    if (!isSessionLocked) return;
    if (mainWindow && !mainWindow.isDestroyed()) {
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.focus();
          mainWindow.setAlwaysOnTop(true, 'screen-saver');
          mainWindow.setKiosk(true);
          mainWindow.webContents.send('show-blur-warning');
        }
      }, 100);
    }
  });

  mainWindow.on('minimize', (event) => {
    event.preventDefault();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.restore();
      mainWindow.focus();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

function registerGlobalShortcuts() {
  if (shortcutsRegistered) return;

  const W = process.platform === 'darwin' ? 'Super' : 'Meta';

  const shortcuts = [
    'Alt+F4',
    'Alt+Tab',
    'Alt+Space',
    'Alt+Escape',
    W,
    `${W}+D`,
    `${W}+E`,
    `${W}+R`,
    `${W}+L`,
    `${W}+Tab`,
    `${W}+M`,
    `${W}+P`,
    `${W}+I`,
    `${W}+A`,
    `${W}+S`,
    `${W}+X`,
    `${W}+Up`,
    `${W}+Down`,
    `${W}+Left`,
    `${W}+Right`,
    `${W}+Home`,
    `${W}+Shift+S`,
    'Ctrl+W',
    'Ctrl+R',
    'Ctrl+F4',
    'Ctrl+Shift+W',
    'Ctrl+Shift+T',
    'Ctrl+Shift+N',
    'Ctrl+Shift+Escape',
    'Ctrl+Alt+Delete',
    'Ctrl+Escape',
    'F1', 'F2', 'F3', 'F4',
    'F5', 'F6', 'F7', 'F8',
    'F9', 'F10', 'F11', 'F12',
    'Escape',
    'Tab',
    'PrintScreen',
    'Alt+PrintScreen',
    `${W}+PrintScreen`
  ];

  shortcuts.forEach((accelerator) => {
    try {
      globalShortcut.register(accelerator, () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.focus();
          mainWindow.webContents.send('show-blur-warning');
        }
        return false;
      });
    } catch (err) {
      console.warn(`Could not register: ${accelerator}`, err.message);
    }
  });

  shortcutsRegistered = true;
}

function unregisterGlobalShortcuts() {
  if (shortcutsRegistered) {
    globalShortcut.unregisterAll();
    shortcutsRegistered = false;
  }
}

function runRegCommand(args) {
  try {
    execSync(`reg ${args}`, { stdio: 'ignore', windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

function setRegDword(keyPath, name, value) {
  return runRegCommand(`add "${keyPath}" /v ${name} /t REG_DWORD /d ${value} /f`);
}

function clearRegDword(keyPath, name) {
  return runRegCommand(`delete "${keyPath}" /v ${name} /f`);
}

function enableWindowsLockdown() {
  if (process.platform !== 'win32' || windowsLockdownActive) return;

  setRegDword(WIN_SYSTEM_POLICIES, 'DisableTaskMgr', 1);
  setRegDword(WIN_SYSTEM_POLICIES, 'DisableLockWorkstation', 1);
  setRegDword(WIN_SYSTEM_POLICIES, 'DisableChangePassword', 1);
  setRegDword(WIN_EXPLORER_POLICIES, 'NoLogoff', 1);

  windowsLockdownActive = true;
}

function disableWindowsLockdown() {
  if (process.platform !== 'win32' || !windowsLockdownActive) return;

  clearRegDword(WIN_SYSTEM_POLICIES, 'DisableTaskMgr');
  clearRegDword(WIN_SYSTEM_POLICIES, 'DisableLockWorkstation');
  clearRegDword(WIN_SYSTEM_POLICIES, 'DisableChangePassword');
  clearRegDword(WIN_EXPLORER_POLICIES, 'NoLogoff');

  windowsLockdownActive = false;
}

function quitApp() {
  sessionComplete = true;
  isSessionLocked = false;
  disableWindowsLockdown();
  unregisterGlobalShortcuts();

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.removeAllListeners('close');
    mainWindow.setKiosk(false);
    mainWindow.setFullScreen(false);
    mainWindow.setAlwaysOnTop(false);
    mainWindow.setVisibleOnAllWorkspaces(false);
    mainWindow.closable = true;
    mainWindow.destroy();
    mainWindow = null;
  }

  app.exit(0);
}

function reloadWindow() {
  const session = readSession();
  if (session.sessionActive && session.sessionStartTime) {
    isSessionLocked = true;
    sessionComplete = false;
    createWindow('lock.html');
    registerGlobalShortcuts();
    enableWindowsLockdown();
  } else {
    isSessionLocked = false;
    disableWindowsLockdown();
    unregisterGlobalShortcuts();
    createWindow('setup.html');
  }
}

function registerIpcHandlers() {
  ipcMain.handle('start-focus', (_event, minutes, taskName) => {
    const parsedMinutes = parseInt(minutes, 10);
    if (isNaN(parsedMinutes) || parsedMinutes <= 0 || parsedMinutes > 480) {
      return { error: 'Invalid duration' };
    }

    const sessionData = readSession();
    sessionData.sessionActive = true;
    sessionData.sessionStartTime = Date.now();
    sessionData.sessionDuration = parsedMinutes;
    sessionData.taskName = taskName || '';
    writeSession(sessionData);

    sessionComplete = false;
    isSessionLocked = true;
    registerGlobalShortcuts();
    enableWindowsLockdown();

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadFile(path.join(__dirname, 'renderer', 'lock.html'));
    }
    return sessionData;
  });

  ipcMain.handle('focus-complete', () => {
    const sessionData = readSession();
    const today = getTodayDate();

    sessionData.sessionActive = false;
    sessionData.sessionStartTime = null;

    if (sessionData.lastSessionDate === today) {
      sessionData.todayStreak += 1;
    } else {
      sessionData.todayStreak = 1;
    }
    sessionData.lastSessionDate = today;
    sessionData.totalSessionsCompleted += 1;

    writeSession(sessionData);

    sessionComplete = true;
    isSessionLocked = false;
    disableWindowsLockdown();
    unregisterGlobalShortcuts();

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadFile(path.join(__dirname, 'renderer', 'done.html'));
    }
    return sessionData;
  });

  ipcMain.handle('get-session-data', () => {
    return readSession();
  });

  ipcMain.handle('reset-session', () => {
    sessionComplete = true;
    isSessionLocked = false;
    disableWindowsLockdown();
    unregisterGlobalShortcuts();

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadFile(path.join(__dirname, 'renderer', 'setup.html'));
    }
    sessionComplete = false;
    return readSession();
  });

  ipcMain.handle('clear-broken-session', () => {
    const sessionData = readSession();
    sessionData.sessionActive = false;
    sessionData.sessionStartTime = null;
    writeSession(sessionData);
    isSessionLocked = false;
    disableWindowsLockdown();
    unregisterGlobalShortcuts();
    return sessionData;
  });

  ipcMain.handle('close-app', () => {
    const session = readSession();
    if (!session.sessionActive) {
      quitApp();
    }
  });

}

app.whenReady().then(() => {
  const session = readSession();
  if (session.sessionActive) {
    session.sessionActive = false;
    session.sessionStartTime = null;
    writeSession(session);
    unregisterGlobalShortcuts();
  }

  isSessionLocked = false;
  disableWindowsLockdown();
  registerIpcHandlers();
  createWindow('setup.html');

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      reloadWindow();
    }
  });
});

app.on('before-quit', (event) => {
  const session = readSession();
  if (session.sessionActive && !sessionComplete) {
    event.preventDefault();
    dialog.showMessageBox({
      type: 'warning',
      title: 'FocusLock',
      message: 'সেশন চলছে!',
      detail: 'ফোকাস সেশন শেষ না হওয়া পর্যন্ত বের হওয়া যাবে না। কম্পিউটার রিস্টার্ট করতে হবে।',
      buttons: ['ঠিক আছে']
    });
  }
});

app.on('window-all-closed', (event) => {
  const session = readSession();
  if (session.sessionActive && !sessionComplete) {
    event.preventDefault();
    reloadWindow();
  }
});

app.on('render-process-gone', (_event, _webContents, details) => {
  console.error('Render process gone:', details.reason);
  reloadWindow();
});

app.on('child-process-gone', (_event, details) => {
  console.error('Child process gone:', details.type, details.reason);
  reloadWindow();
});

app.on('will-quit', () => {
  disableWindowsLockdown();
  unregisterGlobalShortcuts();
});

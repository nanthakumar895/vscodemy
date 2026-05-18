const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const chokidar = require('chokidar');

let mainWindow;
let recentFolders = [];
let currentWatcher = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    title: 'VSCodemy',
    icon: path.join(__dirname, '../../build/icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#1e1e1e',
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (currentWatcher) {
      currentWatcher.close();
      currentWatcher = null;
    }
  });

  mainWindow.on('maximize', () => {
    mainWindow.webContents.send('window-state-changed', { maximized: true });
  });

  mainWindow.on('unmaximize', () => {
    mainWindow.webContents.send('window-state-changed', { maximized: false });
  });
}

function buildMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New File',
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow.webContents.send('menu-new-file'),
        },
        {
          label: 'Open File...',
          accelerator: 'CmdOrCtrl+O',
          click: () => handleOpenFile(),
        },
        {
          label: 'Open Folder...',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: () => handleOpenFolder(),
        },
        { type: 'separator' },
        {
          label: 'Save',
          accelerator: 'CmdOrCtrl+S',
          click: () => mainWindow.webContents.send('menu-save'),
        },
        {
          label: 'Save As...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => mainWindow.webContents.send('menu-save-as'),
        },
        {
          label: 'Save All',
          accelerator: 'CmdOrCtrl+Alt+S',
          click: () => mainWindow.webContents.send('menu-save-all'),
        },
        { type: 'separator' },
        {
          label: 'Auto Save',
          type: 'checkbox',
          checked: false,
          click: (menuItem) => mainWindow.webContents.send('menu-toggle-autosave', menuItem.checked),
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { label: 'Undo', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
        { label: 'Redo', accelerator: 'CmdOrCtrl+Shift+Z', role: 'redo' },
        { type: 'separator' },
        { label: 'Cut', accelerator: 'CmdOrCtrl+X', role: 'cut' },
        { label: 'Copy', accelerator: 'CmdOrCtrl+C', role: 'copy' },
        { label: 'Paste', accelerator: 'CmdOrCtrl+V', role: 'paste' },
        { label: 'Select All', accelerator: 'CmdOrCtrl+A', role: 'selectAll' },
        { type: 'separator' },
        {
          label: 'Find',
          accelerator: 'CmdOrCtrl+F',
          click: () => mainWindow.webContents.send('menu-find'),
        },
        {
          label: 'Replace',
          accelerator: 'CmdOrCtrl+H',
          click: () => mainWindow.webContents.send('menu-replace'),
        },
        {
          label: 'Find in Files',
          accelerator: 'CmdOrCtrl+Shift+F',
          click: () => mainWindow.webContents.send('menu-find-in-files'),
        },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Command Palette...',
          accelerator: 'CmdOrCtrl+Shift+P',
          click: () => mainWindow.webContents.send('menu-command-palette'),
        },
        { type: 'separator' },
        {
          label: 'Explorer',
          accelerator: 'CmdOrCtrl+Shift+E',
          click: () => mainWindow.webContents.send('menu-toggle-sidebar', 'explorer'),
        },
        {
          label: 'Search',
          accelerator: 'CmdOrCtrl+Shift+F',
          click: () => mainWindow.webContents.send('menu-toggle-sidebar', 'search'),
        },
        {
          label: 'Source Control',
          accelerator: 'CmdOrCtrl+Shift+G',
          click: () => mainWindow.webContents.send('menu-toggle-sidebar', 'git'),
        },
        {
          label: 'Extensions',
          accelerator: 'CmdOrCtrl+Shift+X',
          click: () => mainWindow.webContents.send('menu-toggle-sidebar', 'extensions'),
        },
        { type: 'separator' },
        {
          label: 'Terminal',
          accelerator: 'CmdOrCtrl+`',
          click: () => mainWindow.webContents.send('menu-toggle-terminal'),
        },
        {
          label: 'Output',
          click: () => mainWindow.webContents.send('menu-toggle-output'),
        },
        { type: 'separator' },
        {
          label: 'Toggle Sidebar',
          accelerator: 'CmdOrCtrl+B',
          click: () => mainWindow.webContents.send('menu-toggle-sidebar-visibility'),
        },
        { type: 'separator' },
        {
          label: 'Zoom In',
          accelerator: 'CmdOrCtrl+=',
          click: () => mainWindow.webContents.send('menu-zoom-in'),
        },
        {
          label: 'Zoom Out',
          accelerator: 'CmdOrCtrl+-',
          click: () => mainWindow.webContents.send('menu-zoom-out'),
        },
        {
          label: 'Reset Zoom',
          accelerator: 'CmdOrCtrl+0',
          click: () => mainWindow.webContents.send('menu-zoom-reset'),
        },
        { type: 'separator' },
        {
          label: 'Toggle Full Screen',
          accelerator: 'F11',
          click: () => {
            mainWindow.setFullScreen(!mainWindow.isFullScreen());
          },
        },
        {
          label: 'Toggle Developer Tools',
          accelerator: 'CmdOrCtrl+Shift+I',
          click: () => mainWindow.webContents.toggleDevTools(),
        },
      ],
    },
    {
      label: 'Terminal',
      submenu: [
        {
          label: 'New Terminal',
          accelerator: 'CmdOrCtrl+Shift+`',
          click: () => mainWindow.webContents.send('menu-new-terminal'),
        },
        {
          label: 'Split Terminal',
          click: () => mainWindow.webContents.send('menu-split-terminal'),
        },
        { type: 'separator' },
        {
          label: 'Clear Terminal',
          click: () => mainWindow.webContents.send('menu-clear-terminal'),
        },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About VSCodemy',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About VSCodemy',
              message: 'VSCodemy v1.0.0',
              detail: 'A full-featured code editor built with Electron and Monaco Editor.\n\nPowered by Monaco Editor, xterm.js, and Electron.',
            });
          },
        },
        { type: 'separator' },
        {
          label: 'Documentation',
          click: () => shell.openExternal('https://github.com/nanthakumar895/vscodemy'),
        },
        {
          label: 'Report Issue',
          click: () => shell.openExternal('https://github.com/nanthakumar895/vscodemy/issues'),
        },
        { type: 'separator' },
        {
          label: 'Toggle Developer Tools',
          accelerator: 'F12',
          click: () => mainWindow.webContents.toggleDevTools(),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

async function handleOpenFile() {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'All Files', extensions: ['*'] },
      { name: 'JavaScript', extensions: ['js', 'jsx', 'mjs', 'cjs'] },
      { name: 'TypeScript', extensions: ['ts', 'tsx'] },
      { name: 'Python', extensions: ['py'] },
      { name: 'HTML', extensions: ['html', 'htm'] },
      { name: 'CSS', extensions: ['css', 'scss', 'less'] },
      { name: 'JSON', extensions: ['json'] },
      { name: 'Markdown', extensions: ['md', 'markdown'] },
    ],
  });

  if (!result.canceled && result.filePaths.length > 0) {
    for (const filePath of result.filePaths) {
      const content = fs.readFileSync(filePath, 'utf-8');
      mainWindow.webContents.send('file-opened', { filePath, content });
    }
  }
}

async function handleOpenFolder() {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const folderPath = result.filePaths[0];
    openFolder(folderPath);
  }
}

function openFolder(folderPath) {
  if (!recentFolders.includes(folderPath)) {
    recentFolders.unshift(folderPath);
    if (recentFolders.length > 10) recentFolders.pop();
  }

  const tree = buildFileTree(folderPath);
  mainWindow.webContents.send('folder-opened', { folderPath, tree });

  if (currentWatcher) {
    currentWatcher.close();
  }

  currentWatcher = chokidar.watch(folderPath, {
    ignored: /(^|[/\\])\.|node_modules|\.git|dist|build/,
    persistent: true,
    ignoreInitial: true,
    depth: 10,
  });

  currentWatcher.on('all', (event, filePath) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      const tree = buildFileTree(folderPath);
      mainWindow.webContents.send('folder-updated', { folderPath, tree, event, changedPath: filePath });
    }
  });
}

function buildFileTree(dirPath, depth = 0) {
  if (depth > 8) return [];

  const items = [];
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    const sorted = entries
      .filter((e) => !e.name.startsWith('.') && e.name !== 'node_modules' && e.name !== '.git')
      .sort((a, b) => {
        if (a.isDirectory() && !b.isDirectory()) return -1;
        if (!a.isDirectory() && b.isDirectory()) return 1;
        return a.name.localeCompare(b.name);
      });

    for (const entry of sorted) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        items.push({
          name: entry.name,
          path: fullPath,
          type: 'directory',
          children: buildFileTree(fullPath, depth + 1),
        });
      } else {
        const stat = fs.statSync(fullPath);
        items.push({
          name: entry.name,
          path: fullPath,
          type: 'file',
          size: stat.size,
          modified: stat.mtime.toISOString(),
        });
      }
    }
  } catch (_err) {
    // Permission denied or other errors
  }

  return items;
}

// IPC Handlers
ipcMain.handle('read-file', async (_event, filePath) => {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const stat = fs.statSync(filePath);
    return { content, size: stat.size, modified: stat.mtime.toISOString() };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('write-file', async (_event, filePath, content) => {
  try {
    fs.writeFileSync(filePath, content, 'utf-8');
    return { success: true };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('save-file-dialog', async (_event, defaultPath) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath,
    filters: [
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  return result.canceled ? null : result.filePath;
});

ipcMain.handle('open-file-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
  });
  return result.canceled ? [] : result.filePaths;
});

ipcMain.handle('open-folder-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
  });
  if (!result.canceled && result.filePaths.length > 0) {
    openFolder(result.filePaths[0]);
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle('get-file-tree', async (_event, dirPath) => {
  return buildFileTree(dirPath);
});

ipcMain.handle('create-file', async (_event, filePath) => {
  try {
    fs.writeFileSync(filePath, '', 'utf-8');
    return { success: true };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('create-directory', async (_event, dirPath) => {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    return { success: true };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('delete-file', async (_event, filePath) => {
  try {
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      fs.rmSync(filePath, { recursive: true, force: true });
    } else {
      fs.unlinkSync(filePath);
    }
    return { success: true };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('rename-file', async (_event, oldPath, newPath) => {
  try {
    fs.renameSync(oldPath, newPath);
    return { success: true };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('file-exists', async (_event, filePath) => {
  return fs.existsSync(filePath);
});

ipcMain.handle('get-path-separator', async () => {
  return path.sep;
});

ipcMain.handle('join-path', async (_event, ...parts) => {
  return path.join(...parts);
});

ipcMain.handle('dirname', async (_event, filePath) => {
  return path.dirname(filePath);
});

ipcMain.handle('basename', async (_event, filePath) => {
  return path.basename(filePath);
});

ipcMain.handle('show-message', async (_event, options) => {
  return dialog.showMessageBox(mainWindow, options);
});

ipcMain.handle('get-app-path', async () => {
  return app.getAppPath();
});

// Window controls
ipcMain.on('window-minimize', () => {
  mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});

ipcMain.on('window-close', () => {
  mainWindow.close();
});

ipcMain.handle('is-maximized', () => {
  return mainWindow.isMaximized();
});

// Terminal IPC
let ptyProcesses = {};
let ptyIdCounter = 0;

function getAvailableShells() {
  const shells = [];
  if (process.platform === 'win32') {
    shells.push({ name: 'PowerShell', path: 'powershell.exe', args: [] });
    const pwshPath = 'C:\\Program Files\\PowerShell\\7\\pwsh.exe';
    if (fs.existsSync(pwshPath)) {
      shells.push({ name: 'PowerShell 7', path: pwshPath, args: [] });
    }
    shells.push({ name: 'Command Prompt', path: 'cmd.exe', args: [] });
    const gitBash = 'C:\\Program Files\\Git\\bin\\bash.exe';
    if (fs.existsSync(gitBash)) {
      shells.push({ name: 'Git Bash', path: gitBash, args: ['--login'] });
    }
    const wslPath = 'C:\\Windows\\System32\\wsl.exe';
    if (fs.existsSync(wslPath)) {
      shells.push({ name: 'WSL', path: wslPath, args: [] });
    }
  } else {
    const defaultShell = process.env.SHELL || '/bin/bash';
    const defaultName = path.basename(defaultShell);
    shells.push({ name: defaultName, path: defaultShell, args: ['--login'], isDefault: true });

    const unixShells = [
      { name: 'bash', path: '/bin/bash' },
      { name: 'zsh', path: '/bin/zsh' },
      { name: 'fish', path: '/usr/bin/fish' },
      { name: 'sh', path: '/bin/sh' },
    ];
    for (const s of unixShells) {
      if (s.path !== defaultShell && fs.existsSync(s.path)) {
        shells.push({ name: s.name, path: s.path, args: ['--login'] });
      }
    }
  }
  return shells;
}

function getDefaultShell() {
  if (process.platform === 'win32') {
    return { name: 'PowerShell', path: 'powershell.exe', args: [] };
  }
  const shellPath = process.env.SHELL || '/bin/bash';
  return { name: path.basename(shellPath), path: shellPath, args: ['--login'] };
}

ipcMain.handle('terminal-get-shells', async () => {
  return getAvailableShells();
});

ipcMain.handle('terminal-get-default-shell', async () => {
  return getDefaultShell();
});

ipcMain.handle('terminal-create', async (_event, options = {}) => {
  try {
    const nodePty = require('node-pty');
    const id = ++ptyIdCounter;

    let shellPath, shellArgs, shellName;
    if (options.shellPath) {
      shellPath = options.shellPath;
      shellArgs = options.shellArgs || [];
      shellName = options.shellName || path.basename(shellPath);
    } else {
      const defaultShell = getDefaultShell();
      shellPath = defaultShell.path;
      shellArgs = defaultShell.args;
      shellName = defaultShell.name;
    }

    const cwd = options.cwd || process.env.HOME || os.homedir() || '/';

    const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' };
    if (process.platform !== 'win32') {
      env.LANG = env.LANG || 'en_US.UTF-8';
    }

    const ptyProcess = nodePty.spawn(shellPath, shellArgs, {
      name: 'xterm-256color',
      cols: options.cols || 80,
      rows: options.rows || 24,
      cwd: cwd,
      env: env,
    });

    ptyProcesses[id] = ptyProcess;

    ptyProcess.onData((data) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('terminal-data', { id, data });
      }
    });

    ptyProcess.onExit(({ exitCode }) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('terminal-exit', { id, exitCode });
      }
      delete ptyProcesses[id];
    });

    return { id, pid: ptyProcess.pid, shellName };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.on('terminal-input', (_event, { id, data }) => {
  if (ptyProcesses[id]) {
    ptyProcesses[id].write(data);
  }
});

ipcMain.on('terminal-resize', (_event, { id, cols, rows }) => {
  if (ptyProcesses[id]) {
    try {
      ptyProcesses[id].resize(cols, rows);
    } catch (_err) {
      // Ignore resize errors
    }
  }
});

ipcMain.on('terminal-kill', (_event, { id }) => {
  if (ptyProcesses[id]) {
    ptyProcesses[id].kill();
    delete ptyProcesses[id];
  }
});

ipcMain.handle('terminal-get-cwd', async (_event, { id }) => {
  if (ptyProcesses[id]) {
    try {
      return ptyProcesses[id].process || null;
    } catch (_err) {
      return null;
    }
  }
  return null;
});

ipcMain.handle('get-home-dir', async () => {
  return os.homedir();
});

ipcMain.handle('get-platform', async () => {
  return process.platform;
});

// Search in files
ipcMain.handle('search-in-files', async (_event, { rootPath, query, options = {} }) => {
  const results = [];
  const maxResults = options.maxResults || 500;
  const caseSensitive = options.caseSensitive || false;
  const wholeWord = options.wholeWord || false;
  const useRegex = options.useRegex || false;

  let pattern;
  try {
    if (useRegex) {
      pattern = new RegExp(query, caseSensitive ? 'g' : 'gi');
    } else {
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wordBoundary = wholeWord ? '\\b' : '';
      pattern = new RegExp(`${wordBoundary}${escaped}${wordBoundary}`, caseSensitive ? 'g' : 'gi');
    }
  } catch (_err) {
    return { error: 'Invalid regex pattern' };
  }

  function searchDir(dirPath) {
    if (results.length >= maxResults) return;
    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        if (results.length >= maxResults) return;
        if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === '.git') continue;

        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          searchDir(fullPath);
        } else if (entry.isFile()) {
          try {
            const stat = fs.statSync(fullPath);
            if (stat.size > 1024 * 1024) continue; // Skip files > 1MB
            const content = fs.readFileSync(fullPath, 'utf-8');
            const lines = content.split('\n');
            for (let i = 0; i < lines.length; i++) {
              if (results.length >= maxResults) return;
              const line = lines[i];
              pattern.lastIndex = 0;
              if (pattern.test(line)) {
                results.push({
                  filePath: fullPath,
                  relativePath: path.relative(rootPath, fullPath),
                  line: i + 1,
                  column: line.search(pattern) + 1,
                  text: line.trim(),
                  preview: line,
                });
              }
            }
          } catch (_err) {
            // Skip unreadable files
          }
        }
      }
    } catch (_err) {
      // Skip unreadable directories
    }
  }

  searchDir(rootPath);
  return { results, totalCount: results.length, truncated: results.length >= maxResults };
});

app.whenReady().then(() => {
  createWindow();
  buildMenu();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  Object.values(ptyProcesses).forEach((p) => {
    try { p.kill(); } catch (_e) { /* ignore */ }
  });
  ptyProcesses = {};

  if (process.platform !== 'darwin') {
    app.quit();
  }
});

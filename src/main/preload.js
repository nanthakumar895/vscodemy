const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // File operations
  readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
  writeFile: (filePath, content) => ipcRenderer.invoke('write-file', filePath, content),
  saveFileDialog: (defaultPath) => ipcRenderer.invoke('save-file-dialog', defaultPath),
  openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
  openFolderDialog: () => ipcRenderer.invoke('open-folder-dialog'),
  getFileTree: (dirPath) => ipcRenderer.invoke('get-file-tree', dirPath),
  createFile: (filePath) => ipcRenderer.invoke('create-file', filePath),
  createDirectory: (dirPath) => ipcRenderer.invoke('create-directory', dirPath),
  deleteFile: (filePath) => ipcRenderer.invoke('delete-file', filePath),
  renameFile: (oldPath, newPath) => ipcRenderer.invoke('rename-file', oldPath, newPath),
  fileExists: (filePath) => ipcRenderer.invoke('file-exists', filePath),

  // Path utilities
  getPathSeparator: () => ipcRenderer.invoke('get-path-separator'),
  joinPath: (...parts) => ipcRenderer.invoke('join-path', ...parts),
  dirname: (filePath) => ipcRenderer.invoke('dirname', filePath),
  basename: (filePath) => ipcRenderer.invoke('basename', filePath),

  // Dialog
  showMessage: (options) => ipcRenderer.invoke('show-message', options),

  // App
  getAppPath: () => ipcRenderer.invoke('get-app-path'),

  // Window controls
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close'),
  isMaximized: () => ipcRenderer.invoke('is-maximized'),

  // Terminal
  createTerminal: (options) => ipcRenderer.invoke('terminal-create', options),
  sendTerminalInput: (id, data) => ipcRenderer.send('terminal-input', { id, data }),
  resizeTerminal: (id, cols, rows) => ipcRenderer.send('terminal-resize', { id, cols, rows }),
  killTerminal: (id) => ipcRenderer.send('terminal-kill', { id }),
  getAvailableShells: () => ipcRenderer.invoke('terminal-get-shells'),
  getDefaultShell: () => ipcRenderer.invoke('terminal-get-default-shell'),
  getTerminalCwd: (id) => ipcRenderer.invoke('terminal-get-cwd', { id }),
  getHomeDir: () => ipcRenderer.invoke('get-home-dir'),
  getPlatform: () => ipcRenderer.invoke('get-platform'),

  // Search
  searchInFiles: (params) => ipcRenderer.invoke('search-in-files', params),

  // Event listeners
  onFileOpened: (callback) => ipcRenderer.on('file-opened', (_event, data) => callback(data)),
  onFolderOpened: (callback) => ipcRenderer.on('folder-opened', (_event, data) => callback(data)),
  onFolderUpdated: (callback) => ipcRenderer.on('folder-updated', (_event, data) => callback(data)),
  onTerminalData: (callback) => ipcRenderer.on('terminal-data', (_event, data) => callback(data)),
  onTerminalExit: (callback) => ipcRenderer.on('terminal-exit', (_event, data) => callback(data)),
  onWindowStateChanged: (callback) => ipcRenderer.on('window-state-changed', (_event, data) => callback(data)),

  // Menu events
  onMenuNewFile: (callback) => ipcRenderer.on('menu-new-file', () => callback()),
  onMenuSave: (callback) => ipcRenderer.on('menu-save', () => callback()),
  onMenuSaveAs: (callback) => ipcRenderer.on('menu-save-as', () => callback()),
  onMenuSaveAll: (callback) => ipcRenderer.on('menu-save-all', () => callback()),
  onMenuToggleAutosave: (callback) => ipcRenderer.on('menu-toggle-autosave', (_event, checked) => callback(checked)),
  onMenuFind: (callback) => ipcRenderer.on('menu-find', () => callback()),
  onMenuReplace: (callback) => ipcRenderer.on('menu-replace', () => callback()),
  onMenuFindInFiles: (callback) => ipcRenderer.on('menu-find-in-files', () => callback()),
  onMenuCommandPalette: (callback) => ipcRenderer.on('menu-command-palette', () => callback()),
  onMenuToggleSidebar: (callback) => ipcRenderer.on('menu-toggle-sidebar', (_event, panel) => callback(panel)),
  onMenuToggleSidebarVisibility: (callback) => ipcRenderer.on('menu-toggle-sidebar-visibility', () => callback()),
  onMenuToggleTerminal: (callback) => ipcRenderer.on('menu-toggle-terminal', () => callback()),
  onMenuToggleOutput: (callback) => ipcRenderer.on('menu-toggle-output', () => callback()),
  onMenuNewTerminal: (callback) => ipcRenderer.on('menu-new-terminal', () => callback()),
  onMenuSplitTerminal: (callback) => ipcRenderer.on('menu-split-terminal', () => callback()),
  onMenuClearTerminal: (callback) => ipcRenderer.on('menu-clear-terminal', () => callback()),
  onMenuZoomIn: (callback) => ipcRenderer.on('menu-zoom-in', () => callback()),
  onMenuZoomOut: (callback) => ipcRenderer.on('menu-zoom-out', () => callback()),
  onMenuZoomReset: (callback) => ipcRenderer.on('menu-zoom-reset', () => callback()),
});

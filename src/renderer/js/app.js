/* global electronAPI */

// ============================================================
// VSCodemy - Main Application
// ============================================================

(function () {
  'use strict';

  // ---- State ----
  const state = {
    tabs: [],
    activeTabId: null,
    currentFolder: null,
    sidebarVisible: true,
    activePanel: 'explorer',
    terminals: [],
    activeTerminalId: null,
    bottomPanelVisible: false,
    bottomPanelTab: 'terminal',
    editors: {},
    monacoReady: false,
    settings: {
      theme: 'dark',
      fontSize: 14,
      fontFamily: '\'Cascadia Code\', \'Fira Code\', Consolas, \'Courier New\', monospace',
      tabSize: 4,
      wordWrap: true,
      minimap: false,
      lineNumbers: true,
      autoSave: false,
    },
    searchOptions: {
      caseSensitive: false,
      wholeWord: false,
      useRegex: false,
    },
    contextMenuTarget: null,
    tabIdCounter: 0,
    zoom: 0,
  };

  // ---- File Type Helpers ----
  const FILE_ICONS = {
    js: '{ }', jsx: '< >', mjs: '{ }', cjs: '{ }',
    ts: 'TS', tsx: 'TX',
    py: 'Py', rb: 'Rb', java: 'J', go: 'Go', rs: 'Rs',
    c: 'C', cpp: 'C+', h: 'H', cs: 'C#',
    html: '<>', htm: '<>',
    css: '#', scss: '#', less: '#',
    json: '{ }', xml: '<>', yaml: 'Y', yml: 'Y', toml: 'T',
    md: 'M', txt: 'T',
    sh: '$', bash: '$', zsh: '$', ps1: '>',
    sql: 'SQ', php: 'P',
    vue: 'V', svelte: 'S', swift: 'Sw', kt: 'Kt', dart: 'D',
    svg: 'SV', png: 'IM', jpg: 'IM', gif: 'IM', ico: 'IC',
    lock: 'LK', env: 'EN',
    dockerfile: 'D', gitignore: 'GI',
  };

  const LANGUAGE_MAP = {
    js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
    ts: 'typescript', tsx: 'typescript',
    py: 'python', rb: 'ruby', java: 'java', go: 'go', rs: 'rust',
    c: 'c', cpp: 'cpp', h: 'c', cs: 'csharp',
    html: 'html', htm: 'html',
    css: 'css', scss: 'scss', less: 'less',
    json: 'json', xml: 'xml', yaml: 'yaml', yml: 'yaml', toml: 'ini',
    md: 'markdown', txt: 'plaintext',
    sh: 'shell', bash: 'shell', zsh: 'shell', ps1: 'powershell',
    sql: 'sql', php: 'php',
    vue: 'html', svelte: 'html', swift: 'swift', kt: 'kotlin', dart: 'dart',
    svg: 'xml', dockerfile: 'dockerfile',
  };

  function getFileExtension(filename) {
    const name = filename.toLowerCase();
    if (name === 'dockerfile') return 'dockerfile';
    if (name === '.gitignore') return 'gitignore';
    if (name === '.env' || name.startsWith('.env.')) return 'env';
    const parts = name.split('.');
    return parts.length > 1 ? parts.pop() : '';
  }

  function getFileIconClass(filename) {
    const ext = getFileExtension(filename);
    return `file-icon-${ext || 'default'}`;
  }

  function getFileIcon(filename) {
    const ext = getFileExtension(filename);
    return FILE_ICONS[ext] || '▪';
  }

  function getLanguageId(filename) {
    const ext = getFileExtension(filename);
    return LANGUAGE_MAP[ext] || 'plaintext';
  }

  function getFolderIconClass(name, isOpen) {
    const lower = name.toLowerCase();
    if (lower === 'src' || lower === 'lib') return isOpen ? 'folder-icon-src' : 'folder-icon-src';
    if (lower === 'test' || lower === 'tests' || lower === '__tests__') return 'folder-icon-test';
    if (lower === 'node_modules') return 'folder-icon-node';
    if (lower === '.git') return 'folder-icon-git';
    if (lower === 'config' || lower === '.config') return 'folder-icon-config';
    return isOpen ? 'folder-icon-open' : 'folder-icon';
  }

  // ---- Monaco Editor Setup ----
  function initMonaco() {
    const monacoPath = getMonacoPath();

    const script = document.createElement('script');
    script.src = monacoPath + '/vs/loader.js';
    script.onload = () => {
      window.require.config({
        paths: { vs: monacoPath + '/vs' },
      });
      window.require(['vs/editor/editor.main'], () => {
        state.monacoReady = true;
        applyMonacoTheme();
        if (state.activeTabId) {
          showTab(state.activeTabId);
        }
      });
    };
    document.head.appendChild(script);
  }

  function getMonacoPath() {
    // In packaged app, resources are in extraResources dir
    // In dev, load from node_modules
    const isPackaged = !location.protocol.startsWith('file') || location.pathname.includes('app.asar');
    if (isPackaged) {
      // electron-builder extraResources are placed next to app.asar
      return '../../monaco-editor';
    }
    return '../node_modules/monaco-editor/min';
  }

  function applyMonacoTheme() {
    if (!state.monacoReady) return;

    const theme = state.settings.theme;
    if (theme === 'light') {
      window.monaco.editor.setTheme('vs');
    } else if (theme === 'high-contrast') {
      window.monaco.editor.setTheme('hc-black');
    } else {
      window.monaco.editor.setTheme('vs-dark');
    }
  }

  function createMonacoEditor(tab) {
    if (!state.monacoReady) return;

    const container = document.getElementById('monaco-container');
    container.innerHTML = '';
    container.style.display = 'block';
    document.getElementById('welcome-tab').style.display = 'none';

    const editor = window.monaco.editor.create(container, {
      value: tab.content || '',
      language: getLanguageId(tab.name),
      theme: state.settings.theme === 'light' ? 'vs' : state.settings.theme === 'high-contrast' ? 'hc-black' : 'vs-dark',
      fontSize: state.settings.fontSize,
      fontFamily: state.settings.fontFamily,
      tabSize: state.settings.tabSize,
      wordWrap: state.settings.wordWrap ? 'on' : 'off',
      minimap: { enabled: state.settings.minimap },
      lineNumbers: state.settings.lineNumbers ? 'on' : 'off',
      automaticLayout: true,
      scrollBeyondLastLine: false,
      renderWhitespace: 'selection',
      bracketPairColorization: { enabled: true },
      guides: { bracketPairs: true, indentation: true },
      suggestOnTriggerCharacters: true,
      quickSuggestions: true,
      parameterHints: { enabled: true },
      folding: true,
      foldingStrategy: 'indentation',
      smoothScrolling: true,
      cursorBlinking: 'smooth',
      cursorSmoothCaretAnimation: 'on',
      formatOnPaste: true,
      formatOnType: true,
      renderLineHighlight: 'all',
      scrollbar: {
        verticalScrollbarSize: 10,
        horizontalScrollbarSize: 10,
      },
    });

    // Track changes
    editor.onDidChangeModelContent(() => {
      const currentTab = state.tabs.find((t) => t.id === state.activeTabId);
      if (currentTab) {
        currentTab.content = editor.getValue();
        if (!currentTab.modified) {
          currentTab.modified = true;
          updateTabUI(currentTab);
        }

        if (state.settings.autoSave && currentTab.filePath) {
          clearTimeout(currentTab.autoSaveTimer);
          currentTab.autoSaveTimer = setTimeout(() => saveFile(currentTab), 1000);
        }
      }
    });

    // Track cursor position
    editor.onDidChangeCursorPosition((e) => {
      updateCursorPosition(e.position.lineNumber, e.position.column);
    });

    // Track selection
    editor.onDidChangeCursorSelection((e) => {
      const sel = e.selection;
      if (sel.startLineNumber !== sel.endLineNumber || sel.startColumn !== sel.endColumn) {
        const model = editor.getModel();
        const selectedText = model.getValueInRange(sel);
        updateCursorPosition(sel.positionLineNumber, sel.positionColumn, selectedText.length);
      }
    });

    // Store editor reference
    state.editors[tab.id] = editor;
    state.currentEditor = editor;

    // Keyboard shortcuts in editor
    editor.addCommand(window.monaco.KeyMod.CtrlCmd | window.monaco.KeyCode.KeyS, () => {
      saveCurrentFile();
    });

    editor.addCommand(window.monaco.KeyMod.CtrlCmd | window.monaco.KeyMod.Shift | window.monaco.KeyCode.KeyP, () => {
      toggleCommandPalette();
    });

    editor.addCommand(window.monaco.KeyMod.CtrlCmd | window.monaco.KeyCode.KeyB, () => {
      toggleSidebarVisibility();
    });

    editor.addCommand(window.monaco.KeyMod.CtrlCmd | window.monaco.KeyCode.Backquote, () => {
      toggleBottomPanel();
    });

    return editor;
  }

  function disposeEditor(tabId) {
    if (state.editors[tabId]) {
      state.editors[tabId].dispose();
      delete state.editors[tabId];
    }
  }

  // ---- Tab Management ----
  function createTab(options) {
    const tab = {
      id: ++state.tabIdCounter,
      name: options.name || 'Untitled',
      filePath: options.filePath || null,
      content: options.content || '',
      modified: false,
      language: options.language || getLanguageId(options.name || 'Untitled'),
    };

    // Check for duplicate
    const existing = state.tabs.find((t) => t.filePath && t.filePath === options.filePath);
    if (existing) {
      showTab(existing.id);
      return existing;
    }

    state.tabs.push(tab);
    renderTabs();
    showTab(tab.id);
    return tab;
  }

  function showTab(tabId) {
    state.activeTabId = tabId;
    const tab = state.tabs.find((t) => t.id === tabId);
    if (!tab) return;

    // Update tab UI
    document.querySelectorAll('.tab').forEach((el) => el.classList.remove('active'));
    const tabEl = document.querySelector(`.tab[data-id="${tabId}"]`);
    if (tabEl) tabEl.classList.add('active');

    // Dispose current editor if switching tabs
    if (state.currentEditor) {
      // Save scroll position and state
      const prevTab = state.tabs.find((t) => t.id !== tabId && state.editors[t.id]);
      if (prevTab && state.editors[prevTab.id]) {
        prevTab.viewState = state.editors[prevTab.id].saveViewState();
        prevTab.content = state.editors[prevTab.id].getValue();
      }
    }

    // Create or restore editor
    const editor = createMonacoEditor(tab);
    if (editor && tab.viewState) {
      editor.restoreViewState(tab.viewState);
    }

    // Update title bar and status bar
    updateTitleBar(tab);
    updateStatusLanguage(tab);

    // Highlight in file tree
    highlightFileInTree(tab.filePath);
  }

  function closeTab(tabId) {
    const tab = state.tabs.find((t) => t.id === tabId);
    if (!tab) return;

    if (tab.modified) {
      const result = confirm(`Do you want to save the changes to ${tab.name}?`);
      if (result) {
        saveFile(tab).then(() => removeTab(tabId));
        return;
      }
    }

    removeTab(tabId);
  }

  function removeTab(tabId) {
    const index = state.tabs.findIndex((t) => t.id === tabId);
    if (index === -1) return;

    disposeEditor(tabId);
    state.tabs.splice(index, 1);

    if (state.activeTabId === tabId) {
      if (state.tabs.length > 0) {
        const newIndex = Math.min(index, state.tabs.length - 1);
        showTab(state.tabs[newIndex].id);
      } else {
        state.activeTabId = null;
        state.currentEditor = null;
        document.getElementById('monaco-container').style.display = 'none';
        document.getElementById('welcome-tab').style.display = 'flex';
        updateTitleBar(null);
      }
    }

    renderTabs();
  }

  function renderTabs() {
    const tabsScroll = document.getElementById('tabs-scroll');
    tabsScroll.innerHTML = '';

    state.tabs.forEach((tab) => {
      const tabEl = document.createElement('div');
      tabEl.className = `tab${tab.id === state.activeTabId ? ' active' : ''}${tab.modified ? ' modified' : ''}`;
      tabEl.dataset.id = tab.id;

      const iconEl = document.createElement('span');
      iconEl.className = `tab-icon file-icon ${getFileIconClass(tab.name)}`;
      iconEl.textContent = getFileIcon(tab.name);

      const nameEl = document.createElement('span');
      nameEl.className = 'tab-name';
      nameEl.textContent = tab.name;

      const modifiedEl = document.createElement('span');
      modifiedEl.className = 'tab-modified';

      const closeEl = document.createElement('button');
      closeEl.className = 'tab-close';
      closeEl.innerHTML = '<svg width="8" height="8" viewBox="0 0 8 8"><line x1="0" y1="0" x2="8" y2="8" stroke="currentColor"/><line x1="8" y1="0" x2="0" y2="8" stroke="currentColor"/></svg>';
      closeEl.onclick = (e) => {
        e.stopPropagation();
        closeTab(tab.id);
      };

      tabEl.appendChild(iconEl);
      tabEl.appendChild(nameEl);
      tabEl.appendChild(modifiedEl);
      tabEl.appendChild(closeEl);

      tabEl.onclick = () => showTab(tab.id);

      // Middle-click to close
      tabEl.onmousedown = (e) => {
        if (e.button === 1) {
          e.preventDefault();
          closeTab(tab.id);
        }
      };

      tabsScroll.appendChild(tabEl);
    });
  }

  function updateTabUI(tab) {
    const tabEl = document.querySelector(`.tab[data-id="${tab.id}"]`);
    if (tabEl) {
      tabEl.classList.toggle('modified', tab.modified);
    }
    updateTitleBar(tab);
  }

  function updateTitleBar(tab) {
    const titleEl = document.getElementById('titlebar-title');
    if (tab) {
      const modified = tab.modified ? '● ' : '';
      const folder = state.currentFolder ? ` - ${state.currentFolder.split(/[/\\]/).pop()}` : '';
      titleEl.textContent = `${modified}${tab.name}${folder} - VSCodemy`;
    } else {
      const folder = state.currentFolder ? `${state.currentFolder.split(/[/\\]/).pop()} - ` : '';
      titleEl.textContent = `${folder}VSCodemy`;
    }
  }

  // ---- File Operations ----
  async function openFile(filePath) {
    const result = await window.electronAPI.readFile(filePath);
    if (result.error) {
      console.error('Failed to read file:', result.error);
      return;
    }

    const name = filePath.split(/[/\\]/).pop();
    createTab({
      name,
      filePath,
      content: result.content,
    });
  }

  async function saveFile(tab) {
    if (!tab) return;

    if (!tab.filePath) {
      return saveFileAs(tab);
    }

    const result = await window.electronAPI.writeFile(tab.filePath, tab.content);
    if (result.error) {
      console.error('Failed to save file:', result.error);
      return;
    }

    tab.modified = false;
    updateTabUI(tab);
  }

  async function saveFileAs(tab) {
    if (!tab) return;

    const filePath = await window.electronAPI.saveFileDialog(tab.name);
    if (!filePath) return;

    tab.filePath = filePath;
    tab.name = filePath.split(/[/\\]/).pop();
    tab.language = getLanguageId(tab.name);

    const result = await window.electronAPI.writeFile(filePath, tab.content);
    if (result.error) {
      console.error('Failed to save file:', result.error);
      return;
    }

    tab.modified = false;
    renderTabs();
    updateTabUI(tab);
    updateStatusLanguage(tab);
  }

  function saveCurrentFile() {
    const tab = state.tabs.find((t) => t.id === state.activeTabId);
    if (tab) saveFile(tab);
  }

  function saveAllFiles() {
    state.tabs.filter((t) => t.modified).forEach((t) => saveFile(t));
  }

  // ---- File Tree ----
  function renderFileTree(tree, container, depth = 0) {
    container.innerHTML = '';

    tree.forEach((item) => {
      const itemEl = document.createElement('div');

      if (item.type === 'directory') {
        itemEl.className = 'tree-item';
        itemEl.style.setProperty('--depth', depth);
        itemEl.dataset.path = item.path;
        itemEl.dataset.type = 'directory';

        const chevron = document.createElement('span');
        chevron.className = 'tree-chevron';
        chevron.innerHTML = '<svg viewBox="0 0 16 16"><path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

        const icon = document.createElement('span');
        icon.className = `tree-icon ${getFolderIconClass(item.name, false)}`;
        icon.textContent = '📁';

        const name = document.createElement('span');
        name.className = 'tree-name';
        name.textContent = item.name;

        itemEl.appendChild(chevron);
        itemEl.appendChild(icon);
        itemEl.appendChild(name);

        const childContainer = document.createElement('div');
        childContainer.className = 'tree-children';
        childContainer.style.display = 'none';

        if (item.children && item.children.length > 0) {
          renderFileTree(item.children, childContainer, depth + 1);
        }

        itemEl.onclick = (e) => {
          e.stopPropagation();
          const isExpanded = chevron.classList.contains('expanded');
          chevron.classList.toggle('expanded');
          childContainer.style.display = isExpanded ? 'none' : 'block';
          icon.textContent = isExpanded ? '📁' : '📂';
          icon.className = `tree-icon ${getFolderIconClass(item.name, !isExpanded)}`;
        };

        itemEl.oncontextmenu = (e) => {
          e.preventDefault();
          e.stopPropagation();
          state.contextMenuTarget = { type: 'directory', path: item.path, name: item.name };
          showContextMenu(e.clientX, e.clientY);
        };

        container.appendChild(itemEl);
        container.appendChild(childContainer);
      } else {
        itemEl.className = 'tree-item';
        itemEl.style.setProperty('--depth', depth);
        itemEl.dataset.path = item.path;
        itemEl.dataset.type = 'file';

        const spacer = document.createElement('span');
        spacer.style.width = '16px';
        spacer.style.minWidth = '16px';

        const icon = document.createElement('span');
        icon.className = `tree-icon file-icon ${getFileIconClass(item.name)}`;
        icon.textContent = getFileIcon(item.name);

        const name = document.createElement('span');
        name.className = 'tree-name';
        name.textContent = item.name;

        itemEl.appendChild(spacer);
        itemEl.appendChild(icon);
        itemEl.appendChild(name);

        itemEl.onclick = (e) => {
          e.stopPropagation();
          openFile(item.path);
        };

        itemEl.oncontextmenu = (e) => {
          e.preventDefault();
          e.stopPropagation();
          state.contextMenuTarget = { type: 'file', path: item.path, name: item.name };
          showContextMenu(e.clientX, e.clientY);
        };

        container.appendChild(itemEl);
      }
    });
  }

  function highlightFileInTree(filePath) {
    document.querySelectorAll('.tree-item').forEach((el) => {
      el.classList.remove('active');
      if (el.dataset.path === filePath) {
        el.classList.add('active');
      }
    });
  }

  // ---- Context Menu ----
  function showContextMenu(x, y) {
    const menu = document.getElementById('context-menu');
    menu.classList.remove('hidden');
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;

    // Ensure menu stays within viewport
    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
      menu.style.left = `${x - rect.width}px`;
    }
    if (rect.bottom > window.innerHeight) {
      menu.style.top = `${y - rect.height}px`;
    }
  }

  function hideContextMenu() {
    document.getElementById('context-menu').classList.add('hidden');
  }

  async function handleContextMenuAction(action) {
    const target = state.contextMenuTarget;
    if (!target) return;

    switch (action) {
    case 'new-file': {
      const parentPath = target.type === 'directory' ? target.path : await window.electronAPI.dirname(target.path);
      const name = prompt('Enter file name:');
      if (name) {
        const filePath = await window.electronAPI.joinPath(parentPath, name);
        await window.electronAPI.createFile(filePath);
        refreshFileTree();
      }
      break;
    }
    case 'new-folder': {
      const parentPath2 = target.type === 'directory' ? target.path : await window.electronAPI.dirname(target.path);
      const folderName = prompt('Enter folder name:');
      if (folderName) {
        const dirPath = await window.electronAPI.joinPath(parentPath2, folderName);
        await window.electronAPI.createDirectory(dirPath);
        refreshFileTree();
      }
      break;
    }
    case 'rename': {
      const newName = prompt('Enter new name:', target.name);
      if (newName && newName !== target.name) {
        const dir = await window.electronAPI.dirname(target.path);
        const newPath = await window.electronAPI.joinPath(dir, newName);
        await window.electronAPI.renameFile(target.path, newPath);
        refreshFileTree();

        // Update any open tabs referencing old path
        state.tabs.forEach((tab) => {
          if (tab.filePath === target.path) {
            tab.filePath = newPath;
            tab.name = newName;
          }
        });
        renderTabs();
      }
      break;
    }
    case 'delete': {
      const confirmed = confirm(`Are you sure you want to delete "${target.name}"?`);
      if (confirmed) {
        await window.electronAPI.deleteFile(target.path);
        refreshFileTree();

        // Close any tabs for deleted file
        const tabToClose = state.tabs.find((t) => t.filePath === target.path);
        if (tabToClose) removeTab(tabToClose.id);
      }
      break;
    }
    case 'copy-path':
      navigator.clipboard.writeText(target.path);
      break;
    }

    hideContextMenu();
  }

  async function refreshFileTree() {
    if (!state.currentFolder) return;
    const tree = await window.electronAPI.getFileTree(state.currentFolder);
    const treeEl = document.getElementById('file-tree');
    renderFileTree(tree, treeEl);
  }

  // ---- Sidebar ----
  function setActivePanel(panel) {
    state.activePanel = panel;

    document.querySelectorAll('.activity-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.panel === panel);
    });

    document.querySelectorAll('.sidebar-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `panel-${panel}`);
    });

    const titles = {
      explorer: 'EXPLORER',
      search: 'SEARCH',
      git: 'SOURCE CONTROL',
      extensions: 'EXTENSIONS',
      settings: 'SETTINGS',
    };
    document.getElementById('sidebar-title').textContent = titles[panel] || panel.toUpperCase();

    if (!state.sidebarVisible) {
      toggleSidebarVisibility();
    }
  }

  function toggleSidebarVisibility() {
    state.sidebarVisible = !state.sidebarVisible;
    const sidebar = document.getElementById('sidebar');
    const resizeHandle = document.getElementById('sidebar-resize');
    sidebar.style.display = state.sidebarVisible ? 'flex' : 'none';
    resizeHandle.style.display = state.sidebarVisible ? 'block' : 'none';
  }

  // ---- Bottom Panel ----
  function toggleBottomPanel() {
    state.bottomPanelVisible = !state.bottomPanelVisible;
    const panel = document.getElementById('bottom-panel');
    const resize = document.getElementById('panel-resize');
    panel.style.display = state.bottomPanelVisible ? 'flex' : 'none';
    resize.style.display = state.bottomPanelVisible ? 'block' : 'none';

    if (state.bottomPanelVisible && state.terminals.length === 0) {
      createNewTerminal();
    }
  }

  function setBottomPanelTab(tab) {
    state.bottomPanelTab = tab;
    document.querySelectorAll('.panel-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.panel === tab);
    });
    document.querySelectorAll('.panel-view').forEach((v) => {
      v.classList.toggle('active', v.id === `${tab}-panel`);
    });
  }

  // ---- Terminal ----
  function getTerminalTheme() {
    const theme = state.settings.theme;
    if (theme === 'light') {
      return {
        background: '#ffffff',
        foreground: '#383a42',
        cursor: '#526eff',
        cursorAccent: '#ffffff',
        selectionBackground: '#add6ff',
        selectionForeground: '#383a42',
        black: '#383a42',
        red: '#e45649',
        green: '#50a14f',
        yellow: '#c18401',
        blue: '#4078f2',
        magenta: '#a626a4',
        cyan: '#0184bc',
        white: '#fafafa',
        brightBlack: '#4f525e',
        brightRed: '#e06c75',
        brightGreen: '#98c379',
        brightYellow: '#e5c07b',
        brightBlue: '#61afef',
        brightMagenta: '#c678dd',
        brightCyan: '#56b6c2',
        brightWhite: '#ffffff',
      };
    } else if (theme === 'high-contrast') {
      return {
        background: '#000000',
        foreground: '#ffffff',
        cursor: '#ffffff',
        cursorAccent: '#000000',
        selectionBackground: '#ffffff',
        selectionForeground: '#000000',
        black: '#000000',
        red: '#f44747',
        green: '#73c991',
        yellow: '#e5e510',
        blue: '#6a9fb5',
        magenta: '#b267e6',
        cyan: '#00e8c6',
        white: '#e5e5e5',
        brightBlack: '#666666',
        brightRed: '#f44747',
        brightGreen: '#73c991',
        brightYellow: '#e5e510',
        brightBlue: '#6a9fb5',
        brightMagenta: '#b267e6',
        brightCyan: '#00e8c6',
        brightWhite: '#ffffff',
      };
    }
    return {
      background: '#1e1e1e',
      foreground: '#cccccc',
      cursor: '#ffffff',
      cursorAccent: '#000000',
      selectionBackground: '#264f78',
      selectionForeground: '#ffffff',
      black: '#000000',
      red: '#cd3131',
      green: '#0dbc79',
      yellow: '#e5e510',
      blue: '#2472c8',
      magenta: '#bc3fbc',
      cyan: '#11a8cd',
      white: '#e5e5e5',
      brightBlack: '#666666',
      brightRed: '#f14c4c',
      brightGreen: '#23d18b',
      brightYellow: '#f5f543',
      brightBlue: '#3b8eea',
      brightMagenta: '#d670d6',
      brightCyan: '#29b8db',
      brightWhite: '#e5e5e5',
    };
  }

  function getShellIcon(shellName) {
    const name = (shellName || '').toLowerCase();
    if (name.includes('powershell') || name.includes('pwsh')) return '>';
    if (name.includes('cmd')) return '>';
    if (name.includes('bash')) return '$';
    if (name.includes('zsh')) return '%';
    if (name.includes('fish')) return '>';
    if (name.includes('wsl')) return '$';
    return '$';
  }

  async function createNewTerminal(shellOverride) {
    const cwd = state.currentFolder || undefined;
    const options = { cwd };

    if (shellOverride) {
      options.shellPath = shellOverride.path;
      options.shellArgs = shellOverride.args || [];
      options.shellName = shellOverride.name;
    }

    const result = await window.electronAPI.createTerminal(options);

    if (result.error) {
      console.error('Failed to create terminal:', result.error);
      return;
    }

    const termId = result.id;
    const shellName = result.shellName || 'Terminal';
    const container = document.getElementById('terminal-container');
    const termDiv = document.createElement('div');
    termDiv.className = 'terminal-instance';
    termDiv.id = `terminal-${termId}`;
    container.appendChild(termDiv);

    let term;
    let fitAddon;
    try {
      const Terminal = window.Terminal || (window.exports && window.exports.Terminal);
      const FitAddon = window.FitAddon || (window.exports && window.exports.FitAddon);

      if (Terminal && FitAddon) {
        term = new Terminal({
          fontSize: state.settings.terminalFontSize || 13,
          fontFamily: state.settings.fontFamily,
          theme: getTerminalTheme(),
          cursorBlink: true,
          cursorStyle: 'block',
          scrollback: 10000,
          allowTransparency: false,
          convertEol: true,
          fastScrollModifier: 'alt',
          fastScrollSensitivity: 5,
          drawBoldTextInBrightColors: true,
          rightClickSelectsWord: true,
        });

        fitAddon = new FitAddon();
        term.loadAddon(fitAddon);

        // Load web links addon if available
        try {
          if (window.WebLinksAddon) {
            term.loadAddon(new window.WebLinksAddon());
          }
        } catch (_e) {
          // Web links addon not available
        }

        term.open(termDiv);

        setTimeout(() => {
          try {
            fitAddon.fit();
            window.electronAPI.resizeTerminal(termId, term.cols, term.rows);
          } catch (_e) {
            // Ignore fit errors
          }
        }, 100);

        term.onData((data) => {
          window.electronAPI.sendTerminalInput(termId, data);
        });

        // Handle terminal selection for copy
        term.onSelectionChange(() => {
          const selection = term.getSelection();
          if (selection) {
            navigator.clipboard.writeText(selection).catch(() => {});
          }
        });
      }
    } catch (_e) {
      // xterm not available; use fallback
    }

    const terminalNumber = state.terminals.length + 1;
    const terminal = {
      id: termId,
      pid: result.pid,
      shellName: shellName,
      name: `${terminalNumber}: ${shellName}`,
      term,
      fitAddon,
      element: termDiv,
      container: 'main',
    };

    state.terminals.push(terminal);
    renderTerminalTabs();
    setActiveTerminal(termId);

    if (!state.bottomPanelVisible) {
      toggleBottomPanel();
    }
    setBottomPanelTab('terminal');
    return terminal;
  }

  async function createSplitTerminal() {
    if (state.terminals.length === 0) {
      await createNewTerminal();
      return;
    }

    const splitContainer = document.getElementById('terminal-split-container');
    let splitContainerEl = document.getElementById('terminal-container-split');

    if (!splitContainerEl) {
      const divider = document.createElement('div');
      divider.className = 'terminal-split-divider';
      divider.id = 'terminal-split-divider';
      splitContainer.appendChild(divider);

      splitContainerEl = document.createElement('div');
      splitContainerEl.className = 'terminal-container';
      splitContainerEl.id = 'terminal-container-split';
      splitContainer.appendChild(splitContainerEl);
    }

    const cwd = state.currentFolder || undefined;
    const result = await window.electronAPI.createTerminal({ cwd });
    if (result.error) {
      console.error('Failed to create split terminal:', result.error);
      return;
    }

    const termId = result.id;
    const shellName = result.shellName || 'Terminal';
    const termDiv = document.createElement('div');
    termDiv.className = 'terminal-instance';
    termDiv.id = `terminal-${termId}`;
    splitContainerEl.appendChild(termDiv);

    let term;
    let fitAddon;
    try {
      const Terminal = window.Terminal || (window.exports && window.exports.Terminal);
      const FitAddon = window.FitAddon || (window.exports && window.exports.FitAddon);

      if (Terminal && FitAddon) {
        term = new Terminal({
          fontSize: state.settings.terminalFontSize || 13,
          fontFamily: state.settings.fontFamily,
          theme: getTerminalTheme(),
          cursorBlink: true,
          cursorStyle: 'block',
          scrollback: 10000,
          convertEol: true,
          rightClickSelectsWord: true,
        });

        fitAddon = new FitAddon();
        term.loadAddon(fitAddon);
        term.open(termDiv);

        setTimeout(() => {
          try {
            fitAddon.fit();
            window.electronAPI.resizeTerminal(termId, term.cols, term.rows);
          } catch (_e) {
            // Ignore
          }
        }, 100);

        term.onData((data) => {
          window.electronAPI.sendTerminalInput(termId, data);
        });

        term.onSelectionChange(() => {
          const selection = term.getSelection();
          if (selection) {
            navigator.clipboard.writeText(selection).catch(() => {});
          }
        });
      }
    } catch (_e) {
      // xterm not available
    }

    const terminalNumber = state.terminals.length + 1;
    const terminal = {
      id: termId,
      pid: result.pid,
      shellName: shellName,
      name: `${terminalNumber}: ${shellName}`,
      term,
      fitAddon,
      element: termDiv,
      container: 'split',
    };

    state.terminals.push(terminal);
    renderTerminalTabs();
    setActiveTerminal(termId);
  }

  function setActiveTerminal(termId) {
    state.activeTerminalId = termId;
    const terminal = state.terminals.find((t) => t.id === termId);

    state.terminals.forEach((t) => {
      if (t.container === (terminal ? terminal.container : 'main')) {
        t.element.classList.toggle('active', t.id === termId);
      }
    });

    document.querySelectorAll('.terminal-tab').forEach((el) => {
      el.classList.toggle('active', parseInt(el.dataset.id) === termId);
    });

    if (terminal && terminal.fitAddon) {
      setTimeout(() => {
        try {
          terminal.fitAddon.fit();
          window.electronAPI.resizeTerminal(termId, terminal.term.cols, terminal.term.rows);
        } catch (_e) {
          // Ignore
        }
      }, 50);
    }

    if (terminal && terminal.term) {
      terminal.term.focus();
    }
  }

  function killTerminal(termId) {
    window.electronAPI.killTerminal(termId);
    const index = state.terminals.findIndex((t) => t.id === termId);
    if (index !== -1) {
      const terminal = state.terminals[index];
      if (terminal.term) terminal.term.dispose();
      if (terminal.element) terminal.element.remove();
      state.terminals.splice(index, 1);
    }

    // Clean up split container if no split terminals remain
    const splitTerminals = state.terminals.filter((t) => t.container === 'split');
    if (splitTerminals.length === 0) {
      const divider = document.getElementById('terminal-split-divider');
      const splitEl = document.getElementById('terminal-container-split');
      if (divider) divider.remove();
      if (splitEl) splitEl.remove();
    }

    renderTerminalTabs();
    if (state.terminals.length > 0) {
      setActiveTerminal(state.terminals[state.terminals.length - 1].id);
    } else {
      state.activeTerminalId = null;
    }
  }

  function clearActiveTerminal() {
    const terminal = state.terminals.find((t) => t.id === state.activeTerminalId);
    if (terminal && terminal.term) {
      terminal.term.clear();
    }
  }

  function renameTerminal(termId, newName) {
    const terminal = state.terminals.find((t) => t.id === termId);
    if (terminal) {
      terminal.name = newName;
      renderTerminalTabs();
    }
  }

  function toggleMaximizePanel() {
    const panel = document.getElementById('bottom-panel');
    panel.classList.toggle('maximized');
    state.panelMaximized = panel.classList.contains('maximized');

    // Refit all terminals after resize
    setTimeout(() => {
      state.terminals.forEach((t) => {
        if (t.fitAddon && t.term) {
          try {
            t.fitAddon.fit();
            window.electronAPI.resizeTerminal(t.id, t.term.cols, t.term.rows);
          } catch (_e) {
            // Ignore
          }
        }
      });
    }, 100);
  }

  async function populateShellDropdown() {
    const menu = document.getElementById('shell-dropdown-menu');
    menu.innerHTML = '';

    try {
      const shells = await window.electronAPI.getAvailableShells();

      const header = document.createElement('div');
      header.className = 'shell-dropdown-header';
      header.textContent = 'Select Shell';
      menu.appendChild(header);

      shells.forEach((s) => {
        const item = document.createElement('div');
        item.className = 'shell-dropdown-item';
        item.innerHTML = `
          <span class="shell-icon">${getShellIcon(s.name)}</span>
          <span class="shell-name">${s.name}${s.isDefault ? ' (default)' : ''}</span>
          <span class="shell-path">${s.path}</span>
        `;
        item.onclick = () => {
          menu.classList.add('hidden');
          createNewTerminal(s);
        };
        menu.appendChild(item);
      });
    } catch (_e) {
      const item = document.createElement('div');
      item.className = 'shell-dropdown-item';
      item.innerHTML = '<span class="shell-name">Default Shell</span>';
      item.onclick = () => {
        menu.classList.add('hidden');
        createNewTerminal();
      };
      menu.appendChild(item);
    }
  }

  function renderTerminalTabs() {
    const container = document.getElementById('terminal-tabs');
    container.innerHTML = '';

    state.terminals.forEach((t) => {
      const tab = document.createElement('div');
      tab.className = `terminal-tab${t.id === state.activeTerminalId ? ' active' : ''}`;
      tab.dataset.id = t.id;
      tab.innerHTML = `
        <span class="terminal-tab-icon">
          <svg viewBox="0 0 16 16" fill="currentColor"><path d="M1 2l4 4-4 4V2z"/><path d="M7 12h8v1H7z"/></svg>
        </span>
        <span class="terminal-tab-name">${t.name}</span>
        <span class="terminal-tab-close" data-id="${t.id}">&times;</span>
      `;

      tab.onclick = () => setActiveTerminal(t.id);

      tab.ondblclick = () => {
        const newName = prompt('Rename terminal:', t.name);
        if (newName) renameTerminal(t.id, newName);
      };

      tab.querySelector('.terminal-tab-close').onclick = (e) => {
        e.stopPropagation();
        killTerminal(t.id);
      };

      container.appendChild(tab);
    });
  }

  function fitAllTerminals() {
    state.terminals.forEach((t) => {
      if (t.fitAddon && t.term) {
        try {
          t.fitAddon.fit();
          window.electronAPI.resizeTerminal(t.id, t.term.cols, t.term.rows);
        } catch (_e) {
          // Ignore
        }
      }
    });
  }

  function updateTerminalThemes() {
    const theme = getTerminalTheme();
    state.terminals.forEach((t) => {
      if (t.term) {
        t.term.options.theme = theme;
      }
    });
  }

  // ---- Search ----
  async function performSearch() {
    const query = document.getElementById('search-input').value;
    if (!query || !state.currentFolder) return;

    const results = await window.electronAPI.searchInFiles({
      rootPath: state.currentFolder,
      query,
      options: state.searchOptions,
    });

    renderSearchResults(results);
  }

  function renderSearchResults(data) {
    const container = document.getElementById('search-results');
    container.innerHTML = '';

    if (data.error) {
      container.innerHTML = `<p style="padding:8px;color:var(--error-color)">${data.error}</p>`;
      return;
    }

    if (!data.results || data.results.length === 0) {
      container.innerHTML = '<p style="padding:8px;color:var(--text-secondary)">No results found.</p>';
      return;
    }

    // Group by file
    const grouped = {};
    data.results.forEach((r) => {
      if (!grouped[r.relativePath]) {
        grouped[r.relativePath] = { filePath: r.filePath, items: [] };
      }
      grouped[r.relativePath].items.push(r);
    });

    Object.entries(grouped).forEach(([relPath, group]) => {
      const fileEl = document.createElement('div');
      fileEl.className = 'search-result-file';
      fileEl.textContent = `${relPath} (${group.items.length})`;
      fileEl.onclick = () => openFile(group.filePath);
      container.appendChild(fileEl);

      group.items.forEach((item) => {
        const resultEl = document.createElement('div');
        resultEl.className = 'search-result-item';
        resultEl.textContent = `${item.line}: ${item.text}`;
        resultEl.onclick = () => {
          openFile(item.filePath);
          // After opening, go to line
          setTimeout(() => {
            if (state.currentEditor) {
              state.currentEditor.revealLineInCenter(item.line);
              state.currentEditor.setPosition({ lineNumber: item.line, column: item.column });
              state.currentEditor.focus();
            }
          }, 200);
        };
        container.appendChild(resultEl);
      });
    });

    if (data.truncated) {
      const note = document.createElement('p');
      note.style.cssText = 'padding:8px;color:var(--warning-color);font-size:12px;';
      note.textContent = `Showing first ${data.totalCount} results. Refine your search for more specific results.`;
      container.appendChild(note);
    }
  }

  // ---- Command Palette ----
  const COMMANDS = [
    { id: 'file.newFile', label: 'New File', category: 'File', shortcut: 'Ctrl+N', action: () => createTab({ name: 'Untitled' }) },
    { id: 'file.openFile', label: 'Open File...', category: 'File', shortcut: 'Ctrl+O', action: async () => { const paths = await window.electronAPI.openFileDialog(); paths.forEach((p) => openFile(p)); } },
    { id: 'file.openFolder', label: 'Open Folder...', category: 'File', shortcut: 'Ctrl+Shift+O', action: () => window.electronAPI.openFolderDialog() },
    { id: 'file.save', label: 'Save', category: 'File', shortcut: 'Ctrl+S', action: saveCurrentFile },
    { id: 'file.saveAs', label: 'Save As...', category: 'File', shortcut: 'Ctrl+Shift+S', action: () => { const tab = state.tabs.find((t) => t.id === state.activeTabId); if (tab) saveFileAs(tab); } },
    { id: 'file.saveAll', label: 'Save All', category: 'File', shortcut: 'Ctrl+Alt+S', action: saveAllFiles },
    { id: 'view.explorer', label: 'Show Explorer', category: 'View', shortcut: 'Ctrl+Shift+E', action: () => setActivePanel('explorer') },
    { id: 'view.search', label: 'Show Search', category: 'View', shortcut: 'Ctrl+Shift+F', action: () => setActivePanel('search') },
    { id: 'view.git', label: 'Show Source Control', category: 'View', shortcut: 'Ctrl+Shift+G', action: () => setActivePanel('git') },
    { id: 'view.extensions', label: 'Show Extensions', category: 'View', shortcut: 'Ctrl+Shift+X', action: () => setActivePanel('extensions') },
    { id: 'view.toggleSidebar', label: 'Toggle Sidebar', category: 'View', shortcut: 'Ctrl+B', action: toggleSidebarVisibility },
    { id: 'view.toggleTerminal', label: 'Toggle Terminal', category: 'View', shortcut: 'Ctrl+`', action: toggleBottomPanel },
    { id: 'terminal.new', label: 'New Terminal', category: 'Terminal', shortcut: 'Ctrl+Shift+`', action: createNewTerminal },
    { id: 'terminal.split', label: 'Split Terminal', category: 'Terminal', shortcut: 'Ctrl+Shift+5', action: createSplitTerminal },
    { id: 'terminal.clear', label: 'Clear Terminal', category: 'Terminal', action: clearActiveTerminal },
    { id: 'terminal.kill', label: 'Kill Active Terminal', category: 'Terminal', action: () => { if (state.activeTerminalId) killTerminal(state.activeTerminalId); } },
    { id: 'view.zoomIn', label: 'Zoom In', category: 'View', shortcut: 'Ctrl+=', action: () => adjustZoom(1) },
    { id: 'view.zoomOut', label: 'Zoom Out', category: 'View', shortcut: 'Ctrl+-', action: () => adjustZoom(-1) },
    { id: 'view.zoomReset', label: 'Reset Zoom', category: 'View', shortcut: 'Ctrl+0', action: () => resetZoom() },
    { id: 'view.maximizePanel', label: 'Toggle Maximize Panel', category: 'View', action: toggleMaximizePanel },
    { id: 'view.settings', label: 'Open Settings', category: 'View', action: () => setActivePanel('settings') },
  ];

  let commandPaletteVisible = false;
  let selectedCommandIndex = 0;

  function toggleCommandPalette() {
    commandPaletteVisible = !commandPaletteVisible;
    const palette = document.getElementById('command-palette');
    const input = document.getElementById('command-input');

    if (commandPaletteVisible) {
      palette.classList.remove('hidden');
      input.value = '';
      input.focus();
      renderCommandList('');
      selectedCommandIndex = 0;
    } else {
      palette.classList.add('hidden');
    }
  }

  function renderCommandList(filter) {
    const list = document.getElementById('command-list');
    list.innerHTML = '';

    const filtered = COMMANDS.filter((cmd) => {
      const search = filter.toLowerCase().replace(/^>?\s*/, '');
      return cmd.label.toLowerCase().includes(search) || cmd.category.toLowerCase().includes(search);
    });

    filtered.forEach((cmd, index) => {
      const item = document.createElement('div');
      item.className = `command-item${index === selectedCommandIndex ? ' selected' : ''}`;
      item.innerHTML = `
        <div class="command-item-label">
          <span class="command-item-category">${cmd.category}:</span>
          <span>${cmd.label}</span>
        </div>
        ${cmd.shortcut ? `<span class="command-item-shortcut">${cmd.shortcut}</span>` : ''}
      `;
      item.onclick = () => {
        cmd.action();
        toggleCommandPalette();
      };
      list.appendChild(item);
    });
  }

  // ---- Status Bar Updates ----
  function updateCursorPosition(line, column, selection) {
    const text = selection ? `Ln ${line}, Col ${column} (${selection} selected)` : `Ln ${line}, Col ${column}`;
    document.getElementById('status-cursor').textContent = text;
  }

  function updateStatusLanguage(tab) {
    if (!tab) return;
    const langMap = {
      javascript: 'JavaScript', typescript: 'TypeScript', python: 'Python',
      html: 'HTML', css: 'CSS', json: 'JSON', markdown: 'Markdown',
      plaintext: 'Plain Text', shell: 'Shell Script', ruby: 'Ruby',
      java: 'Java', go: 'Go', rust: 'Rust', cpp: 'C++', c: 'C',
      csharp: 'C#', php: 'PHP', sql: 'SQL', xml: 'XML', yaml: 'YAML',
      scss: 'SCSS', less: 'Less', swift: 'Swift', kotlin: 'Kotlin',
      dart: 'Dart', dockerfile: 'Dockerfile',
    };
    const lang = getLanguageId(tab.name);
    document.getElementById('status-language').textContent = langMap[lang] || lang;
  }

  // ---- Zoom ----
  function adjustZoom(delta) {
    state.zoom += delta;
    document.body.style.zoom = `${100 + state.zoom * 10}%`;
  }

  function resetZoom() {
    state.zoom = 0;
    document.body.style.zoom = '100%';
  }

  // ---- Resize Handlers ----
  function initResizeHandlers() {
    // Sidebar resize
    const sidebarResize = document.getElementById('sidebar-resize');
    const sidebar = document.getElementById('sidebar');
    let isResizingSidebar = false;

    sidebarResize.addEventListener('mousedown', (e) => {
      isResizingSidebar = true;
      sidebarResize.classList.add('active');
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (isResizingSidebar) {
        const activityBarWidth = 48;
        const newWidth = e.clientX - activityBarWidth;
        if (newWidth >= 170 && newWidth <= 600) {
          sidebar.style.width = `${newWidth}px`;
        }
      }
    });

    document.addEventListener('mouseup', () => {
      if (isResizingSidebar) {
        isResizingSidebar = false;
        sidebarResize.classList.remove('active');
      }
    });

    // Panel resize
    const panelResize = document.getElementById('panel-resize');
    const bottomPanel = document.getElementById('bottom-panel');
    let isResizingPanel = false;

    panelResize.addEventListener('mousedown', (e) => {
      isResizingPanel = true;
      panelResize.classList.add('active');
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (isResizingPanel) {
        const containerRect = document.getElementById('editor-area').getBoundingClientRect();
        const newHeight = containerRect.bottom - e.clientY;
        if (newHeight >= 150 && newHeight <= window.innerHeight * 0.6) {
          bottomPanel.style.height = `${newHeight}px`;
        }
      }
    });

    document.addEventListener('mouseup', () => {
      if (isResizingPanel) {
        isResizingPanel = false;
        panelResize.classList.remove('active');
        setTimeout(() => fitAllTerminals(), 50);
      }
    });
  }

  // ---- Settings ----
  function initSettings() {
    document.getElementById('setting-theme').addEventListener('change', (e) => {
      state.settings.theme = e.target.value;
      applyTheme();
    });

    document.getElementById('setting-font-size').addEventListener('change', (e) => {
      state.settings.fontSize = parseInt(e.target.value) || 14;
      applyEditorSettings();
    });

    document.getElementById('setting-font-family').addEventListener('change', (e) => {
      state.settings.fontFamily = e.target.value;
      applyEditorSettings();
    });

    document.getElementById('setting-tab-size').addEventListener('change', (e) => {
      state.settings.tabSize = parseInt(e.target.value) || 4;
      applyEditorSettings();
      document.getElementById('status-indent').textContent = `Spaces: ${state.settings.tabSize}`;
    });

    document.getElementById('setting-word-wrap').addEventListener('change', (e) => {
      state.settings.wordWrap = e.target.checked;
      applyEditorSettings();
    });

    document.getElementById('setting-minimap').addEventListener('change', (e) => {
      state.settings.minimap = e.target.checked;
      applyEditorSettings();
    });

    document.getElementById('setting-line-numbers').addEventListener('change', (e) => {
      state.settings.lineNumbers = e.target.checked;
      applyEditorSettings();
    });

    document.getElementById('setting-auto-save').addEventListener('change', (e) => {
      state.settings.autoSave = e.target.checked;
    });
  }

  function applyTheme() {
    document.body.className = '';
    if (state.settings.theme === 'light') {
      document.body.classList.add('theme-light');
    } else if (state.settings.theme === 'high-contrast') {
      document.body.classList.add('theme-high-contrast');
    }
    applyMonacoTheme();
    updateTerminalThemes();
  }

  function applyEditorSettings() {
    if (state.currentEditor) {
      state.currentEditor.updateOptions({
        fontSize: state.settings.fontSize,
        fontFamily: state.settings.fontFamily,
        tabSize: state.settings.tabSize,
        wordWrap: state.settings.wordWrap ? 'on' : 'off',
        minimap: { enabled: state.settings.minimap },
        lineNumbers: state.settings.lineNumbers ? 'on' : 'off',
      });
    }
  }

  // ---- Event Listeners ----
  function initEventListeners() {
    // Window controls
    document.getElementById('btn-minimize').onclick = () => window.electronAPI.minimizeWindow();
    document.getElementById('btn-maximize').onclick = () => window.electronAPI.maximizeWindow();
    document.getElementById('btn-close').onclick = () => window.electronAPI.closeWindow();

    // Activity bar
    document.querySelectorAll('.activity-btn').forEach((btn) => {
      btn.onclick = () => {
        const panel = btn.dataset.panel;
        if (state.activePanel === panel && state.sidebarVisible) {
          toggleSidebarVisibility();
        } else {
          setActivePanel(panel);
        }
      };
    });

    // Sidebar buttons
    document.getElementById('btn-open-folder').onclick = () => window.electronAPI.openFolderDialog();
    document.getElementById('btn-new-file').onclick = async () => {
      if (state.currentFolder) {
        const name = prompt('Enter file name:');
        if (name) {
          const filePath = await window.electronAPI.joinPath(state.currentFolder, name);
          await window.electronAPI.createFile(filePath);
          refreshFileTree();
          openFile(filePath);
        }
      } else {
        createTab({ name: 'Untitled' });
      }
    };
    document.getElementById('btn-new-folder').onclick = async () => {
      if (state.currentFolder) {
        const name = prompt('Enter folder name:');
        if (name) {
          const dirPath = await window.electronAPI.joinPath(state.currentFolder, name);
          await window.electronAPI.createDirectory(dirPath);
          refreshFileTree();
        }
      }
    };
    document.getElementById('btn-refresh-tree').onclick = refreshFileTree;
    document.getElementById('btn-collapse-all').onclick = () => {
      document.querySelectorAll('.tree-children').forEach((el) => {
        el.style.display = 'none';
      });
      document.querySelectorAll('.tree-chevron').forEach((el) => {
        el.classList.remove('expanded');
      });
    };

    // Search
    let searchTimeout;
    document.getElementById('search-input').addEventListener('input', () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(performSearch, 300);
    });

    document.getElementById('search-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        performSearch();
      }
    });

    document.getElementById('btn-case-sensitive').onclick = function () {
      state.searchOptions.caseSensitive = !state.searchOptions.caseSensitive;
      this.classList.toggle('active');
      performSearch();
    };

    document.getElementById('btn-whole-word').onclick = function () {
      state.searchOptions.wholeWord = !state.searchOptions.wholeWord;
      this.classList.toggle('active');
      performSearch();
    };

    document.getElementById('btn-regex').onclick = function () {
      state.searchOptions.useRegex = !state.searchOptions.useRegex;
      this.classList.toggle('active');
      performSearch();
    };

    // Bottom panel tabs
    document.querySelectorAll('.panel-tab').forEach((tab) => {
      tab.onclick = () => setBottomPanelTab(tab.dataset.panel);
    });

    document.getElementById('btn-new-terminal-panel').onclick = () => createNewTerminal();
    document.getElementById('btn-split-terminal').onclick = () => createSplitTerminal();
    document.getElementById('btn-clear-terminal').onclick = () => clearActiveTerminal();
    document.getElementById('btn-kill-terminal').onclick = () => {
      if (state.activeTerminalId) killTerminal(state.activeTerminalId);
    };
    document.getElementById('btn-maximize-panel').onclick = () => toggleMaximizePanel();
    document.getElementById('btn-close-panel').onclick = () => {
      if (state.bottomPanelVisible) toggleBottomPanel();
    };

    // Shell selector dropdown
    document.getElementById('btn-shell-selector').onclick = async (e) => {
      e.stopPropagation();
      const menu = document.getElementById('shell-dropdown-menu');
      if (menu.classList.contains('hidden')) {
        await populateShellDropdown();
        menu.classList.remove('hidden');
      } else {
        menu.classList.add('hidden');
      }
    };

    document.addEventListener('click', () => {
      const menu = document.getElementById('shell-dropdown-menu');
      if (menu && !menu.classList.contains('hidden')) {
        menu.classList.add('hidden');
      }
    });

    // Context menu
    document.addEventListener('click', hideContextMenu);
    document.querySelectorAll('.context-menu-item').forEach((item) => {
      item.onclick = () => handleContextMenuAction(item.dataset.action);
    });

    // Welcome screen links
    document.getElementById('welcome-new-file').onclick = (e) => { e.preventDefault(); createTab({ name: 'Untitled' }); };
    document.getElementById('welcome-open-file').onclick = async (e) => {
      e.preventDefault();
      const paths = await window.electronAPI.openFileDialog();
      paths.forEach((p) => openFile(p));
    };
    document.getElementById('welcome-open-folder').onclick = (e) => { e.preventDefault(); window.electronAPI.openFolderDialog(); };
    document.getElementById('welcome-show-commands').onclick = (e) => { e.preventDefault(); toggleCommandPalette(); };
    document.getElementById('welcome-keyboard-shortcuts').onclick = (e) => { e.preventDefault(); toggleCommandPalette(); };

    // Command palette
    document.getElementById('command-input').addEventListener('input', (e) => {
      renderCommandList(e.target.value);
      selectedCommandIndex = 0;
    });

    document.getElementById('command-input').addEventListener('keydown', (e) => {
      const items = document.querySelectorAll('.command-item');
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        selectedCommandIndex = Math.min(selectedCommandIndex + 1, items.length - 1);
        items.forEach((item, i) => item.classList.toggle('selected', i === selectedCommandIndex));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        selectedCommandIndex = Math.max(selectedCommandIndex - 1, 0);
        items.forEach((item, i) => item.classList.toggle('selected', i === selectedCommandIndex));
      } else if (e.key === 'Enter') {
        if (items[selectedCommandIndex]) items[selectedCommandIndex].click();
      } else if (e.key === 'Escape') {
        toggleCommandPalette();
      }
    });

    document.querySelector('.command-palette-overlay').onclick = () => {
      if (commandPaletteVisible) toggleCommandPalette();
    };

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      // Ctrl+Shift+P - Command Palette
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        toggleCommandPalette();
      }
      // Ctrl+N - New File
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        createTab({ name: 'Untitled' });
      }
      // Ctrl+S - Save
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 's') {
        e.preventDefault();
        saveCurrentFile();
      }
      // Ctrl+W - Close Tab
      if ((e.ctrlKey || e.metaKey) && e.key === 'w') {
        e.preventDefault();
        if (state.activeTabId) closeTab(state.activeTabId);
      }
      // Ctrl+B - Toggle Sidebar
      if ((e.ctrlKey || e.metaKey) && e.key === 'b' && !e.shiftKey) {
        e.preventDefault();
        toggleSidebarVisibility();
      }
      // Ctrl+` - Toggle Terminal
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === '`') {
        e.preventDefault();
        toggleBottomPanel();
      }
      // Ctrl+Shift+` - New Terminal
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === '`') {
        e.preventDefault();
        createNewTerminal();
      }
      // Ctrl+Shift+5 - Split Terminal
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === '5') {
        e.preventDefault();
        createSplitTerminal();
      }
      // Ctrl+Shift+E - Explorer
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'E') {
        e.preventDefault();
        setActivePanel('explorer');
      }
      // Ctrl+Shift+F - Search
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'F') {
        e.preventDefault();
        setActivePanel('search');
        document.getElementById('search-input').focus();
      }
      // Escape - Close command palette
      if (e.key === 'Escape') {
        if (commandPaletteVisible) toggleCommandPalette();
        hideContextMenu();
      }
    });

    // IPC event listeners
    window.electronAPI.onFileOpened((data) => {
      const name = data.filePath.split(/[/\\]/).pop();
      createTab({ name, filePath: data.filePath, content: data.content });
    });

    window.electronAPI.onFolderOpened((data) => {
      state.currentFolder = data.folderPath;
      const treeEl = document.getElementById('file-tree');
      const emptyEl = document.getElementById('explorer-empty');
      treeEl.style.display = 'block';
      emptyEl.style.display = 'none';
      renderFileTree(data.tree, treeEl);
      updateTitleBar(state.tabs.find((t) => t.id === state.activeTabId) || null);
    });

    window.electronAPI.onFolderUpdated((data) => {
      const treeEl = document.getElementById('file-tree');
      renderFileTree(data.tree, treeEl);
    });

    window.electronAPI.onTerminalData((data) => {
      const terminal = state.terminals.find((t) => t.id === data.id);
      if (terminal && terminal.term) {
        terminal.term.write(data.data);
      }
    });

    window.electronAPI.onTerminalExit((data) => {
      const terminal = state.terminals.find((t) => t.id === data.id);
      if (terminal && terminal.term) {
        terminal.term.write(`\r\nProcess exited with code ${data.exitCode}\r\n`);
      }
    });

    window.electronAPI.onWindowStateChanged((data) => {
      const btn = document.getElementById('btn-maximize');
      if (data.maximized) {
        btn.innerHTML = '<svg width="10" height="10" viewBox="0 0 10 10"><rect x="2" y="0" width="8" height="8" stroke="currentColor" fill="none"/><rect x="0" y="2" width="8" height="8" stroke="currentColor" fill="var(--bg-secondary)"/></svg>';
      } else {
        btn.innerHTML = '<svg width="10" height="10" viewBox="0 0 10 10"><rect x="0.5" y="0.5" width="9" height="9" stroke="currentColor" fill="none"/></svg>';
      }
    });

    // Menu events
    window.electronAPI.onMenuNewFile(() => createTab({ name: 'Untitled' }));
    window.electronAPI.onMenuSave(() => saveCurrentFile());
    window.electronAPI.onMenuSaveAs(() => {
      const tab = state.tabs.find((t) => t.id === state.activeTabId);
      if (tab) saveFileAs(tab);
    });
    window.electronAPI.onMenuSaveAll(() => saveAllFiles());
    window.electronAPI.onMenuToggleAutosave((checked) => {
      state.settings.autoSave = checked;
      document.getElementById('setting-auto-save').checked = checked;
    });
    window.electronAPI.onMenuFind(() => {
      if (state.currentEditor) {
        state.currentEditor.getAction('actions.find').run();
      }
    });
    window.electronAPI.onMenuReplace(() => {
      if (state.currentEditor) {
        state.currentEditor.getAction('editor.action.startFindReplaceAction').run();
      }
    });
    window.electronAPI.onMenuFindInFiles(() => {
      setActivePanel('search');
      document.getElementById('search-input').focus();
    });
    window.electronAPI.onMenuCommandPalette(() => toggleCommandPalette());
    window.electronAPI.onMenuToggleSidebar((panel) => setActivePanel(panel));
    window.electronAPI.onMenuToggleSidebarVisibility(() => toggleSidebarVisibility());
    window.electronAPI.onMenuToggleTerminal(() => toggleBottomPanel());
    window.electronAPI.onMenuNewTerminal(() => createNewTerminal());
    window.electronAPI.onMenuClearTerminal(() => {
      const terminal = state.terminals.find((t) => t.id === state.activeTerminalId);
      if (terminal && terminal.term) {
        terminal.term.clear();
      }
    });
    window.electronAPI.onMenuZoomIn(() => adjustZoom(1));
    window.electronAPI.onMenuZoomOut(() => adjustZoom(-1));
    window.electronAPI.onMenuZoomReset(() => resetZoom());

    // Resize observer for terminal
    let resizeTimeout;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => fitAllTerminals(), 100);
    });
  }

  // ---- Load xterm.js ----
  function getXtermPath() {
    const isPackaged = !location.protocol.startsWith('file') || location.pathname.includes('app.asar');
    if (isPackaged) {
      return '../../xterm';
    }
    return '../node_modules/xterm';
  }

  function getXtermFitPath() {
    const isPackaged = !location.protocol.startsWith('file') || location.pathname.includes('app.asar');
    if (isPackaged) {
      return '../../xterm-addon-fit';
    }
    return '../node_modules/xterm-addon-fit';
  }

  function loadXterm() {
    const xtermBase = getXtermPath();
    const fitBase = getXtermFitPath();

    const xtermCSS = document.createElement('link');
    xtermCSS.rel = 'stylesheet';
    xtermCSS.href = xtermBase + '/css/xterm.css';
    document.head.appendChild(xtermCSS);

    const xtermScript = document.createElement('script');
    xtermScript.src = xtermBase + '/lib/xterm.js';
    xtermScript.onload = () => {
      const fitScript = document.createElement('script');
      fitScript.src = fitBase + '/lib/xterm-addon-fit.js';
      document.head.appendChild(fitScript);
    };
    document.head.appendChild(xtermScript);
  }

  // ---- Initialize ----
  function init() {
    loadXterm();
    initMonaco();
    initEventListeners();
    initSettings();
    initResizeHandlers();
  }

  // Start the app
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

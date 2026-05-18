# VSCodemy

A full-featured Visual Studio Code clone built with Electron, Monaco Editor, and xterm.js.

## Features

- **Monaco Editor** - Full code editing with syntax highlighting for 30+ languages
- **Integrated Terminal** - Built-in terminal with PTY support via node-pty
- **File Explorer** - Browse, create, rename, and delete files and folders
- **Multi-Tab Editing** - Open multiple files with tab management
- **Search Across Files** - Full-text search with regex, case-sensitive, and whole-word options
- **Command Palette** - Quick access to all commands (Ctrl+Shift+P)
- **Custom Title Bar** - Native-looking title bar with window controls
- **Themes** - Dark, Light, and High Contrast themes
- **Settings** - Configurable font size, font family, tab size, word wrap, minimap, and more
- **Context Menus** - Right-click context menus in the file explorer
- **Auto Save** - Optional automatic file saving
- **File Watching** - Real-time file tree updates via chokidar
- **Cross-Platform** - Windows, macOS, and Linux support
- **Keyboard Shortcuts** - VS Code-compatible keyboard shortcuts

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+N` | New File |
| `Ctrl+O` | Open File |
| `Ctrl+S` | Save |
| `Ctrl+Shift+S` | Save As |
| `Ctrl+W` | Close Tab |
| `Ctrl+Shift+P` | Command Palette |
| `Ctrl+B` | Toggle Sidebar |
| `` Ctrl+` `` | Toggle Terminal |
| `Ctrl+Shift+E` | Explorer |
| `Ctrl+Shift+F` | Search |
| `Ctrl+Shift+G` | Source Control |
| `Ctrl+Shift+X` | Extensions |
| `Ctrl+=` | Zoom In |
| `Ctrl+-` | Zoom Out |
| `Ctrl+0` | Reset Zoom |
| `F11` | Toggle Full Screen |

## Development

### Prerequisites

- [Node.js](https://nodejs.org/) >= 18.x
- npm >= 9.x

### Setup

```bash
# Clone the repository
git clone https://github.com/nanthakumar895/vscodemy.git
cd vscodemy

# Install dependencies
npm install

# Start the application
npm start

# Start in development mode
npm run dev
```

### Building

```bash
# Build for current platform
npm run build

# Build for specific platforms
npm run build:win     # Windows (NSIS installer + portable)
npm run build:mac     # macOS (DMG)
npm run build:linux   # Linux (AppImage + deb)
```

### Releasing

To create a release, push a version tag:

```bash
git tag v1.0.0
git push origin v1.0.0
```

This triggers the GitHub Actions workflow that builds for all platforms and creates a GitHub Release with the installers attached.

You can also trigger a release manually via the GitHub Actions "workflow_dispatch" trigger.

## Architecture

```
vscodemy/
├── src/
│   ├── main/
│   │   ├── main.js          # Electron main process
│   │   └── preload.js       # Preload script (context bridge)
│   └── renderer/
│       ├── index.html        # Main HTML
│       ├── css/
│       │   ├── main.css      # Base styles and CSS variables
│       │   ├── titlebar.css  # Title bar styles
│       │   ├── sidebar.css   # Sidebar and activity bar
│       │   ├── editor.css    # Editor and tabs
│       │   ├── terminal.css  # Terminal panel
│       │   ├── statusbar.css # Status bar
│       │   ├── command-palette.css
│       │   └── icons.css     # File type icon colors
│       └── js/
│           └── app.js        # Main renderer application
├── build/
│   └── icon.png              # Application icon
├── .github/
│   └── workflows/
│       ├── ci.yml            # CI workflow (lint + build)
│       └── build-and-release.yml  # Release workflow
├── package.json
└── README.md
```

## Tech Stack

- **[Electron](https://www.electronjs.org/)** - Cross-platform desktop framework
- **[Monaco Editor](https://microsoft.github.io/monaco-editor/)** - Code editor (same as VS Code)
- **[xterm.js](https://xtermjs.org/)** - Terminal emulator
- **[node-pty](https://github.com/microsoft/node-pty)** - Native PTY for terminal
- **[chokidar](https://github.com/paulmillr/chokidar)** - File watching
- **[electron-builder](https://www.electron.build/)** - Build and package

## License

MIT License - see [LICENSE](LICENSE) for details.

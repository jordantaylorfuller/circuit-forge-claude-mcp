/**
 * Electron Main Process
 *
 * Handles app lifecycle, window creation, and E2E mode detection.
 *
 * @license MIT
 */

import { app, BrowserWindow, ipcMain } from 'electron'
import path from 'path'

// E2E Mode Detection
// Check environment variable in main process
const IS_E2E_MODE =
  process.env.E2E_MODE === 'true' || process.env.NODE_ENV === 'development'

console.log('[Main] E2E Mode:', IS_E2E_MODE, '| E2E_MODE env:', process.env.E2E_MODE)

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  // Load the app
  // In development with Vite, use the dev server URL
  // This is set by Electron Forge's Vite plugin
  if (process.env.MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.MAIN_WINDOW_VITE_DEV_SERVER_URL)
  } else {
    // In production, load from the built files
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${process.env.MAIN_WINDOW_VITE_NAME}/index.html`)
    )
  }

  // Auto-set localStorage for E2E mode
  // This enables the dev login button in the renderer
  if (IS_E2E_MODE) {
    let hasSetE2EFlag = false

    mainWindow.webContents.on('did-finish-load', () => {
      if (!hasSetE2EFlag && mainWindow) {
        hasSetE2EFlag = true

        mainWindow.webContents
          .executeJavaScript(
            `
            if (localStorage.getItem('e2e_mode') !== 'true') {
              console.log('[Main->Renderer] Setting e2e_mode localStorage flag');
              localStorage.setItem('e2e_mode', 'true');
              window.location.reload();
            }
          `
          )
          .catch((err) => console.error('[Main] Failed to set e2e_mode:', err))
      }
    })
  }

  // Open DevTools in development
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools()
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// IPC Handlers
ipcMain.handle('is-e2e-mode', () => {
  return IS_E2E_MODE
})

ipcMain.handle('get-api-url', () => {
  return process.env.BACKEND_URL || 'http://127.0.0.1:8081'
})

// App lifecycle
app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

/**
 * Electron Preload Script
 *
 * Exposes safe IPC methods to the renderer process.
 * Runs in an isolated context with access to both Node.js and DOM APIs.
 *
 * @license MIT
 */

import { contextBridge, ipcRenderer } from 'electron'

console.log('[Preload] Script starting...')

// E2E Mode Detection
// IMPORTANT: Use bracket notation to prevent Vite from transforming process.env at build time
// This ensures runtime access to environment variables
const nodeProcess = process
const envVars = nodeProcess['env']
const isE2EMode =
  envVars['E2E_MODE'] === 'true' || envVars['NODE_ENV'] === 'development'

console.log('[Preload] E2E Mode:', isE2EMode, '| E2E_MODE env:', envVars['E2E_MODE'])

// Expose protected methods to the renderer
contextBridge.exposeInMainWorld('electronAPI', {
  /**
   * Check if running in E2E testing mode (sync check from preload env)
   */
  isE2EMode: (): boolean => {
    return isE2EMode
  },

  /**
   * Check if running in E2E testing mode (async check from main process)
   * More reliable than sync check as it queries the main process directly
   */
  isE2EModeAsync: (): Promise<boolean> => {
    return ipcRenderer.invoke('is-e2e-mode')
  },

  /**
   * Get the base URL for the backend API
   */
  getApiUrl: (): Promise<string> => {
    return ipcRenderer.invoke('get-api-url')
  },
})

console.log('[Preload] electronAPI exposed to window')

// Type definitions for TypeScript
export interface ElectronAPI {
  isE2EMode: () => boolean
  isE2EModeAsync: () => Promise<boolean>
  getApiUrl: () => Promise<string>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}

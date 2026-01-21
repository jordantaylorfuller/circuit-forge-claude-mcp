/**
 * E2E Test Utilities for Electron Forge Apps
 *
 * Provides helper functions for launching the app, waiting for backend,
 * and performing common test operations like dev login.
 *
 * @license MIT
 */

import { _electron as electron, ElectronApplication, Page } from '@playwright/test'

// Configuration - override via environment variables
const BACKEND_URL = process.env.BACKEND_URL || 'http://127.0.0.1:8081'
const VITE_DEV_URL = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5175'
const BACKEND_TIMEOUT = parseInt(process.env.BACKEND_TIMEOUT || '30000')
const APP_LAUNCH_TIMEOUT = parseInt(process.env.APP_LAUNCH_TIMEOUT || '60000')

/**
 * Launch the Electron app with E2E mode enabled and debug port configured.
 * Use this when you need to connect external debuggers.
 */
export async function launchAppWithDebugger(
  debugPort: number = 9223
): Promise<ElectronApplication> {
  return electron.launch({
    args: ['.', `--remote-debugging-port=${debugPort}`],
    env: {
      ...process.env,
      NODE_ENV: 'development',
      E2E_MODE: 'true',
    },
    timeout: APP_LAUNCH_TIMEOUT,
  })
}

/**
 * Launch the Electron app in standard E2E mode.
 *
 * IMPORTANT: For Electron Forge apps with Vite, we need to set the
 * MAIN_WINDOW_VITE_DEV_SERVER_URL that Forge normally provides.
 * This requires the Vite dev server to be running.
 */
export async function launchApp(): Promise<ElectronApplication> {
  return electron.launch({
    args: ['.'],
    env: {
      ...process.env,
      NODE_ENV: 'development',
      E2E_MODE: 'true',
      // Electron Forge Vite plugin environment variables
      MAIN_WINDOW_VITE_DEV_SERVER_URL: VITE_DEV_URL,
      MAIN_WINDOW_VITE_NAME: 'main_window',
    },
    timeout: APP_LAUNCH_TIMEOUT,
  })
}

/**
 * Wait for the backend to be ready by polling the health endpoint.
 * Runs fetch inside the page context.
 */
export async function waitForBackendReady(
  page: Page,
  timeout: number = BACKEND_TIMEOUT
): Promise<void> {
  const startTime = Date.now()

  while (Date.now() - startTime < timeout) {
    try {
      const isReady = await page.evaluate(async (url) => {
        try {
          const res = await fetch(`${url}/api/health`)
          return res.ok
        } catch {
          return false
        }
      }, BACKEND_URL)

      if (isReady) {
        return
      }
    } catch {
      // Ignore errors, keep polling
    }

    await page.waitForTimeout(500)
  }

  throw new Error(`Backend did not become ready within ${timeout}ms`)
}

/**
 * Wait for backend using direct fetch (outside of page context).
 * Useful in global setup before any page is available.
 */
export async function waitForBackendReadyDirect(
  timeout: number = BACKEND_TIMEOUT
): Promise<void> {
  const startTime = Date.now()

  while (Date.now() - startTime < timeout) {
    try {
      const response = await fetch(`${BACKEND_URL}/api/health`, {
        signal: AbortSignal.timeout(2000),
      })

      if (response.ok) {
        return
      }
    } catch {
      // Ignore errors, keep polling
    }

    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  throw new Error(`Backend did not become ready within ${timeout}ms`)
}

/**
 * Perform dev login via the UI button.
 * Expects to be on the SignIn page with E2E mode enabled.
 */
export async function devLoginViaUI(page: Page): Promise<void> {
  // Wait for the dev login button to be visible
  const devLoginBtn = page.locator('[data-testid="dev-login-btn"]')
  await devLoginBtn.waitFor({ state: 'visible', timeout: 10000 })

  // Click the dev login button
  await devLoginBtn.click()

  // Wait for navigation to dashboard
  await page.waitForFunction(
    () => {
      const url = window.location.hash || window.location.pathname
      return url.includes('dashboard')
    },
    { timeout: 15000 }
  )
}

/**
 * Perform dev login via direct API call.
 * Faster than UI login, useful when you don't need to test the login flow.
 */
export async function devLoginDirect(page: Page): Promise<boolean> {
  const result = await page.evaluate(async (url) => {
    try {
      const response = await fetch(`${url}/api/auth/dev-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })

      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` }
      }

      return response.json()
    } catch (error) {
      return { success: false, error: String(error) }
    }
  }, BACKEND_URL)

  return result?.success === true
}

/**
 * Check if user is authenticated by querying auth status endpoint.
 */
export async function isAuthenticated(page: Page): Promise<boolean> {
  const result = await page.evaluate(async (url) => {
    try {
      const response = await fetch(`${url}/api/auth/status`)

      if (!response.ok) {
        return false
      }

      const data = await response.json()
      return data?.authenticated === true
    } catch {
      return false
    }
  }, BACKEND_URL)

  return result
}

/**
 * Logout via API.
 */
export async function logout(page: Page): Promise<void> {
  await page.evaluate(async (url) => {
    await fetch(`${url}/api/auth/logout`, { method: 'POST' })
  }, BACKEND_URL)
}

/**
 * Wait for the React app to be fully mounted.
 */
export async function waitForAppReady(page: Page): Promise<void> {
  // Wait for React root to be present
  await page.waitForSelector('#root', { timeout: 15000 })

  // Wait for content to be rendered inside root
  await page.waitForFunction(
    () => {
      const root = document.getElementById('root')
      return root && root.children.length > 0
    },
    { timeout: 15000 }
  )
}

/**
 * Get the current route (handles hash-based routing).
 */
export async function getCurrentRoute(page: Page): Promise<string> {
  return page.evaluate(() => {
    const hash = window.location.hash
    if (hash) {
      // Remove leading # and extract path before any query params
      return hash.replace(/^#\/?/, '').split('?')[0]
    }
    return window.location.pathname
  })
}

/**
 * Navigate to a route (handles hash-based routing).
 */
export async function navigateTo(page: Page, route: string): Promise<void> {
  await page.evaluate((r) => {
    window.location.hash = `#/${r.replace(/^\//, '')}`
  }, route)

  await page.waitForTimeout(500)
}

/**
 * Take a screenshot with a descriptive name.
 */
export async function takeScreenshot(page: Page, name: string): Promise<void> {
  await page.screenshot({
    path: `test-results/screenshots/${name}-${Date.now()}.png`,
    fullPage: true,
  })
}

/**
 * Set localStorage value in the Electron renderer.
 */
export async function setLocalStorage(
  page: Page,
  key: string,
  value: string
): Promise<void> {
  await page.evaluate(
    ({ k, v }) => {
      localStorage.setItem(k, v)
    },
    { k: key, v: value }
  )
}

/**
 * Get localStorage value from the Electron renderer.
 */
export async function getLocalStorage(
  page: Page,
  key: string
): Promise<string | null> {
  return page.evaluate((k) => localStorage.getItem(k), key)
}

/**
 * Clear all localStorage.
 */
export async function clearLocalStorage(page: Page): Promise<void> {
  await page.evaluate(() => localStorage.clear())
}

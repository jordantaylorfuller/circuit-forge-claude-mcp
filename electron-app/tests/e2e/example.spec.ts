/**
 * Example E2E Test Suite
 *
 * Demonstrates patterns for testing Electron Forge apps with Playwright.
 *
 * @license MIT
 */

import { test, expect, ElectronApplication, Page } from '@playwright/test'
import {
  launchApp,
  waitForAppReady,
  waitForBackendReady,
  devLoginDirect,
  devLoginViaUI,
  isAuthenticated,
  logout,
  getCurrentRoute,
  navigateTo,
} from './utils/electron-helpers'

let electronApp: ElectronApplication
let page: Page

test.describe('Authentication Flow', () => {
  test.beforeAll(async () => {
    electronApp = await launchApp()
    page = await electronApp.firstWindow()

    // Wait for app to be ready
    await waitForAppReady(page)
    await waitForBackendReady(page)
  })

  test.afterAll(async () => {
    await electronApp.close()
  })

  test('should show sign-in page initially', async () => {
    const route = await getCurrentRoute(page)
    expect(route).toContain('signin')
  })

  test('should have dev login button visible in E2E mode', async () => {
    const devLoginBtn = page.locator('[data-testid="dev-login-btn"]')
    await expect(devLoginBtn).toBeVisible({ timeout: 10000 })
  })

  test('should login via dev endpoint', async () => {
    const success = await devLoginDirect(page)
    expect(success).toBe(true)

    const authenticated = await isAuthenticated(page)
    expect(authenticated).toBe(true)
  })

  test('should logout successfully', async () => {
    await logout(page)

    const authenticated = await isAuthenticated(page)
    expect(authenticated).toBe(false)
  })

  test('should login via UI button', async () => {
    await navigateTo(page, 'signin')
    await devLoginViaUI(page)

    const route = await getCurrentRoute(page)
    expect(route).toContain('dashboard')
  })
})

test.describe('Navigation', () => {
  test.beforeAll(async () => {
    electronApp = await launchApp()
    page = await electronApp.firstWindow()

    await waitForAppReady(page)
    await waitForBackendReady(page)

    // Login for navigation tests
    await devLoginDirect(page)
  })

  test.afterAll(async () => {
    await electronApp.close()
  })

  test('should navigate to dashboard', async () => {
    await navigateTo(page, 'dashboard')
    const route = await getCurrentRoute(page)
    expect(route).toContain('dashboard')
  })

  test('should navigate to settings', async () => {
    await navigateTo(page, 'settings')
    const route = await getCurrentRoute(page)
    expect(route).toContain('settings')
  })
})

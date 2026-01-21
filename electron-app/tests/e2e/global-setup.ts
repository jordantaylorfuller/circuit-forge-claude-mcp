/**
 * Global Setup for E2E Tests
 *
 * Performs pre-test checks like backend health verification.
 * Runs once before all tests.
 *
 * @license MIT
 */

export default async function globalSetup() {
  console.log('[E2E Global Setup] Starting...')

  const backendUrl = process.env.BACKEND_URL || 'http://127.0.0.1:8081'

  // Check if backend is available
  try {
    const response = await fetch(`${backendUrl}/api/health`, {
      signal: AbortSignal.timeout(5000),
    })

    if (response.ok) {
      console.log('[E2E Global Setup] Backend is available')
    } else {
      console.warn(
        '[E2E Global Setup] Backend returned non-OK status, tests may need to wait for it'
      )
    }
  } catch (error) {
    console.warn(
      '[E2E Global Setup] Backend not immediately available, tests will wait for it'
    )
  }

  // Verify E2E_MODE is set
  if (process.env.E2E_MODE !== 'true') {
    console.warn('[E2E Global Setup] E2E_MODE not set - dev login will not work!')
    console.warn(
      '[E2E Global Setup] Set E2E_MODE=true when running the backend for E2E tests'
    )
  } else {
    console.log('[E2E Global Setup] E2E_MODE is enabled')
  }

  console.log('[E2E Global Setup] Complete')
}

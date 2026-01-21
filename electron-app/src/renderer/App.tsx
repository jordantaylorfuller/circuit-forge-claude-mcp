/**
 * Example React App with E2E Mode Dev Login
 *
 * Demonstrates the pattern for showing a dev login button
 * when running in E2E testing mode.
 *
 * @license MIT
 */

import { useState, useEffect } from 'react'

const BACKEND_URL = 'http://127.0.0.1:8081'

function App() {
  const [isE2EMode, setIsE2EMode] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [user, setUser] = useState<{ email: string; name: string } | null>(null)
  const [loading, setLoading] = useState(true)

  // Check E2E mode on mount
  useEffect(() => {
    const checkE2EMode = () => {
      // Check multiple sources for E2E mode
      const fromLocalStorage = localStorage.getItem('e2e_mode') === 'true'
      const fromElectronAPI = window.electronAPI?.isE2EMode?.() ?? false
      const fromURLParams = new URLSearchParams(window.location.search).get('e2e') === 'true'

      const e2eMode = fromLocalStorage || fromElectronAPI || fromURLParams
      setIsE2EMode(e2eMode)

      console.log('[App] E2E Mode check:', {
        fromLocalStorage,
        fromElectronAPI,
        fromURLParams,
        result: e2eMode,
      })
    }

    checkE2EMode()
  }, [])

  // Check auth status on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch(`${BACKEND_URL}/api/auth/status`)
        const data = await response.json()

        setIsAuthenticated(data.authenticated)
        setUser(data.user)
      } catch (error) {
        console.error('Failed to check auth status:', error)
      } finally {
        setLoading(false)
      }
    }

    checkAuth()
  }, [])

  // Dev login handler
  const handleDevLogin = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/dev-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })

      const data = await response.json()

      if (data.success) {
        setIsAuthenticated(true)
        setUser(data.user)
      } else {
        console.error('Dev login failed:', data.error)
      }
    } catch (error) {
      console.error('Dev login error:', error)
    }
  }

  // Logout handler
  const handleLogout = async () => {
    try {
      await fetch(`${BACKEND_URL}/api/auth/logout`, { method: 'POST' })
      setIsAuthenticated(false)
      setUser(null)
    } catch (error) {
      console.error('Logout error:', error)
    }
  }

  if (loading) {
    return (
      <div style={styles.container}>
        <p>Loading...</p>
      </div>
    )
  }

  if (isAuthenticated && user) {
    return (
      <div style={styles.container}>
        <h1>Dashboard</h1>
        <p>Welcome, {user.name}!</p>
        <p>Email: {user.email}</p>
        <button onClick={handleLogout} style={styles.button}>
          Logout
        </button>
      </div>
    )
  }

  return (
    <div style={styles.container}>
      <h1>Sign In</h1>
      <p>Please sign in to continue.</p>

      <button style={styles.button}>Sign in with Google</button>

      {/* Dev login button - only visible in E2E mode */}
      {isE2EMode && (
        <button
          data-testid="dev-login-btn"
          onClick={handleDevLogin}
          style={styles.devButton}
        >
          dev
        </button>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    fontFamily: 'system-ui, sans-serif',
    position: 'relative',
  },
  button: {
    padding: '12px 24px',
    fontSize: '16px',
    cursor: 'pointer',
    marginTop: '16px',
  },
  devButton: {
    position: 'fixed',
    bottom: '16px',
    right: '16px',
    padding: '4px 8px',
    fontSize: '12px',
    opacity: 0.5,
    cursor: 'pointer',
    background: '#333',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
  },
}

export default App

# Architecture

This document explains the architecture of the Circuit Forge Claude MCP template.

## Overview

The template orchestrates multiple services to create a complete E2E testing environment:

```
┌─────────────────────────────────────────────────────────────────────┐
│                    Claude Code / Skill System                        │
│  /run-dev skill orchestrates all services via Circuit MCP           │
└────────────────────────────┬────────────────────────────────────────┘
                             │
           ┌─────────────────┼─────────────────┐
           │                 │                 │
           ▼                 ▼                 ▼
┌──────────────────┐  ┌─────────────┐  ┌──────────────────┐
│  Python Backend  │  │  Vite Dev   │  │  Electron App    │
│  (FastAPI)       │  │  Server     │  │  (Forge + Vite)  │
│                  │  │             │  │                  │
│  Port: 8081      │  │  Port: 5175 │  │  Debug: 9223     │
│  /api/health     │  │  HMR        │  │  CDP Protocol    │
│  /api/auth/*     │  │  React      │  │                  │
└──────────────────┘  └──────┬──────┘  └────────┬─────────┘
                             │                  │
                             └────────┬─────────┘
                                      │
                             ┌────────▼─────────┐
                             │  Playwright      │
                             │  Test Runner     │
                             │                  │
                             │  Connects via    │
                             │  _electron API   │
                             └──────────────────┘
```

## Component Details

### 1. Python Backend (FastAPI)

**Purpose**: Provides API endpoints for the Electron app and E2E test authentication bypass.

**Key Endpoints**:
- `GET /api/health` - Health check for service readiness
- `POST /api/auth/dev-login` - E2E mode authentication bypass
- `GET /api/auth/status` - Check authentication state
- `POST /api/auth/logout` - Clear session

**E2E Mode Gate**:
```python
if os.getenv("E2E_MODE") != "true":
    raise HTTPException(403, "Dev login only available in E2E mode")
```

### 2. Vite Dev Server

**Purpose**: Serves the React renderer with hot module replacement.

**Configuration**:
- Port 5175 (separate from default 5173 to allow parallel dev/test)
- React plugin for JSX/TSX support
- Outputs to `.vite/renderer/main_window/`

**Electron Forge Integration**:
The Forge Vite plugin sets `MAIN_WINDOW_VITE_DEV_SERVER_URL` environment variable, which the main process uses to load the renderer.

### 3. Electron Main Process

**Purpose**: Window management, IPC handlers, E2E mode detection.

**E2E Mode Detection**:
```typescript
const IS_E2E_MODE = process.env.E2E_MODE === 'true'

// Auto-inject localStorage flag for renderer
if (IS_E2E_MODE) {
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow?.webContents.executeJavaScript(`
      localStorage.setItem('e2e_mode', 'true');
    `)
  })
}
```

**IPC Handlers**:
- `is-e2e-mode` - Returns E2E mode status
- `get-api-url` - Returns backend URL

### 4. Electron Preload Script

**Purpose**: Exposes safe IPC methods to renderer.

**Critical Pattern** - Vite env var access:
```typescript
// WRONG: Vite replaces this at build time
const isE2E = process.env.E2E_MODE === 'true'

// CORRECT: Runtime access via bracket notation
const envVars = process['env']
const isE2E = envVars['E2E_MODE'] === 'true'
```

### 5. React Renderer

**Purpose**: Frontend UI with E2E mode-aware dev login button.

**E2E Mode Sources** (checked in order):
1. `localStorage.getItem('e2e_mode')`
2. `window.electronAPI.isE2EMode()`
3. URL parameter `?e2e=true`

### 6. Playwright Tests

**Purpose**: E2E tests connecting to Electron via CDP.

**Connection Method**:
```typescript
import { _electron as electron } from '@playwright/test'

const app = await electron.launch({
  args: ['.'],
  env: {
    E2E_MODE: 'true',
    MAIN_WINDOW_VITE_DEV_SERVER_URL: 'http://localhost:5175',
  },
})
```

### 7. Circuit MCP Integration

**Purpose**: AI-driven Electron automation via Claude Code.

**Key Tools**:
- `app_launch` - Start Electron with custom env
- `evaluate` - Execute JS in renderer
- `screenshot` - Capture app state
- `click`, `type` - UI interaction

## Data Flow

### Authentication Flow (E2E Mode)

```
1. User clicks "dev" button in UI
   │
2. Frontend calls POST /api/auth/dev-login
   │
3. Backend checks E2E_MODE env var
   │
4. Backend returns test user credentials
   │
5. Frontend stores auth state
   │
6. User sees dashboard
```

### Playwright Test Flow

```
1. Test calls launchApp()
   │
2. Playwright spawns Electron process
   │
3. Electron loads Vite dev server URL
   │
4. Test calls waitForBackendReady()
   │
5. Test calls devLoginDirect()
   │
6. Test interacts with authenticated app
```

### Claude Code /run-dev Flow

```
1. Skill kills existing processes
   │
2. Skill starts backend with E2E_MODE=true
   │
3. Skill starts Vite dev server
   │
4. Skill calls Circuit MCP app_launch
   │
5. Skill calls Circuit MCP evaluate to set localStorage
   │
6. User has running E2E environment
```

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `E2E_MODE` | `false` | Enables dev login endpoint |
| `BACKEND_URL` | `http://127.0.0.1:8081` | Backend API URL |
| `VITE_DEV_SERVER_URL` | `http://localhost:5175` | Vite dev server |
| `DEBUG_PORT` | `9223` | Electron remote debugging port |

### Ports

| Service | Port | Configurable |
|---------|------|--------------|
| Backend | 8081 | Yes |
| Vite | 5175 | Yes |
| Debugger | 9223 | Yes |

## Security Considerations

1. **Dev login is gated** - Only works when `E2E_MODE=true`
2. **Not for production** - E2E mode should never be enabled in production
3. **Session isolation** - E2E sessions use separate identifiers
4. **No real credentials** - Test user has no access to real resources

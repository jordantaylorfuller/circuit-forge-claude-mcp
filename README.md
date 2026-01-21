# circuit-forge-claude-mcp

A comprehensive template for E2E testing Electron Forge applications using Circuit MCP, Playwright, and Claude Code skills.

> **Disclaimer**: This is a community project and is not officially affiliated with Anthropic, Snowfort, or Electron Forge.

## Overview

This template provides a production-tested pattern for:

- **Circuit MCP Integration** - AI-driven Electron app automation via Claude Code
- **Playwright E2E Testing** - Robust test suite connecting to Electron via CDP
- **Multi-Service Orchestration** - Coordinate backend, Vite dev server, and Electron
- **Claude Code Skills** - Reusable `/run-dev` skill for environment setup
- **E2E Mode Authentication Bypass** - Dev login endpoint for deterministic testing

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                 Claude Code + Circuit MCP                   │
│  /run-dev skill orchestrates all services                   │
└────────────────────┬────────────────────────────────────────┘
                     │
        ┌────────────┴──────────────┐
        │                           │
        ▼                           ▼
┌──────────────────────────┐  ┌──────────────────────┐
│  Electron App Instance   │  │  Python Backend      │
│                          │  │  (FastAPI)           │
│  - Main process          │  │                      │
│  - Renderer process      │  │  - port 8081         │
│  - Debug port: 9223      │  │  - /api/health       │
│  - E2E_MODE flag         │  │  - /api/auth/dev-login│
└──────────┬───────────────┘  └──────────────────────┘
           │
           ├─ Loads from ─┐
           │              │
           ▼              ▼
     ┌──────────────────────────────────┐
     │    Vite Dev Server (port 5175)   │
     │    - React renderer bundle       │
     │    - Hot module reload           │
     └──────────────────────────────────┘
```

## Quick Start

### Prerequisites

- Node.js 20+
- Python 3.11+ with Poetry
- Claude Code CLI with Circuit MCP configured

### 1. Configure Circuit MCP

Add to your `.mcp.json`:

```json
{
  "mcpServers": {
    "circuit-electron": {
      "command": "npx",
      "args": ["@snowfort/circuit-electron@latest"]
    }
  }
}
```

### 2. Install the Claude Code Skill

Copy `skills/run-dev/` to `~/.claude/skills/run-dev/`

### 3. Launch the Environment

In Claude Code, run:

```
/run-dev
```

This will:
1. Kill any existing instances
2. Start the Python backend with E2E_MODE
3. Start the Vite dev server
4. Launch Electron via Circuit MCP
5. Enable the dev login button

### 4. Run Tests

```bash
cd electron-app
E2E_MODE=true npm run test:e2e
```

## Service Ports

| Service | Port | URL |
|---------|------|-----|
| Backend API | 8081 | http://127.0.0.1:8081 |
| Vite Dev Server | 5175 | http://localhost:5175 |
| Electron Debugger | 9223 | http://localhost:9223 |

## Key Patterns

### E2E Mode Detection

The template uses multiple layers to detect E2E mode:

**Preload script** (`electron/preload.ts`):
```typescript
// Use bracket notation to prevent Vite from transforming process.env
const nodeProcess = process
const envVars = nodeProcess['env']
const isE2EMode = envVars['E2E_MODE'] === 'true'
```

**Main process** (`electron/main.ts`):
```typescript
const IS_E2E_MODE = process.env.E2E_MODE === 'true'

// Auto-set localStorage for renderer
if (IS_E2E_MODE) {
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow?.webContents.executeJavaScript(`
      localStorage.setItem('e2e_mode', 'true');
    `)
  })
}
```

**Frontend check**:
```typescript
const isE2E = localStorage.getItem('e2e_mode') === 'true'
           || window.electronAPI?.isE2EMode()
```

### Dev Login Endpoint

Backend provides authentication bypass for tests:

```python
@app.post("/api/auth/dev-login")
async def dev_login():
    if not os.getenv("E2E_MODE") == "true":
        raise HTTPException(403, "Dev login only available in E2E mode")

    return {
        "success": True,
        "user": {"email": "e2e@test.local", "name": "E2E Test User"}
    }
```

### Playwright Electron Connection

```typescript
import { _electron as electron } from '@playwright/test'

export async function launchApp(): Promise<ElectronApplication> {
  return electron.launch({
    args: ['.'],
    env: {
      NODE_ENV: 'development',
      E2E_MODE: 'true',
      MAIN_WINDOW_VITE_DEV_SERVER_URL: 'http://localhost:5175',
    },
    timeout: 60000,
  })
}
```

### Circuit MCP + Claude Code Skill

The `/run-dev` skill orchestrates the entire environment:

```markdown
## Step 5: Launch Electron via Circuit MCP

mcp__circuit-electron__app_launch({
  "app": "${PROJECT_PATH}/electron-app",
  "mode": "development",
  "startScript": "start:debug"
})

## Step 5.5: Enable E2E Mode in Frontend

mcp__circuit-electron__evaluate({
  "sessionId": "<session-id>",
  "script": "localStorage.setItem('e2e_mode', 'true'); window.location.reload();"
})
```

## Project Structure

```
circuit-forge-claude-mcp/
├── README.md
├── LICENSE
├── .mcp.json.example
├── electron-app/
│   ├── electron/
│   │   ├── main.ts              # E2E mode detection
│   │   └── preload.ts           # Bracket notation env access
│   ├── src/renderer/
│   │   └── App.tsx              # Example with dev login button
│   ├── tests/e2e/
│   │   ├── utils/
│   │   │   └── electron-helpers.ts
│   │   ├── global-setup.ts
│   │   └── example.spec.ts
│   ├── playwright.config.ts
│   ├── package.json
│   └── forge.config.ts
├── backend/
│   ├── main.py                  # FastAPI with dev-login
│   └── pyproject.toml
├── skills/
│   └── run-dev/
│       └── SKILL.md             # Claude Code skill
└── docs/
    ├── ARCHITECTURE.md
    └── TROUBLESHOOTING.md
```

## Troubleshooting

### Port 9223 Already in Use

```bash
lsof -ti:9223 | xargs kill -9
```

### E2E_MODE Not Detected in Preload

Vite transforms `process.env` at build time. Use bracket notation:

```typescript
// Wrong - Vite replaces this at build time
const isE2E = process.env.E2E_MODE === 'true'

// Correct - Runtime access
const envVars = process['env']
const isE2E = envVars['E2E_MODE'] === 'true'
```

### Multiple Electron Instances

The `/run-dev` skill kills existing instances, but manually:

```bash
pkill -9 -f "Electron"
pkill -f "electron-forge"
```

### Backend Not Ready

Tests poll the health endpoint. Increase timeout if needed:

```typescript
await waitForBackendReady(page, 60000) // 60 seconds
```

## Contributing

Contributions welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting PRs.

## License

MIT License - see [LICENSE](LICENSE)

## Acknowledgments

- [Snowfort Circuit MCP](https://github.com/snowfort-ai/circuit-mcp) - Electron automation primitives
- [Electron Forge](https://www.electronforge.io/) - Electron build tooling
- [Playwright](https://playwright.dev/) - E2E testing framework
- [Claude Code](https://claude.ai/code) - AI coding assistant

## Related Resources

- [Circuit MCP Documentation](https://github.com/snowfort-ai/circuit-mcp)
- [Playwright Electron Testing](https://playwright.dev/docs/api/class-electron)
- [Electron Forge + Vite](https://www.electronforge.io/config/plugins/vite)

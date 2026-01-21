---
name: run-dev
description: Launch full E2E dev environment with backend (E2E_MODE), Electron app, debugger port, and Playwright ready. Use for E2E testing or dev mode with auth bypass.
---

# Run Dev (E2E Mode)

Launches the complete development environment with E2E testing mode enabled.

## Step 1: Clear All Existing Instances

```bash
PROJECT_ROOT=$(git rev-parse --show-toplevel)

# Kill ALL Electron processes (force kill with -9)
pkill -9 -f "Electron" 2>/dev/null || true
pkill -9 -f "electron" 2>/dev/null || true
pkill -f "electron-forge" 2>/dev/null || true
pkill -f "uvicorn.*src.api.main" 2>/dev/null || true
pkill -f "vite.*5175" 2>/dev/null || true
pkill -f "node.*vite" 2>/dev/null || true

# Free port 9223 (Electron debugger)
lsof -ti:9223 | xargs kill -9 2>/dev/null || true

sleep 2
echo "Cleared existing instances"

# Verify port 9223 is free
lsof -i:9223 || echo "Port 9223 is free"
```

## Step 2: Start Backend

```bash
PROJECT_ROOT=$(git rev-parse --show-toplevel)
cd ${PROJECT_ROOT}
E2E_MODE=true poetry run python -m uvicorn src.api.main:app --host 127.0.0.1 --port 8081 --log-level warning &
echo "Backend starting..."

for i in {1..30}; do
  if curl -s http://127.0.0.1:8081/api/health > /dev/null 2>&1; then
    echo "Backend ready!"
    break
  fi
  sleep 0.5
done
curl -s http://127.0.0.1:8081/api/health
```

## Step 3: Start Vite Dev Server

```bash
PROJECT_ROOT=$(git rev-parse --show-toplevel)
cd ${PROJECT_ROOT}/electron-app/src/renderer
npx vite --port 5175 > /tmp/vite-dev.log 2>&1 &
echo "Vite starting..."

for i in {1..30}; do
  if curl -sI http://localhost:5175 > /dev/null 2>&1; then
    echo "Vite ready!"
    break
  fi
  sleep 0.5
done
```

## Step 4: Ensure Circuit MCP is Connected

Before launching Electron, verify Circuit MCP is available. Check if `mcp__circuit-electron__app_launch` tool exists in your available tools.

**If Circuit MCP tools are NOT available:**
1. Run the `/mcp` slash command to reconnect MCP servers
2. Wait for "Reconnected to circuit-electron" confirmation
3. Proceed to Step 5

**If Circuit MCP tools ARE available:**
Proceed directly to Step 5.

## Step 5: Launch Electron via Circuit MCP

Use the Circuit MCP `app_launch` tool to start Electron with debugger:

```
mcp__circuit-electron__app_launch({
  "app": "${PROJECT_ROOT}/electron-app",
  "mode": "development",
  "startScript": "start:debug"
})
```

Replace `${PROJECT_ROOT}` with the actual project path.

**If Circuit MCP reconnection fails:** Use the fallback Terminal method in the appendix.

## Step 5.5: Enable E2E Mode in Frontend

After Electron launches, set the e2e_mode localStorage flag to enable the dev login button:

```
mcp__circuit-electron__evaluate({
  "sessionId": "<session-id-from-step-5>",
  "script": "localStorage.setItem('e2e_mode', 'true'); window.location.reload();"
})
```

Wait for the page to reload, then the "dev" link will appear in the bottom-right corner of the sign-in page.

## Step 6: Verify All Connections

```bash
echo "=== Service Status ==="
echo "Backend (8081):"
curl -s http://127.0.0.1:8081/api/health
echo ""
echo "Vite (5175):"
curl -sI http://localhost:5175 | head -1
echo "Debugger (9223):"
curl -s http://localhost:9223/json/version 2>/dev/null | head -c 120 || echo "Waiting..."
echo ""
echo "Electron:"
pgrep -f "Electron" > /dev/null && echo "Running" || echo "Not running"
echo ""
echo "Dev Login:"
curl -s -X POST http://127.0.0.1:8081/api/auth/dev-login -H "Content-Type: application/json" | head -c 80
```

## Running Playwright Tests

With the environment running, Playwright connects to port 9223:

```bash
PROJECT_ROOT=$(git rev-parse --show-toplevel)
cd ${PROJECT_ROOT}/electron-app

E2E_MODE=true npm run test:e2e          # All tests
E2E_MODE=true npm run test:e2e:headed   # Visible browser
E2E_MODE=true npm run test:e2e:ui       # Playwright UI
```

## Kill Environment

```bash
pkill -f "Electron" 2>/dev/null || true
pkill -f "uvicorn.*src.api.main" 2>/dev/null || true
pkill -f "vite.*5175" 2>/dev/null || true
pkill -f "node.*vite" 2>/dev/null || true
echo "All services stopped"
```

---

## Service Ports

| Service | Port | URL |
|---------|------|-----|
| Backend API | 8081 | http://127.0.0.1:8081 |
| Vite Dev Server | 5175 | http://localhost:5175 |
| Electron Debugger | 9223 | http://localhost:9223 |

## E2E Mode Features

- **Dev Login Endpoint**: `POST /api/auth/dev-login`
- **Dev Login Button**: Small "dev" link in bottom-right corner of sign-in page (enabled via localStorage `e2e_mode=true`)
- **Test User**: `e2e@test.local` / "E2E Test User"
- **Debug Port**: 9223 for Chrome DevTools Protocol

---

## Appendix: Fallback Terminal Launch

If Circuit MCP is unavailable, launch Electron via Terminal:

```bash
PROJECT_ROOT=$(git rev-parse --show-toplevel)

cat > /tmp/run-electron-e2e.sh << SCRIPT
#!/bin/bash
echo -n -e "\033]0;app-e2e\007"
cd ${PROJECT_ROOT}/electron-app
E2E_MODE=true npm run start:debug
SCRIPT
chmod +x /tmp/run-electron-e2e.sh

cat > /tmp/e2e-monitor.sh << 'MONITOR'
#!/bin/bash
sleep 20
while pgrep -f "Electron" > /dev/null 2>&1; do sleep 2; done
pkill -f "uvicorn.*src.api.main" 2>/dev/null
pkill -f "vite.*5175" 2>/dev/null
osascript -e 'tell application "Terminal" to close (every window whose name contains "app-e2e")' 2>/dev/null
MONITOR
chmod +x /tmp/e2e-monitor.sh
nohup /tmp/e2e-monitor.sh > /dev/null 2>&1 &

open -a Terminal /tmp/run-electron-e2e.sh
sleep 1
osascript -e 'tell application "Terminal" to set miniaturized of front window to true'
```

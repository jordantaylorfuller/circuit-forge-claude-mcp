# Troubleshooting

Common issues and solutions for the Circuit Forge Claude MCP template.

## Port Conflicts

### Port 9223 Already in Use

**Symptom**: Electron fails to start with "address already in use" error.

**Solution**:
```bash
# Find and kill process on port 9223
lsof -ti:9223 | xargs kill -9
```

### Port 8081 Already in Use

**Symptom**: Backend fails to start.

**Solution**:
```bash
# Find and kill process on port 8081
lsof -ti:8081 | xargs kill -9

# Or find what's using it
lsof -i:8081
```

## E2E Mode Issues

### Dev Login Button Not Visible

**Symptom**: The "dev" button doesn't appear on the sign-in page.

**Causes & Solutions**:

1. **E2E_MODE not set in backend**
   ```bash
   E2E_MODE=true poetry run uvicorn backend.main:app --port 8081
   ```

2. **localStorage not set**
   ```javascript
   // In browser console or via Circuit MCP
   localStorage.setItem('e2e_mode', 'true')
   location.reload()
   ```

3. **Preload script not detecting E2E_MODE**
   - Check that preload uses bracket notation for env vars
   - Verify `start:debug` script includes `E2E_MODE=true`

### Dev Login Returns 403

**Symptom**: POST to `/api/auth/dev-login` returns 403 Forbidden.

**Cause**: Backend was started without `E2E_MODE=true`.

**Solution**: Restart backend with the environment variable:
```bash
E2E_MODE=true poetry run uvicorn backend.main:app --port 8081
```

## Vite Issues

### Renderer Shows Blank Page

**Symptom**: Electron window opens but shows nothing.

**Causes & Solutions**:

1. **Vite dev server not running**
   ```bash
   cd electron-app/src/renderer
   npx vite --port 5175
   ```

2. **Wrong VITE_DEV_SERVER_URL**
   ```bash
   # Check the URL in main process
   echo $MAIN_WINDOW_VITE_DEV_SERVER_URL
   ```

3. **Vite build error**
   ```bash
   # Check Vite logs
   cat /tmp/vite-dev.log
   ```

### process.env Undefined in Preload

**Symptom**: `process.env.E2E_MODE` is always `undefined` even when set.

**Cause**: Vite transforms `process.env` at build time.

**Solution**: Use bracket notation to prevent transformation:
```typescript
// Wrong
const isE2E = process.env.E2E_MODE === 'true'

// Correct
const nodeProcess = process
const envVars = nodeProcess['env']
const isE2E = envVars['E2E_MODE'] === 'true'
```

## Circuit MCP Issues

### Circuit MCP Tools Not Available

**Symptom**: `mcp__circuit-electron__*` tools don't appear in Claude Code.

**Solutions**:

1. **Reconnect MCP**
   ```
   /mcp
   ```

2. **Check .mcp.json configuration**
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

3. **Verify npx can run the package**
   ```bash
   npx @snowfort/circuit-electron@latest --help
   ```

### Session ID Invalid

**Symptom**: Circuit MCP operations fail with "invalid session" error.

**Cause**: Session was lost when MCP reconnected.

**Solution**: Re-launch the Electron app to get a new session:
```
mcp__circuit-electron__app_launch({...})
```

### App Launch Times Out

**Symptom**: `app_launch` hangs for 60 seconds then fails.

**Causes & Solutions**:

1. **Port 9223 in use**
   ```bash
   lsof -ti:9223 | xargs kill -9
   ```

2. **Vite dev server not running**
   - Start Vite before launching Electron

3. **Backend not running**
   - The app may be waiting for backend health check

## Playwright Issues

### Tests Timeout on App Launch

**Symptom**: `launchApp()` times out after 60 seconds.

**Solutions**:

1. **Increase timeout**
   ```typescript
   export async function launchApp(): Promise<ElectronApplication> {
     return electron.launch({
       // ...
       timeout: 120000, // 2 minutes
     })
   }
   ```

2. **Check Electron can start manually**
   ```bash
   cd electron-app
   npm run start:debug
   ```

### Tests Fail with "Backend not ready"

**Symptom**: `waitForBackendReady()` throws timeout error.

**Solutions**:

1. **Start backend before tests**
   ```bash
   E2E_MODE=true poetry run uvicorn backend.main:app --port 8081
   ```

2. **Increase timeout**
   ```typescript
   await waitForBackendReady(page, 60000) // 60 seconds
   ```

3. **Check backend health manually**
   ```bash
   curl http://127.0.0.1:8081/api/health
   ```

### Element Not Found

**Symptom**: `page.locator('[data-testid="dev-login-btn"]')` fails.

**Causes & Solutions**:

1. **E2E mode not enabled** - Button only renders in E2E mode
2. **Page not loaded** - Add `await waitForAppReady(page)`
3. **Wrong route** - Navigate to signin first

## Multiple Electron Instances

**Symptom**: Multiple Electron instances appear in dock.

**Solution**: Kill all instances before launching:
```bash
pkill -9 -f "Electron"
pkill -f "electron-forge"
```

The `/run-dev` skill does this automatically in Step 1.

## Backend Issues

### Backend Crashes on Startup

**Symptom**: Uvicorn exits immediately.

**Causes & Solutions**:

1. **Port in use**
   ```bash
   lsof -ti:8081 | xargs kill
   ```

2. **Missing dependencies**
   ```bash
   cd backend
   poetry install
   ```

3. **Python version mismatch**
   ```bash
   python --version  # Should be 3.11+
   ```

### CORS Errors

**Symptom**: Browser console shows CORS errors.

**Cause**: Backend CORS middleware not configured.

**Solution**: Verify CORS is enabled in `main.py`:
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

## Getting Help

1. Check the [Circuit MCP documentation](https://github.com/snowfort-ai/circuit-mcp)
2. Check the [Playwright Electron documentation](https://playwright.dev/docs/api/class-electron)
3. Check the [Electron Forge documentation](https://www.electronforge.io/)
4. Open an issue on this repository

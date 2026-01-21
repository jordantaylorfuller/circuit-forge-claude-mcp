"""
Minimal FastAPI Backend for E2E Testing

Provides health check and dev-login endpoints for E2E test authentication bypass.

License: MIT
"""

import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="E2E Backend", version="1.0.0")

# CORS for Electron app
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory session store (use Redis/DB in production)
sessions: dict[str, dict] = {}


class AuthStatus(BaseModel):
    authenticated: bool
    user: dict | None = None


class DevLoginResponse(BaseModel):
    success: bool
    user: dict | None = None
    error: str | None = None


@app.get("/api/health")
async def health_check():
    """Health check endpoint for service readiness."""
    return {
        "status": "healthy",
        "e2e_mode": os.getenv("E2E_MODE") == "true",
    }


@app.post("/api/auth/dev-login", response_model=DevLoginResponse)
async def dev_login():
    """
    Development login endpoint - bypasses OAuth for E2E testing.

    Only available when E2E_MODE=true environment variable is set.
    """
    if os.getenv("E2E_MODE") != "true":
        raise HTTPException(
            status_code=403,
            detail="Dev login is only available in E2E mode. Set E2E_MODE=true",
        )

    test_user = {
        "id": "e2e-test-user",
        "email": "e2e@test.local",
        "name": "E2E Test User",
    }

    # Store session
    sessions["e2e-session"] = test_user

    return DevLoginResponse(success=True, user=test_user)


@app.get("/api/auth/status", response_model=AuthStatus)
async def auth_status():
    """Check if user is authenticated."""
    if "e2e-session" in sessions:
        return AuthStatus(authenticated=True, user=sessions["e2e-session"])
    return AuthStatus(authenticated=False)


@app.post("/api/auth/logout")
async def logout():
    """Logout and clear session."""
    sessions.pop("e2e-session", None)
    return {"success": True}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8081)

# Contributing

Thank you for your interest in contributing to Circuit Forge Claude MCP!

## Getting Started

1. Fork the repository
2. Clone your fork
3. Create a feature branch

## Development Setup

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/circuit-forge-claude-mcp.git
cd circuit-forge-claude-mcp

# Install backend dependencies
cd backend
poetry install

# Install frontend dependencies
cd ../electron-app
npm install
```

## Running the Template

Use the `/run-dev` skill or manually:

```bash
# Terminal 1: Backend
cd backend
E2E_MODE=true poetry run uvicorn main:app --port 8081

# Terminal 2: Vite
cd electron-app/src/renderer
npx vite --port 5175

# Terminal 3: Electron
cd electron-app
npm run start:debug
```

## Running Tests

```bash
cd electron-app
E2E_MODE=true npm run test:e2e
```

## Pull Request Guidelines

1. **Create a branch** for your changes
2. **Write tests** for new functionality
3. **Update documentation** if needed
4. **Keep commits atomic** - one logical change per commit
5. **Write clear commit messages**

## Code Style

- TypeScript for Electron/React code
- Python with type hints for backend
- Use the existing patterns in the codebase

## Reporting Issues

When reporting issues, please include:

1. Description of the problem
2. Steps to reproduce
3. Expected behavior
4. Actual behavior
5. Environment details (OS, Node version, Python version)

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

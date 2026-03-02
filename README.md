# Bolt DB Viewer

A web UI for viewing and managing [Trivy](https://trivy.dev/) Bolt DB vulnerability data. Browse CVEs, packages, OS advisories, and more with search, filtering, and optional write support.

![Bolt DB Viewer](https://img.shields.io/badge/Go-1.23+-00ADD8?logo=go)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)

## Install (run from anywhere)

Build and install to `~/bin`:

```bash
./install.sh
```

Ensure `~/bin` is in your PATH. Then run from any directory:

```bash
bolt-viewer -d trivy.db -p 8091
```

For system-wide install (e.g. `/usr/local/bin`):

```bash
sudo ./install.sh /usr/local
```

---

## Quick Start

**One command to run everything** (builds frontend + backend, then starts the server):

```bash
./run.sh -d /path/to/trivy.db
```

If you have Trivy installed and have run a scan, the DB is usually in your cache:

```bash
# Linux
./run.sh -d ~/.cache/trivy/db/trivy.db

# macOS
./run.sh -d ~/Library/Caches/trivy/db/trivy.db
```

Or use the `TRIVY_DB` environment variable:

```bash
export TRIVY_DB=~/.cache/trivy/db/trivy.db
./run.sh
```

---

## Prerequisites

| Requirement | Version | Purpose |
|-------------|---------|---------|
| [Go](https://go.dev/dl/) | 1.23+ | Backend build & runtime |
| [Node.js](https://nodejs.org/) | 18+ (LTS) | Frontend build (npm) |
| Trivy DB file | — | A `trivy.db` file to browse |

### Installing Prerequisites

**Go**

```bash
# macOS (Homebrew)
brew install go

# Linux (apt)
sudo apt install golang-go

# Or download from https://go.dev/dl/
```

**Node.js**

```bash
# macOS (Homebrew)
brew install node

# Linux (NodeSource for LTS)
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs

# Or download from https://nodejs.org/
```

**Trivy DB**

If you don't have a `trivy.db` file yet:

```bash
# Install Trivy and download the vulnerability database
# macOS
brew install trivy

# Linux
curl -sfL https://raw.githubusercontent.com/aquasecurity/trivy/main/contrib/install.sh | sh -s -- -b /usr/local/bin

# Download DB only (creates trivy.db in cache)
trivy image --download-db-only
```

After that, the DB will be at:
- **Linux:** `~/.cache/trivy/db/trivy.db`
- **macOS:** `~/Library/Caches/trivy/db/trivy.db`

---

## Usage

### Run (read-only, default)

```bash
bolt-viewer -d trivy.db
# or
./run.sh -d /path/to/trivy.db
```

Open http://localhost:8050 in your browser.

### Run with custom port

```bash
bolt-viewer -d trivy.db -p 8091
```

### Run with write mode

Allows adding buckets and key-value pairs from the UI:

```bash
bolt-viewer -d trivy.db -w
```

### CLI flags

| Flag | Shorthand | Description |
|------|-----------|-------------|
| `--db` | `-d` | Path to Trivy Bolt DB file **(required)** |
| `--port` | `-p` | Port to listen on (default: 8050) |
| `--write` | `-w` | Enable write mode (add bucket, add key-value) |

### Environment variables

| Variable | Description |
|----------|-------------|
| `TRIVY_DB` | Default DB path when no `-d` is passed to `./run.sh` |

---

## Features

- **Search** — Search CVE IDs by exact match, regex, or word match (case sensitive/insensitive)
- **CVE Detail** — View vulnerability metadata, severity, description, references, and all OS/package occurrences
- **OS Filter** — Filter occurrences by selected platforms (preserved in URL)
- **Browse** — Navigate buckets → packages → CVE entries; supports flat and nested structures
- **Write Mode** — Add new buckets and key-value pairs (JSON values)
- **Dark/Light Theme** — Toggle with the sun/moon icon in the nav bar

---

## Development

```bash
# Terminal 1: Run Go backend
go run . -d /path/to/trivy.db -p 8050

# Terminal 2: Run frontend dev server (proxies /api to backend)
cd web && npm install && npm run dev
```

The dev server uses Vite's proxy to forward `/api/*` to the backend.

---

## Project Structure

```
bolt-viewer/
├── main.go           # Entry point, embeds web/dist
├── run.sh            # One-command build & run
├── install.sh        # Install to ~/bin for global use
├── pkg/
│   ├── api/          # HTTP handlers, routes
│   └── db/           # Bolt DB access layer
└── web/              # React + Vite frontend
    ├── src/
    │   ├── components/
    │   ├── pages/
    │   └── api.ts
    └── package.json
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| **Port already in use** | Use a different port: `bolt-viewer -d trivy.db -p 3000` |
| **No Trivy DB found** | Run `trivy image --download-db-only` or pass `-d` with the path to your `trivy.db` |
| **`go: command not found`** | Install Go from [go.dev/dl](https://go.dev/dl/) and ensure it's in your PATH |
| **`npm: command not found`** | Install Node.js from [nodejs.org](https://nodejs.org/) |
| **Permission denied: ./run.sh** | Run `chmod +x run.sh` |
| **bolt-viewer: command not found** | Add `~/bin` to PATH (see install.sh output) or run `./bolt-viewer` from the project directory |

---

## License

MIT

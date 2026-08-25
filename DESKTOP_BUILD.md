# Morpheus Desktop (Windows & macOS)

Morpheus ships as a **self-contained native desktop app**. The installer carries
everything the app needs to host itself locally — the Node runtime, the Express
server, and the JSON file-store — all bundled inside the Electron binary. The
target machine needs **nothing** pre-installed: no Node.js, no database, no
web server. Double-click the installer, launch Morpheus, and it runs as a real
native window.

## What the installer bundles

- **Node.js runtime** — embedded by Electron (no system Node required).
- **Express API server** — the Morpheus build pipeline runs locally on `localhost:4500`.
- **File-based JSON store** — all projects live in the app's OS data folder
  (`%APPDATA%/Morpheus/data` on Windows, `~/Library/Application Support/Morpheus/data`
  on macOS). No database to install or configure.
- **Built client UI** — the Matrix-themed chat + file panel, served from the
  same origin as the API.
- **First-run LLM setup** — on first launch, a settings screen asks for an
  OpenAI-compatible endpoint + key. The key is stored locally on that machine
  only; it never leaves the computer.

## Build the installers

You build the `.exe` and `.dmg` on your own machine (or in CI). The build
itself requires Node 20+ and npm; the *output* installer requires nothing.

```bash
cd portable-morpheus
npm install

# Windows installer (run on Windows) → dist-desktop/Morpheus-Setup-1.0.0.exe
npm run dist:win

# macOS installer (run on macOS) → dist-desktop/Morpheus-1.0.0.dmg
npm run dist:mac

# Both (current platform) — or `npm run dist` to build for the host OS
npm run dist
```

`npm run dist:win` produces an **NSIS installer** (`Morpheus-Setup-1.0.0.exe`)
that lets the user pick an install folder, creates Start Menu + Desktop
shortcuts, and installs Morpheus as a regular Windows application.

`npm run dist:mac` produces a **DMG** (`Morpheus-1.0.0.dmg`) — drag Morpheus
into Applications and run it like any native Mac app.

> Cross-compiling Windows installers on macOS (and vice versa) needs Wine and
> is unreliable. For best results, build each target on its own OS (or use a
> CI matrix: Windows runner for `.exe`, macOS runner for `.dmg`).

## Run in dev (live reload)

```bash
npm install
npm run desktop:dev
```

This starts Vite (client on `:5173`, hot reload) and Electron, which starts the
embedded server on `:4500` and loads the dev client.

## What happens on first launch

1. The app creates its data folder in the OS user-data directory.
2. The embedded Express server starts on `localhost:4500`.
3. If no LLM key is configured, the first-run settings screen appears. Enter
   any OpenAI-compatible endpoint (OpenAI, OpenRouter, Together, Groq, or a
   local Ollama / LM Studio server) and your key. The key is saved to
   `data/config.json` on this machine only.
4. The full Morpheus panel loads — create constructs, chat, build, export ZIPs.
   Everything runs locally; no cloud, no Base44, no vendor lock-in.

## Local-only by design

The desktop app is fully self-contained. The Node runtime, the Express server,
and the JSON file-store are all bundled inside the Electron binary — the target
machine needs nothing else installed. All project data lives in the OS user-data
folder and never leaves the machine.

The only external network calls the running app makes are:

- **OpenAI-compatible LLM endpoint** — the one you configure on first launch
  (OpenAI, OpenRouter, Groq, Ollama, etc.). This is the "mind".
- **Text-to-speech** — uses the device's own speech engine (deep American male
  voice). No external TTS service is contacted.

There is no Base44, hosting-platform, database, or GitHub traffic at runtime.
GitHub is used only by the CI workflow below to build the installers — the end
user's running app never talks to GitHub.

## Build on GitHub Actions (CI)

Prefer not to build locally? The bundle includes a ready-made workflow at
`.github/workflows/build-desktop.yml`. Push the repo to GitHub and it builds
both installers automatically on every push to `main`:

- a Windows runner produces `Morpheus-Setup-1.0.0.exe`
- a macOS runner produces `Morpheus-1.0.0.dmg`

Both are uploaded as workflow artifacts (download them from the run page).
Tag a release (`git tag v1.0.0 && git push --tags`) and the workflow also
publishes the installers to a GitHub Release.

## Architecture

```
portable-morpheus/
  desktop/
    main.cjs            Electron main: starts embedded server, opens native window
    client-src/
      index.html        HTML shell
      main.jsx          React entry + first-run LLM settings gate
    vite.config.js      Builds client-src → client-build (static)
  server/
    index.js            Express API (createApp, embeddable + standalone)
    morpheus.js         Planner → coder → reviewer pipeline
    llm.js              OpenAI-compatible LLM client
    store.js            File-based JSON store (no database)
    reviewer.js         Review-and-retry loop
  client/
    api.js              Fetch client for the server
    MorpheusPanel.jsx   Self-contained chat + file panel
  electron-builder.yml  NSIS (Windows) + DMG (macOS) targets
```

The desktop app reuses the exact same server + client as the standalone
portable package — only the Electron wrapper and the Vite client build are
added. No logic is duplicated.

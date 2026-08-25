// Electron main process for the Morpheus desktop app.
//
// On launch it:
//   1. Points the data dir at the OS user-data folder (projects persist across
//      launches and survive app updates).
//   2. Loads any saved LLM config (so the app doesn't need shell env vars).
//   3. Starts the embedded Express server (createApp) on localhost:4500,
//      adds the desktop-only /morpheus/config endpoint, and serves the built
//      client from the same origin.
//   4. Opens a native BrowserWindow pointed at that local server.
//
// The Node runtime, the server, and the JSON file-store are all bundled inside
// the Electron binary — the installer carries "all the local hosting stuff",
// so the target machine needs nothing else installed.

const { app, BrowserWindow, shell, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');

const isDev = !!process.env.MORPHEUS_DESKTOP_DEV;
const PORT = process.env.MORPHEUS_PORT || '4500';
let dataDir;
let win = null;
let serverApp = null;

async function loadConfig() {
  if (!dataDir) return {};
  try {
    const raw = await fs.readFile(path.join(dataDir, 'config.json'), 'utf8');
    return JSON.parse(raw);
  } catch { return {}; }
}

async function startServer() {
  dataDir = path.join(app.getPath('userData'), 'data');
  await fs.mkdir(dataDir, { recursive: true });
  process.env.MORPHEUS_DATA_DIR = dataDir;
  process.env.MORPHEUS_PORT = String(PORT);

  // Apply persisted LLM settings so the desktop app works without env vars.
  const cfg = await loadConfig();
  if (cfg.llmBaseUrl) process.env.LLM_BASE_URL = cfg.llmBaseUrl;
  if (cfg.llmApiKey) process.env.LLM_API_KEY = cfg.llmApiKey;
  if (cfg.llmModel) process.env.LLM_MODEL = cfg.llmModel;

  // Import the ESM server module and mount it in-process.
  const serverPath = pathToFileURL(path.join(__dirname, '..', 'server', 'index.js')).href;
  const mod = await import(serverPath);
  const createApp = mod.createApp || mod.default;
  serverApp = createApp();

  // Desktop-only config endpoint (read/written by the first-run settings gate).
  serverApp.get('/morpheus/config', (req, res) => {
    res.json({ hasKey: !!(process.env.LLM_API_KEY || process.env.OPENAI_API_KEY) });
  });
  serverApp.post('/morpheus/config', async (req, res) => {
    const { llmBaseUrl, llmApiKey, llmModel } = req.body || {};
    const next = { llmBaseUrl, llmApiKey, llmModel };
    await fs.writeFile(path.join(dataDir, 'config.json'), JSON.stringify(next, null, 2));
    if (llmBaseUrl) process.env.LLM_BASE_URL = llmBaseUrl;
    if (llmApiKey) process.env.LLM_API_KEY = llmApiKey;
    if (llmModel) process.env.LLM_MODEL = llmModel;
    res.json({ ok: true });
  });

  // Serve the built desktop client from the same origin (no CORS / file:// issues).
  const express = require('express');
  const clientBuild = path.join(__dirname, '..', 'client-build');
  serverApp.use(express.static(clientBuild));

  await new Promise((resolve) => serverApp.listen(Number(PORT), resolve));
  console.log(`Morpheus server listening on :${PORT}`);
}

async function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 360,
    backgroundColor: '#000000',
    title: 'Morpheus',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  const url = isDev ? 'http://localhost:5173' : `http://localhost:${PORT}`;
  await win.loadURL(url);
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(async () => {
  try {
    await startServer();
  } catch (e) {
    dialog.showErrorBox('Morpheus', 'Failed to start local server:\n' + (e?.message || e));
  }
  await createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

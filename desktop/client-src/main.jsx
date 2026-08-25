import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import MorpheusPanel from '../../client/MorpheusPanel.jsx';

// First-run settings gate. The desktop app bundles the server + storage, but
// the operator still needs to supply an OpenAI-compatible LLM endpoint. On
// first launch (no key configured) we show a small setup form that writes
// config.json via the desktop-only /morpheus/config endpoint. After that the
// full Morpheus panel mounts.

const STYLE = `
.morpheus-boot{display:flex;align-items:center;justify-content:center;height:100%;background:#000;color:#00ff41;
  font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.morpheus-boot .card{width:100%;max-width:420px;padding:28px;border:1px solid #1a3a22;border-radius:8px}
.morpheus-boot h1{font-size:18px;letter-spacing:.12em;margin:0 0 6px;text-shadow:0 0 6px #00ff41}
.morpheus-boot p{color:#4a8a5a;font-size:12px;margin:0 0 18px;line-height:1.5}
.morpheus-boot label{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#4a8a5a;margin:12px 0 4px}
.morpheus-boot input{width:100%;box-sizing:border-box;background:#000;color:#00ff41;border:1px solid #1a3a22;border-radius:4px;padding:8px 10px;font:inherit;font-size:12px;outline:none}
.morpheus-boot input:focus{border-color:#00ff41}
.morpheus-boot button{margin-top:18px;width:100%;background:#00ff41;color:#000;border:none;border-radius:4px;padding:10px;font:inherit;font-weight:700;cursor:pointer;letter-spacing:.05em}
.morpheus-boot button:disabled{opacity:.4;cursor:wait}
.morpheus-boot .hint{margin-top:14px;font-size:10px;color:#2a5a35;line-height:1.5}
.morpheus-boot .err{margin-top:10px;color:#ff4d4d;font-size:11px}
`;

function SettingsGate() {
  const [checking, setChecking] = useState(true);
  const [hasKey, setHasKey] = useState(false);
  const [baseUrl, setBaseUrl] = useState('https://api.openai.com/v1');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('gpt-4o-mini');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);

  const check = () =>
    fetch('/morpheus/config')
      .then((r) => r.json())
      .then((c) => { setHasKey(!!c.hasKey); setChecking(false); })
      .catch(() => { setChecking(false); });

  useEffect(() => {
    if (!document.getElementById('morpheus-boot-css')) {
      const s = document.createElement('style');
      s.id = 'morpheus-boot-css';
      s.textContent = STYLE;
      document.head.appendChild(s);
    }
    check();
  }, []);

  if (checking) {
    return <div className="morpheus-boot"><div className="card"><h1>MORPHEUS</h1><p>Initializing local host…</p></div></div>;
  }
  if (hasKey) return <MorpheusPanel />;

  const save = async () => {
    if (!apiKey.trim()) { setErr('An API key is required.'); return; }
    setSaving(true); setErr(null);
    try {
      const res = await fetch('/morpheus/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ llmBaseUrl: baseUrl.trim(), llmApiKey: apiKey.trim(), llmModel: model.trim() }),
      });
      if (!res.ok) throw new Error('Save failed');
      setHasKey(true);
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="morpheus-boot">
      <div className="card">
        <h1>◇ MORPHEUS</h1>
        <p>Welcome to the real world. The local host is running — now connect a mind. Point Morpheus at any OpenAI-compatible endpoint (OpenAI, OpenRouter, Together, Groq, or a local Ollama / LM Studio server).</p>
        <label>LLM base URL</label>
        <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.openai.com/v1" />
        <label>API key</label>
        <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-…" />
        <label>Model</label>
        <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-4o-mini" />
        <button onClick={save} disabled={saving}>{saving ? 'JACKING IN…' : 'JACK IN'}</button>
        {err && <div className="err">{err}</div>}
        <div className="hint">Your key is stored locally on this machine only (in the app's data folder). It never leaves this computer.</div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<SettingsGate />);

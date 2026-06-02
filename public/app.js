const API = '/api';

async function api(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || res.statusText);
  return body;
}

function toast(message, type = 'ok') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className = `toast ${type}`;
  el.classList.remove('hidden');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add('hidden'), 2800);
}

async function copyText(text) {
  await navigator.clipboard.writeText(text);
  toast('Copied to clipboard');
}

function truncate(s, len = 48) {
  if (s.length <= len) return s;
  return s.slice(0, len) + '…';
}

function maskObject(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(maskObject);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && typeof v === 'object') {
      out[k] = maskObject(v);
    } else {
      out[k] = '••••••••';
    }
  }
  return out;
}

// Tabs
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    const id = tab.dataset.tab;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.panel').forEach((p) => {
      const active = p.id === `panel-${id}`;
      p.classList.toggle('active', active);
      p.hidden = !active;
    });
    if (id === 'environment') loadEnvTable();
    if (id === 'decrypt') loadDecryptDropdown();
  });
});

// Keys status
async function refreshKeysStatus() {
  const badge = document.getElementById('keys-status-badge');
  const detail = document.getElementById('keys-status-detail');
  try {
    const status = await api('/status');
    if (status.hasKeys) {
      badge.textContent = 'Keys configured';
      badge.className = 'badge badge-ok';
      detail.textContent = `Key ${status.keyPreview ?? ''} · IV ${status.ivPreview ?? ''} · ${status.encryptedVarNames.length} encrypted var(s)`;
    } else {
      badge.textContent = 'Keys missing';
      badge.className = 'badge badge-err';
      detail.textContent = 'Generate keys or add PII_SECRET_KEY and PII_IV to .env';
    }
  } catch (err) {
    badge.textContent = 'Error';
    badge.className = 'badge badge-err';
    detail.textContent = err.message;
  }
}

document.getElementById('btn-generate-keys').addEventListener('click', async () => {
  const writeToEnv = document.getElementById('keys-write-env').checked;
  if (!writeToEnv && !confirm('Keys will not be saved to .env. Continue?')) return;
  if (writeToEnv && !confirm('Generate new keys? Existing ciphertext will no longer decrypt until re-encrypted.')) return;

  try {
    const result = await api('/keys/generate', {
      method: 'POST',
      body: JSON.stringify({ writeToEnv }),
    });
    document.getElementById('out-secret-key').textContent = result.PII_SECRET_KEY;
    document.getElementById('out-iv').textContent = result.PII_IV;
    document.getElementById('keys-result').classList.remove('hidden');
    toast(writeToEnv ? 'Keys generated and written to .env' : 'Keys generated');
    refreshKeysStatus();
  } catch (err) {
    toast(err.message, 'err');
  }
});

document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.copy;
    const text = document.getElementById(id).textContent;
    copyText(text);
  });
});

// Encrypt KV rows
const kvContainer = document.getElementById('encrypt-kv-rows');

function addKvRow(key = '', value = '') {
  const row = document.createElement('div');
  row.className = 'kv-row';
  row.innerHTML = `
    <input type="text" class="kv-key" placeholder="key" value="${escapeAttr(key)}" />
    <input type="text" class="kv-value" placeholder="value" value="${escapeAttr(value)}" />
    <button type="button" class="btn small btn-remove-kv" title="Remove">×</button>
  `;
  row.querySelector('.btn-remove-kv').addEventListener('click', () => row.remove());
  kvContainer.appendChild(row);
}

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

document.getElementById('btn-add-kv').addEventListener('click', () => addKvRow());
addKvRow('dbPassword', '');

document.getElementById('encrypt-use-json').addEventListener('change', (e) => {
  const useJson = e.target.checked;
  document.getElementById('encrypt-kv-block').classList.toggle('hidden', useJson);
  document.getElementById('encrypt-json-block').classList.toggle('hidden', !useJson);
});

let lastEncryptLine = '';

document.getElementById('btn-encrypt').addEventListener('click', async () => {
  const envName = document.getElementById('encrypt-env-name').value.trim();
  if (!envName) {
    toast('Enter an environment variable name', 'err');
    return;
  }

  let payload;
  if (document.getElementById('encrypt-use-json').checked) {
    try {
      payload = JSON.parse(document.getElementById('encrypt-json').value);
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('JSON must be a plain object');
      }
    } catch (err) {
      toast(err.message || 'Invalid JSON', 'err');
      return;
    }
  } else {
    payload = {};
    const rows = kvContainer.querySelectorAll('.kv-row');
    for (const row of rows) {
      const k = row.querySelector('.kv-key').value.trim();
      const v = row.querySelector('.kv-value').value;
      if (!k) continue;
      payload[k] = v;
    }
    if (Object.keys(payload).length === 0) {
      toast('Add at least one key/value pair', 'err');
      return;
    }
  }

  try {
    const result = await api('/encrypt', {
      method: 'POST',
      body: JSON.stringify({ envName, payload }),
    });
    lastEncryptLine = result.line;
    document.getElementById('encrypt-line').textContent = result.line;
    document.getElementById('encrypt-result').classList.remove('hidden');
    document.getElementById('encrypt-save-msg').classList.add('hidden');
    toast('Encrypted');
  } catch (err) {
    toast(err.message, 'err');
  }
});

document.getElementById('btn-copy-encrypt-line').addEventListener('click', () => {
  if (lastEncryptLine) copyText(lastEncryptLine);
});

document.getElementById('btn-save-encrypt-env').addEventListener('click', async () => {
  if (!lastEncryptLine) return;
  const msg = document.getElementById('encrypt-save-msg');
  try {
    await api('/env/append', {
      method: 'POST',
      body: JSON.stringify({ line: lastEncryptLine }),
    });
    msg.textContent = 'Saved to .env';
    msg.className = 'msg ok';
    msg.classList.remove('hidden');
    toast('Saved to .env');
    refreshKeysStatus();
  } catch (err) {
    msg.textContent = err.message;
    msg.className = 'msg err';
    msg.classList.remove('hidden');
    toast(err.message, 'err');
  }
});

// Decrypt
let lastDecryptData = null;

function clearDecryptResult() {
  lastDecryptData = null;
  document.getElementById('decrypt-result').classList.add('hidden');
  document.getElementById('decrypt-output').textContent = '';
  document.getElementById('decrypt-show-secrets').checked = false;
}

async function loadDecryptDropdown() {
  const select = document.getElementById('decrypt-from-env');
  const current = select.value;
  try {
    const { entries } = await api('/env/encrypted');
    select.innerHTML = '<option value="">— paste ciphertext below —</option>';
    for (const e of entries) {
      const opt = document.createElement('option');
      opt.value = e.cipherText;
      opt.textContent = e.name;
      select.appendChild(opt);
    }
    if (current) select.value = current;
  } catch {
    /* ignore */
  }
}

document.getElementById('decrypt-from-env').addEventListener('change', (e) => {
  if (e.target.value) {
    document.getElementById('decrypt-cipher').value = e.target.value;
  }
});

function renderDecryptOutput() {
  const show = document.getElementById('decrypt-show-secrets').checked;
  const out = document.getElementById('decrypt-output');
  if (!lastDecryptData) return;
  const display = show ? lastDecryptData : maskObject(lastDecryptData);
  out.textContent = JSON.stringify(display, null, 2);
}

document.getElementById('decrypt-show-secrets').addEventListener('change', renderDecryptOutput);

document.getElementById('btn-decrypt').addEventListener('click', async () => {
  const cipherText = document.getElementById('decrypt-cipher').value.trim();
  if (!cipherText) {
    toast('Enter ciphertext', 'err');
    return;
  }
  try {
    const { data } = await api('/decrypt', {
      method: 'POST',
      body: JSON.stringify({ cipherText }),
    });
    lastDecryptData = data;
    document.getElementById('decrypt-result').classList.remove('hidden');
    document.getElementById('decrypt-show-secrets').checked = false;
    renderDecryptOutput();
  } catch (err) {
    toast(err.message, 'err');
  }
});

// Environment table
async function loadEnvTable() {
  const tbody = document.getElementById('env-tbody');
  const empty = document.getElementById('env-empty');
  const table = document.getElementById('env-table');
  tbody.innerHTML = '';

  try {
    const { entries } = await api('/env/encrypted');
    if (entries.length === 0) {
      empty.classList.remove('hidden');
      table.classList.add('hidden');
      return;
    }
    empty.classList.add('hidden');
    table.classList.remove('hidden');

    for (const e of entries) {
      const tr = document.createElement('tr');
      const line = `${e.name}=${e.cipherText}`;
      tr.innerHTML = `
        <td><code>${escapeAttr(e.name)}</code></td>
        <td><span class="cipher-preview" title="${escapeAttr(e.cipherText)}">${truncate(e.cipherText)}</span></td>
        <td class="actions">
          <button type="button" class="btn small btn-env-decrypt">Decrypt</button>
          <button type="button" class="btn small btn-env-copy">Copy line</button>
        </td>
      `;
      tr.querySelector('.btn-env-decrypt').addEventListener('click', () => {
        clearDecryptResult();
        document.getElementById('decrypt-cipher').value = e.cipherText;
        document.getElementById('decrypt-from-env').value = e.cipherText;
        document.querySelector('.tab[data-tab="decrypt"]').click();
      });
      tr.querySelector('.btn-env-copy').addEventListener('click', () => copyText(line));
      tbody.appendChild(tr);
    }
  } catch (err) {
    toast(err.message, 'err');
  }
}

document.getElementById('btn-refresh-env').addEventListener('click', loadEnvTable);

refreshKeysStatus();
loadDecryptDropdown();

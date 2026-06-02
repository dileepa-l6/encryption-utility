# PII encryption utilities

Encrypt sensitive data as JSON objects (AES-256-CBC) and store the result in environment variables. Decrypt at runtime in your application with `encryptPII` / `decryptPII` from `encriptor.ts`.

This repo supports **two ways** to set up keys and create ciphertext. They produce the same output and share the same `.env` file — you can use either one, or mix them (for example, generate keys in the UI and encrypt from the terminal).

---

## Table of contents

1. [Getting started](#getting-started)
2. [Web UI guide](#web-ui-guide) — browser, all tasks in one place
3. [Manual way guide](#manual-way-guide) — terminal, scripts, and `npm run encrypt`
4. [Using encrypted values in your app](#using-encrypted-values-in-your-app)
5. [Reference](#reference)

---

## Getting started

### Install

```bash
npm install
```

### Requirements

| Requirement | Web UI | Manual way |
|-------------|--------|------------|
| [Node.js](https://nodejs.org/) | Yes | Yes |
| Bash + OpenSSL | No | Yes (for `generate-pii-keys.sh` only) |

On Windows, use **Git Bash** or **WSL** for the manual key script.

### Which guide should I use?

| Choose… | When… |
|---------|--------|
| **[Web UI guide](#web-ui-guide)** | You prefer a browser, you are on Windows, or you want to verify decrypt without writing code |
| **[Manual way guide](#manual-way-guide)** | You work in the terminal, automate with scripts, or use CI |

### Project files

| File / folder | Used by |
|---------------|---------|
| `server/` + `public/` | Web UI (`npm run ui`) |
| `generate-pii-keys.sh` | Manual way — generate keys |
| `encrypt-secrets.ts` | Manual way — `npm run encrypt` |
| `encriptor.ts` | Your application at runtime |

### Typical workflow (both ways)

```
1. Generate PII_SECRET_KEY + PII_IV  →  write to .env
2. Encrypt JSON secrets               →  add NAME=ciphertext lines to .env
3. Verify decrypt (optional)          →  Web UI only, or trust runtime decrypt
4. Use in your app                    →  decryptPII() with env vars
```

---

## Web UI guide

Complete workflow using the local browser UI. **Node.js only** — no Bash required.

### Quick reference

| Task | Command / action |
|------|------------------|
| Start UI | `npm run ui` → [http://127.0.0.1:3848](http://127.0.0.1:3848) |
| Generate keys | **Keys** tab → **Generate keys** |
| Encrypt | **Encrypt** tab → name + payload → copy or save to `.env` |
| Decrypt (verify) | **Decrypt** tab → paste or pick from `.env` |
| View `.env` entries | **Environment** tab |

> **Security:** Local development only. The server listens on `127.0.0.1` only. Do not expose port `3848` on a network. The UI can show plaintext secrets on your machine.

### 1. Start the Web UI

```bash
npm run ui
```

Open [http://127.0.0.1:3848](http://127.0.0.1:3848).

### 2. Generate key and IV

**Tab: Keys**

1. Open the **Keys** tab.
2. Leave **Write to `.env`** checked (recommended) or uncheck to only display keys.
3. Click **Generate keys**.
4. Copy `PII_SECRET_KEY` and `PII_IV` if you need them outside this project.

**Important**

- Both values must be in `.env` before you encrypt anything.
- Do not commit `.env` (already in `.gitignore`).
- Regenerating keys invalidates old ciphertext — re-encrypt all secrets after a rotation.

### 3. Encrypt secrets

**Tab: Encrypt**

Encrypted values are always a **JSON object**, for example:

```json
{ "dbPassword": "your-secret" }
```

Not a plain string like `"your-secret"`.

**Steps**

1. Open the **Encrypt** tab.
2. Set **Environment variable name** (e.g. `ENCRYPTED_DB_PASSWORD`).
3. Build the payload:
   - **Key/value rows** — add fields one by one (default), or
   - **Use JSON object** — paste raw JSON.
4. Encrypt, then **Copy line** or **Save to `.env`**.

**Tab: Environment**

- Lists encrypted variables already in `.env` (excluding `PII_SECRET_KEY` / `PII_IV`).
- Copy `NAME=ciphertext` lines or open **Decrypt** for a selected variable.

### 4. Decrypt (verify)

**Tab: Decrypt**

1. Open the **Decrypt** tab.
2. Paste ciphertext **or** choose a variable loaded from `.env`.
3. Read the decrypted JSON in the UI.

Use this to confirm encryption before deployment. Production apps should use [`decryptPII`](#using-encrypted-values-in-your-app) in code, not the UI.

### Web UI — summary

| Step | Tab | Result |
|------|-----|--------|
| Generate keys | Keys | `PII_SECRET_KEY` + `PII_IV` in `.env` (optional) |
| Encrypt | Encrypt | `VAR_NAME=<ciphertext>` copied or saved to `.env` |
| Verify | Decrypt | Plain JSON shown in browser |
| Manage | Environment | List / copy encrypted lines in `.env` |

---

## Manual way guide

Complete workflow using the terminal and scripts. Requires **Node.js**; key generation also requires **Bash + OpenSSL** (Git Bash or WSL on Windows).

### Quick reference

| Task | Command |
|------|---------|
| Generate keys (print) | `bash generate-pii-keys.sh` |
| Generate keys → `.env` | `bash generate-pii-keys.sh --env` |
| Generate keys → custom file | `bash generate-pii-keys.sh --env-file ./secrets.env` |
| Encrypt (Git Bash / WSL) | `npm run encrypt -- --name VAR --json '{"key":"value"}'` |
| Encrypt (PowerShell) | `npm run encrypt -- VAR key=value` or `npm run encrypt -- VAR ./file.json` |
| Decrypt (verify) | Use [Web UI → Decrypt](#4-decrypt-verify) — no CLI decrypt script |
| Decrypt (production) | `decryptPII()` in your app — [see below](#using-encrypted-values-in-your-app) |

### 1. Generate key and IV

Run from the project root in **Git Bash** or **WSL**:

```bash
# Print keys to the terminal (copy them manually)
bash generate-pii-keys.sh

# Write PII_SECRET_KEY and PII_IV into .env
bash generate-pii-keys.sh --env

# Write to another file
bash generate-pii-keys.sh --env-file ./secrets.env
```

**Important**

- Both values must be in `.env` before you run `npm run encrypt`.
- Do not commit `.env` (already in `.gitignore`).
- Regenerating keys invalidates old ciphertext — re-encrypt all secrets after a rotation.

### 2. Encrypt secrets

`npm run encrypt` reads `PII_SECRET_KEY` and `PII_IV` from `.env` in the current directory.

Payloads must be a **JSON object**, for example `{ "dbPassword": "your-secret" }`.

The command prints one line — add it to `.env` or your deployment secrets:

```env
ENCRYPTED_DB_PASSWORD=<base64-ciphertext>
```

#### Git Bash / WSL

```bash
npm run encrypt -- --name ENCRYPTED_DB_PASSWORD --json '{"dbPassword":"your-secret"}'

npm run encrypt -- --name ENCRYPTED_CONFIG --json '{"apiKey":"sk-...","webhookSecret":"whsec_..."}'
```

#### PowerShell

PowerShell removes double quotes from inline JSON. Prefer **key=value** arguments or a **JSON file**:

```powershell
# key=value positionals (recommended on Windows)
npm run encrypt -- UBERM_CREDS username=UBERM password=123

# JSON file as second argument
npm run encrypt -- UBERM_CREDS ./creds.json
```

> `npm` on Windows may strip `--set` / `--json` flags; positional `key=value` pairs are the most reliable option.

### 3. Decrypt

| Goal | How |
|------|-----|
| **Verify** ciphertext during development | [Web UI → Decrypt tab](#4-decrypt-verify) |
| **Use** secrets in a running application | `decryptPII()` — [Using encrypted values in your app](#using-encrypted-values-in-your-app) |

There is no `npm run decrypt` command in this project.

### Manual way — summary

| Step | Command | Result |
|------|---------|--------|
| Generate keys | `bash generate-pii-keys.sh --env` | `PII_SECRET_KEY` + `PII_IV` in `.env` |
| Encrypt | `npm run encrypt -- …` | `VAR_NAME=<ciphertext>` printed to terminal |
| Verify decrypt | Web UI **Decrypt** tab | Optional check before deploy |
| Runtime decrypt | `decryptPII()` in code | Used by your application |

---

## Using encrypted values in your app

After encrypting with **either** the Web UI or the manual way, load ciphertext and keys from the environment and decrypt in code:

```typescript
import { decryptPII } from './encriptor';

const cipherText = process.env.ENCRYPTED_DB_PASSWORD!;
const data = decryptPII(
  cipherText,
  process.env.PII_SECRET_KEY!,
  process.env.PII_IV!
);

// data is e.g. { dbPassword: 'your-secret' } or null on failure
if (data) {
  const { dbPassword } = data as { dbPassword: string };
}
```

---

## Reference

### Example `.env`

```env
# Step 1 — never commit these
PII_SECRET_KEY=...
PII_IV=...

# Step 2 — ciphertext only (safe to treat as secrets, but not the raw key material)
ENCRYPTED_DB_PASSWORD=...
ENCRYPTED_CONFIG=...
```

### Mixing Web UI and manual commands

| Action | Web UI | Manual |
|--------|--------|--------|
| Generate keys | Keys tab | `generate-pii-keys.sh` |
| Encrypt | Encrypt tab | `npm run encrypt` |
| Verify decrypt | Decrypt tab | — |
| Runtime decrypt | — | `decryptPII()` in app |

All paths read and write the same `.env` in the project root.

### Technical notes

- **Algorithm:** AES-256-CBC; 32-byte key and 16-byte IV, both Base64-encoded in `.env`.
- **Key rotation:** New `PII_SECRET_KEY` / `PII_IV` require re-encrypting every stored value.
- **Errors:** `encryptPII` and `decryptPII` return `null` on failure and log the error.

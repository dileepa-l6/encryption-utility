/**
 * Encrypt secrets for environment variables using PII_SECRET_KEY and PII_IV from .env.
 *
 * Loads keys from .env in the current working directory (PII_SECRET_KEY, PII_IV).
 */
import dotenv from 'dotenv';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { encryptPII } from './encriptor';

dotenv.config();

const { values, positionals } = parseArgs({
  options: {
    name: { type: 'string', short: 'n' },
    json: { type: 'string', short: 'j' },
    file: { type: 'string', short: 'f' },
    set: { type: 'string', multiple: true },
    help: { type: 'boolean', short: 'h' },
  },
  allowPositionals: true,
});

function printUsage() {
  console.log(`Usage:
  npm run encrypt -- --name <ENV_VAR_NAME> [payload]

Payload (pick one):
  --json '<object-json>'           Git Bash / WSL
  --file <path.json>               JSON file (recommended on Windows)
  --set key=value [--set key=value ...]   No JSON quoting needed

Examples (Git Bash / WSL):
  npm run encrypt -- --name ENCRYPTED_DB_PASSWORD --json '{"dbPassword":"secret"}'

Examples (PowerShell — use key=value positionals; JSON quotes are stripped by the shell):
  npm run encrypt -- UBERM_CREDS username=UBERM password=123
  npm run encrypt -- UBERM_CREDS ./creds.json
`);
}

function parseJsonObject(raw: string, source: string): object {
  const parsed: unknown = JSON.parse(raw);
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${source}: JSON must be a plain object`);
  }
  return parsed as object;
}

function isKeyValuePair(s: string): boolean {
  const eq = s.indexOf('=');
  return eq > 0;
}

function buildFromSets(sets: string[]): object {
  const obj: Record<string, string> = {};
  for (const entry of sets) {
    if (!isKeyValuePair(entry)) {
      throw new Error(`Invalid key=value pair "${entry}"`);
    }
    const eq = entry.indexOf('=');
    obj[entry.slice(0, eq)] = entry.slice(eq + 1);
  }
  return obj;
}

function resolvePayload(): object {
  if (values.file) {
    const raw = readFileSync(values.file, 'utf8');
    return parseJsonObject(raw, `--file ${values.file}`);
  }

  const setArgs = values.set ?? [];
  const rest = positionals.slice(1);

  if (setArgs.length > 0) {
    try {
      return buildFromSets(setArgs);
    } catch (err) {
      console.error(err instanceof Error ? err.message : err);
      process.exit(1);
    }
  }

  // npm on Windows often strips --set; positional key=value still works
  if (rest.length > 0 && rest.every(isKeyValuePair)) {
    try {
      return buildFromSets(rest);
    } catch (err) {
      console.error(err instanceof Error ? err.message : err);
      process.exit(1);
    }
  }

  if (values.json) {
    try {
      return parseJsonObject(values.json, '--json');
    } catch (err) {
      console.error('Invalid --json:', err instanceof Error ? err.message : err);
      process.exit(1);
    }
  }

  if (rest.length === 0) {
    printUsage();
    process.exit(1);
  }

  if (rest.length === 1) {
    const single = rest[0];
    try {
      return parseJsonObject(single, 'payload');
    } catch {
      if (single.endsWith('.json')) {
        try {
          const raw = readFileSync(single, 'utf8');
          return parseJsonObject(raw, `file ${single}`);
        } catch (fileErr) {
          console.error('Invalid JSON file:', fileErr instanceof Error ? fileErr.message : fileErr);
          process.exit(1);
        }
      }
      console.error('Invalid JSON:', single);
      console.error('');
      console.error('On PowerShell, use key=value positionals instead of inline JSON:');
      console.error('  npm run encrypt -- UBERM_CREDS username=UBERM password=123');
      process.exit(1);
    }
  }

  printUsage();
  process.exit(1);
}

function main() {
  if (values.help) {
    printUsage();
    process.exit(0);
  }

  const envName = values.name ?? positionals[0];
  if (!envName) {
    printUsage();
    process.exit(1);
  }

  const hasPayload =
    Boolean(values.file) ||
    Boolean(values.set?.length) ||
    Boolean(values.json) ||
    positionals.length > 1;

  if (!hasPayload) {
    printUsage();
    process.exit(1);
  }

  const keyBase64 = process.env.PII_SECRET_KEY;
  const ivBase64 = process.env.PII_IV;

  if (!keyBase64 || !ivBase64) {
    console.error('Missing PII_SECRET_KEY or PII_IV in .env. Run: bash generate-pii-keys.sh --env');
    process.exit(1);
  }

  const dataObj = resolvePayload();

  const cipherText = encryptPII(dataObj, keyBase64, ivBase64);
  if (cipherText === null) {
    console.error('Encryption failed. Check key/IV length and .env values.');
    process.exit(1);
  }

  console.log('');
  console.log(`${envName}=${cipherText}`);
  console.log('');
  console.log('Add the line above to your .env or deployment secrets.');
  console.log('Decrypt at runtime with decryptPII(cipherText, PII_SECRET_KEY, PII_IV).');
  console.log('');
}

main();

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ENV_PATH = join(process.cwd(), '.env');

export function getEnvPath(): string {
  return ENV_PATH;
}

export function readEnvFile(): string {
  if (!existsSync(ENV_PATH)) return '';
  return readFileSync(ENV_PATH, 'utf8');
}

export function writeEnvFile(content: string): void {
  writeFileSync(ENV_PATH, content, 'utf8');
}

function parseEnvLines(raw: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq);
    const value = trimmed.slice(eq + 1);
    map.set(key, value);
  }
  return map;
}

function serializeEnvLines(map: Map<string, string>, originalRaw: string): string {
  const keysInFile = new Set<string>();
  const outLines: string[] = [];

  for (const line of originalRaw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      outLines.push(line);
      continue;
    }
    const eq = trimmed.indexOf('=');
    if (eq <= 0) {
      outLines.push(line);
      continue;
    }
    const key = trimmed.slice(0, eq);
    if (map.has(key)) {
      outLines.push(`${key}=${map.get(key)}`);
      keysInFile.add(key);
      map.delete(key);
    } else {
      outLines.push(line);
    }
  }

  for (const [key, value] of map) {
    if (!keysInFile.has(key)) {
      if (outLines.length > 0 && outLines[outLines.length - 1] !== '') {
        outLines.push('');
      }
      outLines.push(`${key}=${value}`);
    }
  }

  let result = outLines.join('\n');
  if (result.length > 0 && !result.endsWith('\n')) result += '\n';
  return result;
}

export function getEnvVar(name: string): string | undefined {
  const map = parseEnvLines(readEnvFile());
  return map.get(name);
}

export function setPiiKeys(keys: { PII_SECRET_KEY: string; PII_IV: string }): void {
  const raw = readEnvFile();
  const map = parseEnvLines(raw);
  map.set('PII_SECRET_KEY', keys.PII_SECRET_KEY);
  map.set('PII_IV', keys.PII_IV);
  writeEnvFile(serializeEnvLines(map, raw));
}

export function appendOrReplaceEnvLine(line: string): void {
  const eq = line.indexOf('=');
  if (eq <= 0) {
    throw new Error('Invalid env line: expected NAME=value');
  }
  const name = line.slice(0, eq).trim();
  const value = line.slice(eq + 1);
  if (!name) throw new Error('Invalid env line: empty variable name');

  const raw = readEnvFile();
  const map = parseEnvLines(raw);
  map.set(name, value);
  writeEnvFile(serializeEnvLines(map, raw));
}

export interface EncryptedEnvEntry {
  name: string;
  cipherText: string;
}

export function listEncryptedEntries(): EncryptedEnvEntry[] {
  const map = parseEnvLines(readEnvFile());
  const entries: EncryptedEnvEntry[] = [];
  for (const [name, cipherText] of map) {
    if (name === 'PII_SECRET_KEY' || name === 'PII_IV') continue;
    entries.push({ name, cipherText });
  }
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}

export function getPiiKeysFromFile(): {
  PII_SECRET_KEY?: string;
  PII_IV?: string;
} {
  const map = parseEnvLines(readEnvFile());
  return {
    PII_SECRET_KEY: map.get('PII_SECRET_KEY'),
    PII_IV: map.get('PII_IV'),
  };
}

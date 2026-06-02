import { Router, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import { encryptPII, decryptPII } from '../encriptor.js';
import {
  appendOrReplaceEnvLine,
  getPiiKeysFromFile,
  listEncryptedEntries,
  setPiiKeys,
} from './env-file.js';
import { generatePiiKeys, previewSecret } from './keys.js';

dotenv.config();

function loadKeys(): { key: string; iv: string } | null {
  const fromFile = getPiiKeysFromFile();
  const key = process.env.PII_SECRET_KEY ?? fromFile.PII_SECRET_KEY;
  const iv = process.env.PII_IV ?? fromFile.PII_IV;
  if (!key || !iv) return null;
  return { key, iv };
}

export const apiRouter = Router();

apiRouter.get('/status', (_req: Request, res: Response) => {
  const keys = getPiiKeysFromFile();
  const hasKeys = Boolean(keys.PII_SECRET_KEY && keys.PII_IV);
  const encrypted = listEncryptedEntries();

  res.json({
    hasKeys,
    keyPreview: keys.PII_SECRET_KEY ? previewSecret(keys.PII_SECRET_KEY) : undefined,
    ivPreview: keys.PII_IV ? previewSecret(keys.PII_IV) : undefined,
    encryptedVarNames: encrypted.map((e) => e.name),
  });
});

apiRouter.post('/keys/generate', (req: Request, res: Response) => {
  const writeToEnv = req.body?.writeToEnv !== false;
  const keys = generatePiiKeys();

  if (writeToEnv) {
    setPiiKeys(keys);
    process.env.PII_SECRET_KEY = keys.PII_SECRET_KEY;
    process.env.PII_IV = keys.PII_IV;
  }

  res.json({
    PII_SECRET_KEY: keys.PII_SECRET_KEY,
    PII_IV: keys.PII_IV,
    writtenToEnv: writeToEnv,
  });
});

apiRouter.post('/encrypt', (req: Request, res: Response) => {
  const envName = req.body?.envName as string | undefined;
  const payload = req.body?.payload as Record<string, string> | undefined;

  if (!envName?.trim()) {
    res.status(400).json({ error: 'envName is required' });
    return;
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    res.status(400).json({ error: 'payload must be a plain object' });
    return;
  }

  const keys = loadKeys();
  if (!keys) {
    res.status(400).json({ error: 'Missing PII_SECRET_KEY or PII_IV in .env' });
    return;
  }

  const cipherText = encryptPII(payload, keys.key, keys.iv);
  if (cipherText === null) {
    res.status(500).json({ error: 'Encryption failed' });
    return;
  }

  const line = `${envName.trim()}=${cipherText}`;
  res.json({ line, envName: envName.trim(), cipherText });
});

apiRouter.post('/decrypt', (req: Request, res: Response) => {
  const cipherText = req.body?.cipherText as string | undefined;
  if (!cipherText?.trim()) {
    res.status(400).json({ error: 'cipherText is required' });
    return;
  }

  const keys = loadKeys();
  if (!keys) {
    res.status(400).json({ error: 'Missing PII_SECRET_KEY or PII_IV in .env' });
    return;
  }

  const data = decryptPII(cipherText.trim(), keys.key, keys.iv);
  if (data === null) {
    res.status(400).json({ error: 'Decryption failed' });
    return;
  }

  res.json({ data });
});

apiRouter.get('/env/encrypted', (_req: Request, res: Response) => {
  res.json({ entries: listEncryptedEntries() });
});

apiRouter.post('/env/append', (req: Request, res: Response) => {
  const line = req.body?.line as string | undefined;
  if (!line?.trim()) {
    res.status(400).json({ error: 'line is required (NAME=value)' });
    return;
  }

  try {
    appendOrReplaceEnvLine(line.trim());
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to update .env',
    });
  }
});

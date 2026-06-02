import crypto from 'node:crypto';

export interface PiiKeys {
  PII_SECRET_KEY: string;
  PII_IV: string;
}

export function generatePiiKeys(): PiiKeys {
  return {
    PII_SECRET_KEY: crypto.randomBytes(32).toString('base64'),
    PII_IV: crypto.randomBytes(16).toString('base64'),
  };
}

export function previewSecret(value: string): string {
  if (value.length <= 8) return '****';
  return `…${value.slice(-8)}`;
}

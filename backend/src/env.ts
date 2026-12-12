import path from 'node:path';
import { existsSync } from 'node:fs';
import dotenv from 'dotenv';

let loaded = false;

/**
 * Loads backend/.env once without overriding variables already supplied
 * by the host environment or test harness. Never prints secret values.
 */
export function loadBackendEnv(): void {
  if (loaded) return;
  loaded = true;

  const candidates = [
    path.resolve(import.meta.dirname, '..', '.env'),
    path.resolve(import.meta.dirname, '..', '..', '.env'),
  ];

  for (const envPath of candidates) {
    if (existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false });
      break;
    }
  }
}

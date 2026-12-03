import type { SaveStorage } from '../../account/contracts';
import { learnerKey } from '../profiles';

export function readSetting<T>(learner: string, key: string, fallback: T, storage?: SaveStorage): T {
  try {
    const raw = (storage ?? localStorage).getItem(learnerKey(learner, key));
    return raw ? JSON.parse(raw) ?? fallback : fallback;
  } catch { return fallback; }
}

export function writeSetting(learner: string, key: string, value: unknown, storage?: SaveStorage) {
  try { (storage ?? localStorage).setItem(learnerKey(learner, key), JSON.stringify(value)); }
  catch { /* In-memory training remains available when storage is full or disabled. */ }
}

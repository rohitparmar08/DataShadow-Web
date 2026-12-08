import type { RateCard } from '@datashadow/shared';
import Dexie, { type EntityTable } from 'dexie';

interface KeyRow {
  id: string;
  key: CryptoKey;
}

export interface VaultRow {
  id: string;
  iv: Uint8Array<ArrayBuffer>;
  ciphertext: ArrayBuffer;
  updatedAt: number;
}

export interface RateCardRow {
  version: number;
  fetchedAt: number;
  card: RateCard;
}

export interface OutboxRow {
  id?: number;
  kind: 'quote' | 'blocklist' | 'submit' | 'signals';
  endpoint: string;
  payload: unknown;
  idempotencyKey: string;
  createdAt: number;
  attempts: number;
  lastError: string | null;
  nextAttemptAt: number;
}

// dexie gives a small typed wrapper over IndexedDB, which can store CryptoKey objects directly
class VaultDb extends Dexie {
  keys!: EntityTable<KeyRow, 'id'>;
  vault!: EntityTable<VaultRow, 'id'>;
  rateCards!: EntityTable<RateCardRow, 'version'>;
  outbox!: EntityTable<OutboxRow, 'id'>;

  constructor() {
    super('datashadow');
    this.version(1).stores({ keys: 'id', vault: 'id, updatedAt' });
    // the public rate card and already-transformed requests are not personal data, so they sit outside the cipher
    this.version(2).stores({ rateCards: 'version, fetchedAt', outbox: '++id, createdAt' });
  }
}

let db: VaultDb | null = null;
const KEY_ID = 'vault-key';

export function database(): VaultDb {
  db ??= new VaultDb();
  return db;
}

export async function getOrCreateKey(): Promise<CryptoKey> {
  const existing = await database().keys.get(KEY_ID);
  if (existing) return existing.key;
  // non-extractable: the raw key bytes never exist in JavaScript, only the browser can use it
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
  await database().keys.put({ id: KEY_ID, key });
  return key;
}

export async function put(id: string, value: unknown): Promise<void> {
  const key = await getOrCreateKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(value));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  await database().vault.put({ id, iv, ciphertext, updatedAt: Date.now() });
}

export async function getRow(id: string): Promise<VaultRow | undefined> {
  return database().vault.get(id);
}

export async function get<T>(id: string): Promise<T | null> {
  const row = await database().vault.get(id);
  if (!row) return null;
  const key = await getOrCreateKey();
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: row.iv },
    key,
    row.ciphertext,
  );
  return JSON.parse(new TextDecoder().decode(plaintext)) as T;
}

export async function remove(id: string): Promise<void> {
  await database().vault.delete(id);
}

export async function deleteOlderThan(ms: number): Promise<number> {
  return database()
    .vault.where('updatedAt')
    .below(Date.now() - ms)
    .delete();
}

export async function wipe(): Promise<void> {
  const d = database();
  await d.transaction('rw', d.keys, d.vault, async () => {
    await d.vault.clear();
    await d.keys.clear();
  });
}

export async function allRows(): Promise<VaultRow[]> {
  return database().vault.toArray();
}

export async function replaceKeyForTests(key: CryptoKey): Promise<void> {
  await database().keys.put({ id: KEY_ID, key });
}

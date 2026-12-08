// @vitest-environment node
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import * as vault from './vault';

const secret = { pan: 'BQWPS4821K', notes: 'call 9000000001' };

describe('vault', () => {
  beforeEach(async () => {
    await vault.wipe();
  });

  it('round-trips a value', async () => {
    await vault.put('draft', secret);
    expect(await vault.get('draft')).toEqual(secret);
  });

  it('uses a non-extractable AES-GCM key', async () => {
    const key = await vault.getOrCreateKey();
    expect(key.extractable).toBe(false);
    expect(key.algorithm.name).toBe('AES-GCM');
    await expect(crypto.subtle.exportKey('raw', key)).rejects.toThrow();
  });

  it('stores only ciphertext with a fresh IV each time', async () => {
    await vault.put('draft', secret);
    const first = await vault.getRow('draft');
    await vault.put('draft', secret);
    const second = await vault.getRow('draft');
    expect(first?.iv).toHaveLength(12);
    expect(Buffer.from(first!.iv).equals(Buffer.from(second!.iv))).toBe(false);
    for (const row of await vault.allRows()) {
      const bytes = Buffer.from(row.ciphertext);
      expect(bytes.includes('BQWPS4821K')).toBe(false);
      expect(bytes.includes('9000000001')).toBe(false);
      expect(JSON.stringify(Object.keys(row))).not.toContain('pan');
    }
  });

  it('cannot be decrypted with a different key', async () => {
    await vault.put('draft', secret);
    const other = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    await vault.replaceKeyForTests(other);
    await expect(vault.get('draft')).rejects.toThrow();
  });

  it('wipe removes keys and rows', async () => {
    await vault.put('draft', secret);
    await vault.wipe();
    expect(await vault.allRows()).toHaveLength(0);
    expect(await vault.get('draft')).toBeNull();
  });

  it('drops old drafts', async () => {
    await vault.put('draft', secret);
    expect(await vault.deleteOlderThan(-1000)).toBe(1);
    expect(await vault.allRows()).toHaveLength(0);
  });
});

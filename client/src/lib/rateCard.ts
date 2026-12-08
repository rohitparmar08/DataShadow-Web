import type { RateCard } from '@datashadow/shared';
import { isEffectivelyOnline } from '../stores/network';
import { database } from '../vault/vault';
import { api, NetworkUnavailableError } from './api';

export interface CachedRateCard {
  card: RateCard;
  fetchedAt: number;
  fromCache: boolean;
}

export async function cachedRateCard(): Promise<CachedRateCard | null> {
  const row = await database().rateCards.orderBy('version').last();
  return row ? { card: row.card, fetchedAt: row.fetchedAt, fromCache: true } : null;
}

export async function loadRateCard(): Promise<CachedRateCard | null> {
  if (isEffectivelyOnline()) {
    try {
      const card = await api.rateCard();
      const fetchedAt = Date.now();
      await database().rateCards.put({ version: card.version, fetchedAt, card });
      return { card, fetchedAt, fromCache: false };
    } catch (err) {
      if (!(err instanceof NetworkUnavailableError)) throw err;
    }
  }
  return cachedRateCard();
}

export function ageLabel(fetchedAt: number, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - fetchedAt) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

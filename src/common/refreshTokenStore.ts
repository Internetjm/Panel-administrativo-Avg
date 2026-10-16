import NodeCache from 'node-cache';

// Stores used JTIs to prevent refresh token replay attacks
const cache = new NodeCache();

export function isTokenUsed(jti: string): boolean {
  return cache.has(jti);
}

export function markAsUsed(jti: string, ttlSeconds: number): void {
  // ttlSeconds determines how long this token ID remains blocked
  cache.set(jti, true, ttlSeconds);
}

export function clearStore(): void {
  cache.flushAll();
}

export const CACHE_SERVICE = Symbol('CACHE_SERVICE');

export interface CacheServiceInterface {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  getNamespaceVersion(namespace: string): Promise<string>;
  bumpNamespaceVersion(namespace: string): Promise<void>;
}

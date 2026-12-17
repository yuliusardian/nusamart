import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import type { CacheServiceInterface } from '../../domain/cache/cache-service.interface.js';

const DEFAULT_TTL_SECONDS = 300;

/**
 * Fail-open Redis cache-aside adapter.
 * - Enabled automatically when REDIS_HOST is configured (e.g. Docker Compose / production).
 * - If REDIS_HOST is unset or Redis is temporarily unreachable, all operations fail open
 *   to PostgreSQL without breaking requests (ideal for 2-person Ops & Plan B local runs).
 */
@Injectable()
export class RedisCacheService implements CacheServiceInterface, OnModuleDestroy {
  private readonly logger = new Logger(RedisCacheService.name);
  private readonly client: Redis | null;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('REDIS_HOST')?.trim();
    const port = Number(this.configService.get<number>('REDIS_PORT', 6379));
    const password = this.configService.get<string>('REDIS_PASSWORD')?.trim();

    if (!host) {
      this.client = null;
      this.logger.log('REDIS_HOST not set — running with fail-open no-op cache.');
      return;
    }

    this.client = new Redis({
      host,
      port,
      password: password || undefined,
      maxRetriesPerRequest: 1,
      connectTimeout: 1000,
      enableOfflineQueue: false,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });

    this.client.on('error', (err) => {
      this.logger.warn(`Redis unavailable (failing open to DB): ${err.message}`);
    });
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.client || this.client.status !== 'ready') return null;
    try {
      const raw = await this.client.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  async set(
    key: string,
    value: unknown,
    ttlSeconds: number = DEFAULT_TTL_SECONDS,
  ): Promise<void> {
    if (!this.client || this.client.status !== 'ready') return;
    try {
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch {
      // Fail open: ignore cache write errors
    }
  }

  async getNamespaceVersion(namespace: string): Promise<string> {
    if (!this.client || this.client.status !== 'ready') return '0';
    try {
      const val = await this.client.get(`ns_ver:${namespace}`);
      return val ?? '1';
    } catch {
      return '0';
    }
  }

  async bumpNamespaceVersion(namespace: string): Promise<void> {
    if (!this.client || this.client.status !== 'ready') return;
    try {
      await this.client.incr(`ns_ver:${namespace}`);
    } catch {
      // Fail open
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }
}

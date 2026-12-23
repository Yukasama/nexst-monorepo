/**
 * Shared ioredis connection options for the BullMQ producer (apps/api) and
 * consumer (apps/worker) sides of every queue in this package. `maxRetriesPerRequest:
 * null` is required by BullMQ. It reconnects for as long as Redis is gone: a
 * connection that gives up stays closed until the process restarts.
 */
export function createRedisConnectionOptions({ host, port }: { host: string; port: number }) {
  return {
    host,
    maxRetriesPerRequest: null,
    port,
    retryStrategy: (times: number) => Math.min(times * 200, 5000),
  };
}

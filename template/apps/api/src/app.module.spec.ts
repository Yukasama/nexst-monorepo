import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import type { TestingModule } from "@nestjs/testing";
import { Test } from "@nestjs/testing";
import { Logger } from "nestjs-pino";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppModule } from "#src/app.module.js";
import { addSecurity } from "#src/core/bootstrap/security.js";
import { addSwagger } from "#src/core/bootstrap/swagger.js";
import { PrismaService } from "#src/core/prisma/prisma.service.js";

// @if auth || worker
const { fn: mockFn } = vi.hoisted(() => ({ fn: vi.fn }));
// @endif

// @if auth
vi.mock("#src/core/auth/auth.js", () => ({
  createAuth: mockFn(() => ({ api: { getSession: mockFn() }, options: {} })),
}));
// @endif
// @if worker

vi.mock("ioredis", () => {
  const Redis = mockFn(function () {
    return {
      disconnect: mockFn().mockResolvedValue("OK"),
      off: mockFn(),
      on: mockFn(),
      ping: mockFn().mockResolvedValue("PONG"),
      quit: mockFn().mockResolvedValue("OK"),
    };
  });
  return { default: Redis, Redis };
});

vi.mock("bullmq", () => {
  function connectionLike() {
    return {
      add: mockFn(),
      close: mockFn().mockResolvedValue(undefined),
      off: mockFn(),
      on: mockFn(),
      waitUntilReady: mockFn().mockResolvedValue(undefined),
    };
  }
  return {
    FlowProducer: mockFn(connectionLike),
    Job: class Job {},
    Queue: mockFn(connectionLike),
    QueueEvents: mockFn(connectionLike),
    Worker: mockFn(connectionLike),
  };
});
// @endif

describe("appModule (wiring)", () => {
  let moduleRef: TestingModule;
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const prismaMock = {
      $connect: vi.fn(),
      $disconnect: vi.fn(),
      $on: vi.fn(),
      isHealthy: vi.fn().mockResolvedValue(true),
      onModuleDestroy: vi.fn(),
      onModuleInit: vi.fn(),
    };

    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());

    await addSecurity(app);
    app.useLogger(app.get(Logger));
    addSwagger(app);

    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await moduleRef?.close();
  });

  it("rate limits each client over REST and GraphQL in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const rest = (ip: string) =>
      app.inject({ headers: { "cf-connecting-ip": ip }, url: "/health/live" });
    const graphql = (ip: string) =>
      app.inject({
        headers: { "cf-connecting-ip": ip },
        method: "POST",
        payload: { query: "{ health }" },
        url: "/graphql",
      });

    try {
      for (let request = 0; request < 100; request++) {
        await rest("203.0.113.1");
        await graphql("203.0.113.1");
      }

      expect((await rest("203.0.113.1")).json()).toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect((await graphql("203.0.113.1")).json()).toMatchObject({
        errors: [{ extensions: { code: "TOO_MANY_REQUESTS" } }],
      });
      expect((await rest("203.0.113.2")).statusCode).toBe(200);
      expect((await graphql("203.0.113.2")).json()).toEqual({ data: { health: true } });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

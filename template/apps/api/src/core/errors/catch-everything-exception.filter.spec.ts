import type { ArgumentsHost } from "@nestjs/common";
import { HttpException, HttpStatus } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import type { TestingModule } from "@nestjs/testing";
import { Test } from "@nestjs/testing";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { AppException } from "#src/core/errors/app.exception.js";
import { CatchEverythingFilter } from "#src/core/errors/catch-everything-exception.filter.js";
import { ErrorCode } from "#src/core/errors/error-code.enum.js";
import { ContextLogger } from "#src/core/logging/context-logger.js";
import { Prisma } from "#src/generated/prisma/client.js";

const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe("catchEverythingFilter", () => {
  let filter: CatchEverythingFilter;
  let mockArgumentsHost: ArgumentsHost;
  let mockHttpAdapter: {
    getRequestUrl: Mock;
    reply: Mock;
  };
  let mockRequest: object;
  let mockResponse: object;

  beforeEach(async () => {
    mockHttpAdapter = {
      getRequestUrl: vi.fn().mockReturnValue("/test-path"),
      reply: vi.fn(),
    };

    mockRequest = {};
    mockResponse = {};

    const mockHttpArgumentsHost = {
      getNext: vi.fn(),
      getRequest: vi.fn().mockReturnValue(mockRequest),
      getResponse: vi.fn().mockReturnValue(mockResponse),
    };

    mockArgumentsHost = {
      getArgByIndex: vi.fn(),
      getArgs: vi.fn(),
      getType: vi.fn().mockReturnValue("http"),
      switchToHttp: vi.fn().mockReturnValue(mockHttpArgumentsHost),
      switchToRpc: vi.fn(),
      switchToWs: vi.fn(),
    };

    const mockHttpAdapterHost = {
      httpAdapter: mockHttpAdapter,
    };

    const mockLogger = { debug: vi.fn(), error: vi.fn(), setContext: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CatchEverythingFilter,
        { provide: ContextLogger, useValue: mockLogger },
        {
          provide: HttpAdapterHost,
          useValue: mockHttpAdapterHost,
        },
      ],
    }).compile();

    filter = module.get<CatchEverythingFilter>(CatchEverythingFilter);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("catch", () => {
    it.each([
      [HttpStatus.BAD_REQUEST, ErrorCode.BAD_REQUEST],
      [HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED],
      [HttpStatus.FORBIDDEN, ErrorCode.FORBIDDEN],
      [HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND],
      [HttpStatus.UNPROCESSABLE_ENTITY, ErrorCode.UNPROCESSABLE_ENTITY],
      [HttpStatus.TOO_MANY_REQUESTS, ErrorCode.TOO_MANY_REQUESTS],
    ])("should answer a library's %i with the generic code %s", (statusCode, code) => {
      filter.catch(new HttpException("Some prose", statusCode), mockArgumentsHost);

      expect(mockHttpAdapter.getRequestUrl).toHaveBeenCalledWith(mockRequest);
      expect(mockHttpAdapter.reply).toHaveBeenCalledWith(
        mockResponse,
        { code, path: "/test-path", statusCode, timestamp: expect.any(String) },
        statusCode,
      );
    });

    it("should handle generic errors as internal server error", () => {
      const exception = new Error("Something went wrong");

      filter.catch(exception, mockArgumentsHost);

      expect(mockHttpAdapter.reply).toHaveBeenCalledWith(
        mockResponse,
        {
          code: ErrorCode.INTERNAL_SERVER_ERROR,
          path: "/test-path",
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          timestamp: expect.any(String),
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    });

    it("should handle unknown exceptions as internal server error", () => {
      const exception = "Unknown error type";

      filter.catch(exception, mockArgumentsHost);

      expect(mockHttpAdapter.reply).toHaveBeenCalledWith(
        mockResponse,
        {
          code: ErrorCode.INTERNAL_SERVER_ERROR,
          path: "/test-path",
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          timestamp: expect.any(String),
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    });

    it("should pass an AppException's own code and params through directly", () => {
      const exception = new AppException(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND, {
        userId: "user-1",
      });

      filter.catch(exception, mockArgumentsHost);

      expect(mockHttpAdapter.reply).toHaveBeenCalledWith(
        mockResponse,
        {
          code: ErrorCode.NOT_FOUND,
          params: { userId: "user-1" },
          path: "/test-path",
          statusCode: HttpStatus.NOT_FOUND,
          timestamp: expect.any(String),
        },
        HttpStatus.NOT_FOUND,
      );
    });

    it("should omit params for an AppException that carries none", () => {
      const exception = new AppException(ErrorCode.VALIDATION_FAILED, HttpStatus.BAD_REQUEST);

      filter.catch(exception, mockArgumentsHost);

      expect(mockHttpAdapter.reply).toHaveBeenCalledWith(
        mockResponse,
        {
          code: ErrorCode.VALIDATION_FAILED,
          path: "/test-path",
          statusCode: HttpStatus.BAD_REQUEST,
          timestamp: expect.any(String),
        },
        HttpStatus.BAD_REQUEST,
      );
    });

    it("should format timestamp as ISO string", () => {
      const exception = new HttpException("Test", HttpStatus.BAD_REQUEST);
      const beforeCall = new Date().toISOString();

      filter.catch(exception, mockArgumentsHost);

      const responseBody = mockHttpAdapter.reply.mock.calls[0][1];
      const afterCall = new Date().toISOString();

      expect(responseBody.timestamp).toMatch(ISO_TIMESTAMP_RE);
      expect(responseBody.timestamp >= beforeCall).toBe(true);
      expect(responseBody.timestamp <= afterCall).toBe(true);
    });

    it.each([
      ["an AppException", new AppException(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND), "NOT_FOUND"],
      ["a library's HttpException", new HttpException("Slow down", 429), "TOO_MANY_REQUESTS"],
      ["any other error", new Error("secret"), "INTERNAL_SERVER_ERROR"],
    ])("should rethrow %s codes-only outside http", (_name, exception, code) => {
      const graphqlHost = { ...mockArgumentsHost, getType: vi.fn().mockReturnValue("graphql") };

      expect(() => {
        filter.catch(exception, graphqlHost);
      }).toThrow(expect.objectContaining({ code, message: code }));
    });

    it("should answer an uncaught unique violation with CONFLICT", () => {
      const exception = new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        clientVersion: "7.0.0",
        code: "P2002",
      });

      filter.catch(exception, mockArgumentsHost);

      expect(mockHttpAdapter.reply).toHaveBeenCalledWith(
        mockResponse,
        expect.objectContaining({ code: ErrorCode.CONFLICT }),
        HttpStatus.CONFLICT,
      );
    });

    it("should keep other Prisma errors internal", () => {
      const exception = new Prisma.PrismaClientKnownRequestError("Record not found", {
        clientVersion: "7.0.0",
        code: "P2025",
      });

      filter.catch(exception, mockArgumentsHost);

      expect(mockHttpAdapter.reply).toHaveBeenCalledWith(
        mockResponse,
        expect.objectContaining({ code: ErrorCode.INTERNAL_SERVER_ERROR }),
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    });

    it("should extract correct path from request", () => {
      mockHttpAdapter.getRequestUrl.mockReturnValue("/api/v1/users/123");
      const exception = new HttpException("Test", HttpStatus.OK);

      filter.catch(exception, mockArgumentsHost);

      const responseBody = mockHttpAdapter.reply.mock.calls[0][1];

      expect(responseBody.path).toBe("/api/v1/users/123");
    });
  });
});

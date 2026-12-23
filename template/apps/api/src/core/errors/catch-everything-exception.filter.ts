import { Catch, HttpException, HttpStatus } from "@nestjs/common";
import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { AppException } from "#src/core/errors/app.exception.js";
import { ErrorCode } from "#src/core/errors/error-code.enum.js";
import { handleError } from "#src/core/errors/error-handler.util.js";
import { ContextLogger } from "#src/core/logging/context-logger.js";
import { Prisma } from "#src/generated/prisma/client.js";

/**
 * The one exception filter: turns every failure, over REST and GraphQL, into a codes-only
 * {@link AppException} and logs the ones that are the server's fault.
 */
@Catch()
export class CatchEverythingFilter implements ExceptionFilter {
  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly logger: ContextLogger,
  ) {}

  catch(thrown: unknown, host: ArgumentsHost): void {
    const exception = toAppException(thrown);
    const statusCode = exception.getStatus();

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        { error: handleError(thrown), stack: thrown instanceof Error ? thrown.stack : undefined },
        "Unhandled exception",
      );
    }

    // GraphQL formats the rethrown error itself (`graphqlConfig.formatError`).
    if (host.getType() !== "http") {
      throw exception;
    }

    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();
    const body = {
      code: exception.code,
      params: exception.params,
      path: String(httpAdapter.getRequestUrl(ctx.getRequest())),
      statusCode,
      timestamp: new Date().toISOString(),
    };
    httpAdapter.reply(ctx.getResponse(), body, statusCode);
  }
}

/** The generic {@link ErrorCode} of a status; they share their names with `HttpStatus`. */
function codeForStatus(status: HttpStatus): ErrorCode {
  const name = HttpStatus[status];
  return name in ErrorCode ? (name as ErrorCode) : ErrorCode.INTERNAL_SERVER_ERROR;
}

function toAppException(thrown: unknown): AppException {
  if (thrown instanceof AppException) {
    return thrown;
  }
  // A unique violation no service caught is the client's conflict, not a server error.
  if (thrown instanceof Prisma.PrismaClientKnownRequestError && thrown.code === "P2002") {
    return new AppException(ErrorCode.CONFLICT, HttpStatus.CONFLICT);
  }
  const status: HttpStatus =
    thrown instanceof HttpException ? thrown.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
  return new AppException(codeForStatus(status), status);
}

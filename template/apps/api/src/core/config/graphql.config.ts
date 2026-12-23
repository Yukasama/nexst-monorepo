import { ApolloDriver } from "@nestjs/apollo";
import type { ApolloDriverConfig } from "@nestjs/apollo";
import { Logger } from "@nestjs/common";
import type { GraphQLFormattedError } from "graphql";
import { isDevelopment, isProduction, isTest } from "#src/core/config/env.js";
import { depthLimit } from "#src/core/config/graphql-depth-limit.js";
import type { AppExceptionResponse } from "#src/core/errors/app.exception.js";
import { ErrorCode } from "#src/core/errors/error-code.enum.js";

const logger = new Logger("GraphQL");

export const graphqlConfig: ApolloDriverConfig = {
  autoSchemaFile: true,
  csrfPrevention: true,
  debug: isDevelopment() || isTest(),
  driver: ApolloDriver,
  formatError: (formattedError: GraphQLFormattedError, error: unknown): GraphQLFormattedError => {
    const { extensions, locations, path } = formattedError;

    // `@nestjs/apollo` puts the `getResponse()` body of a thrown `HttpException` here.
    const thrown = extensions?.originalError as Partial<AppExceptionResponse> | undefined;
    if (thrown?.code) {
      const { code, params, statusCode } = thrown;
      return { extensions: { code, params, statusCode }, locations, message: code, path };
    }

    if (extensions?.code !== ErrorCode.INTERNAL_SERVER_ERROR) {
      return formattedError;
    }

    logger.error(
      `${path?.join(".") ?? "GraphQL"}: ${formattedError.message}`,
      error instanceof Error ? error.stack : undefined,
    );
    const code = ErrorCode.INTERNAL_SERVER_ERROR;
    return { extensions: { code }, locations, message: code, path };
  },
  graphiql: isDevelopment(),
  introspection: !isProduction(),
  persistedQueries: { ttl: 300 },
  sortSchema: true,
  validationRules: [depthLimit(7)],
};

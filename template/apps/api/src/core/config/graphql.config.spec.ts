import { GraphQLError } from "graphql";
import { graphqlConfig } from "#src/core/config/graphql.config.js";
import { ErrorCode } from "#src/core/errors/error-code.enum.js";

const format = (error: GraphQLError) => graphqlConfig.formatError!(error.toJSON(), error);

describe("graphqlConfig.formatError", () => {
  it("answers an AppException with its code and params", () => {
    const originalError = {
      code: ErrorCode.CONFLICT,
      params: { target: ["email"] },
      statusCode: 409,
    };
    const error = new GraphQLError("CONFLICT", { extensions: { originalError } });

    expect(format(error)).toMatchObject({ extensions: originalError, message: ErrorCode.CONFLICT });
  });

  it("hides the message of an unexpected error", () => {
    const error = new GraphQLError("connect ECONNREFUSED 10.0.0.1", {
      extensions: { code: "INTERNAL_SERVER_ERROR", stacktrace: ["secret"] },
    });

    expect(format(error)).toEqual({
      extensions: { code: ErrorCode.INTERNAL_SERVER_ERROR },
      message: ErrorCode.INTERNAL_SERVER_ERROR,
    });
  });

  it("passes the client's own mistakes through", () => {
    const error = new GraphQLError("Cannot query field", {
      extensions: { code: "GRAPHQL_VALIDATION_FAILED" },
    });

    expect(format(error)).toEqual(error.toJSON());
  });
});

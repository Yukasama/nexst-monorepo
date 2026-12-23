/**
 * Environment switches read where no ConfigService exists yet: decorators, module
 * setup, the logger and main.ts. Everything else goes through the schema in app.config.ts.
 */
export const isDevelopment = () => process.env.NODE_ENV === "development";

export const isProduction = () => process.env.NODE_ENV === "production";

/** E2E runs. */
export const isTest = () => process.env.NODE_ENV === "test";

export const logLevel = () => process.env.LOG_LEVEL ?? "debug";

export const port = () => process.env.PORT ?? 3001;

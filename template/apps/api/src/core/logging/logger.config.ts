import type { Params } from "nestjs-pino";
import { isDevelopment, logLevel } from "#src/core/config/env.js";

export const loggerConfig: Params = {
  pinoHttp: {
    autoLogging: false,
    formatters: {
      level: (label: string) => ({ level: label.toUpperCase() }),
    },
    level: logLevel(),
    // Every line logged during a request carries its headers; a session cookie is a credential.
    redact: ["req.headers.authorization", "req.headers.cookie"],
    ...(isDevelopment() && {
      transport: {
        options: {
          colorize: true,
          ignore: "pid,hostname,req,res,context",
          messageFormat: "[{context}] {msg}",
          singleLine: true,
          translateTime: "dd.mm.yyyy, HH:MM:ss",
        },
        target: "pino-pretty",
      },
    }),
  },
};

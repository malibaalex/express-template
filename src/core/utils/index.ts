import { env } from "./utils-env.js";
import logger from "./utils-logger.js";
export * from "./utils-constant.js";

export const Utils = {
  env,
  logger,
} as const;

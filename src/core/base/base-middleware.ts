import { Request, Response, NextFunction } from "express";

import Base from "./base.js";
import logger from "../utils/utils-logger.js";

abstract class BaseMiddleware extends Base {
  protected abstract middleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void | Promise<void>;

  public readonly handler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await this.middleware(req, res, next);
    } catch (error) {
      logger.error(
        {
          err: error,
          middleware: this.constructor.name,
        },
        "Middleware execution failed",
      );

      next(error);
    }
  };
}

export default BaseMiddleware;

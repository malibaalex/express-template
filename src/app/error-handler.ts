import { ErrorRequestHandler } from "express";
import Base from "@/core/base/base.js";

class ErrorHandler extends Base {
  public readonly handler: ErrorRequestHandler = (error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }

    return this.respond(res, "SERVER_ERROR");
  };
}

export default new ErrorHandler();

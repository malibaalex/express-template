import type { NextFunction, Request, Response } from "express";
import UserBaseMiddleware from "../lib/index.js";

class CheckExistingUserEmail extends UserBaseMiddleware {
  protected async middleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { email } = req.body as { email: string };

    const user = await this.UserService.FindByEmail.call({ email });

    if (user) {
      this.respond(res, "CONFLICT");
      return;
    }

    next();
  }
}

export default CheckExistingUserEmail;

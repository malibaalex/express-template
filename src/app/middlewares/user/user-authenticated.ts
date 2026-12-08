import type { NextFunction, Request, Response } from "express";

import UserBaseMiddleware from "../lib/index.js";

class AuthenticatedUser extends UserBaseMiddleware {
  protected async middleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const extracted = this.Token.extractAccess(req);

    if (!extracted) {
      this.respond(res, "UNAUTHORIZED", { message: "authentication required" });
      return;
    }

    const decoded = this.Token.verifyAccess(extracted.token);

    if (!decoded?.payload.sub) {
      this.respond(res, "UNAUTHORIZED", {
        message: "invalid or expired access token",
      });
      return;
    }

    // Reload from the database: the token is a snapshot from login time
    const user = await this.UserService.FindById.call({
      id: decoded.payload.sub,
    });

    if (!user || user.status !== "ACTIVE") {
      this.respond(res, "UNAUTHORIZED", {
        message: "user not found or inactive",
      });
      return;
    }

    req.currentUser = user;
    next();
  }
}

export default AuthenticatedUser;

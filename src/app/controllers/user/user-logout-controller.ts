import type { Request, Response } from "express";
import UserBaseController from "./lib/index.js";

class UserLogoutController extends UserBaseController {
  protected async module(req: Request, res: Response): Promise<Response> {
    const refreshToken = this.Token.extractRefresh(req);

    if (refreshToken) {
      await this.RefreshTokenService.Revoke.call({
        token: this.Token.hashRefresh(refreshToken),
      });
    }

    this.Cookie.clearAuthCookies(res);

    return this.respond(res, "SUCCESS");
  }
}

export default UserLogoutController;

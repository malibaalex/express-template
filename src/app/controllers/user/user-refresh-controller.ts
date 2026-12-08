import type { Request, Response } from "express";
import UserBaseController from "./lib/index.js";

class RefreshUserController extends UserBaseController {
  protected async module(req: Request, res: Response): Promise<Response> {
    const refreshToken = this.Token.extractRefresh(req);
    const payload = refreshToken
      ? this.Token.verifyRefresh(refreshToken)
      : null;

    if (!refreshToken || !payload?.sub) {
      return this.reject(res);
    }

    const hashed = this.Token.hashRefresh(refreshToken);
    const stored = await this.RefreshTokenService.FindByUserId.call({
      userId: payload.sub,
    });
    const current = stored?.find(
      (t) => t.token === hashed && t.expiresAt > new Date(),
    );

    if (!current) {
      return this.reject(res);
    }

    const user = await this.UserService.FindById.call({ id: payload.sub });

    if (!user || user.status !== "ACTIVE") {
      return this.reject(res);
    }

    const newAccessToken = this.Token.signAccess({
      payload: {
        sub: user.id,
        email: user.fullName,
        fullName: user.fullName,
        status: user.status,
      },
    });
    const newRefreshToken = this.Token.signRefresh({ sub: user.id });

    await this.RefreshTokenService.Rotate.call({
      oldToken: hashed,
      token: this.Token.hashRefresh(newRefreshToken),
      userId: user.id,
      expiresAt: new Date(
        Date.now() + this.env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN * 1000,
      ),
    });

    this.Cookie.setAccessCookie(res, newAccessToken);
    this.Cookie.setRefreshCookie(res, newRefreshToken);

    return this.respond(res, "SUCCESS");
  }

  private reject(res: Response): Response {
    this.Cookie.clearAuthCookies(res);
    return this.respond(res, "UNAUTHORIZED");
  }
}

export default RefreshUserController;

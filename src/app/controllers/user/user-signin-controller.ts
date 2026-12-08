import type { Request, Response } from "express";
import UserBaseController from "./lib/index.js";
import { SignInInput } from "@/app/validators/validator-user.js";

class SignInUserController extends UserBaseController {
  protected async module(req: Request, res: Response): Promise<Response> {
    const { email, password } = req.body as SignInInput;

    const user = await this.UserService.FindByEmail.call({ email });

    if (!user || !(await this.Password.verify(user.password, password))) {
      return this.respond(res, "UNAUTHORIZED");
    }

    if (user.status !== "ACTIVE") {
      return this.respond(res, "FORBIDDEN");
    }

    const accessToken = this.Token.signAccess({
      payload: {
        sub: user.id,
        email: user.email,
        fullName: user.fullName,
        status: user.status,
      },
    });
    const refreshToken = this.Token.signRefresh({ sub: user.id });

    await this.RefreshTokenService.Save.call({
      token: this.Token.hashRefresh(refreshToken),
      userId: user.id,
      expiresAt: new Date(
        Date.now() + this.env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN * 1000,
      ),
    });

    this.Cookie.setAccessCookie(res, accessToken);
    this.Cookie.setRefreshCookie(res, refreshToken);

    return this.respond(res, "SUCCESS", { data: this.Mapper.toPublic(user) });
  }
}

export default SignInUserController;

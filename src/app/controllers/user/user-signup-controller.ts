import type { Request, Response } from "express";

import UserBaseController from "./lib/index.js";
import { CreateUserInput } from "@/app/validators/validator-user.js";

class SignUpUserController extends UserBaseController {
  protected async module(req: Request, res: Response): Promise<Response> {
    const { email, fullName, password } = req.body as CreateUserInput;

    const existing = await this.UserService.FindByEmail.call({ email });

    if (existing) {
      return this.respond(res, "CONFLICT");
    }

    const user = await this.UserService.Create.call({
      email,
      fullName,
      password: await this.Password.hash(password),
    });

    if (!user) {
      return this.respond(res, "SERVER_ERROR");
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

    return this.respond(res, "CREATED", {
      data: this.Mapper.toPublic(user),
    });
  }
}

export default SignUpUserController;

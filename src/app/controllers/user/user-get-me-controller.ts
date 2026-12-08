import type { Request, Response } from "express";
import UserBaseController from "./lib/index.js";

class GetUserMeController extends UserBaseController {
  protected async module(req: Request, res: Response): Promise<Response> {
    const extracted = this.Token.extractAccess(req);
    const payload = extracted ? this.Token.verifyAccess(extracted.token) : null;

    if (!payload?.payload.sub) {
      return this.respond(res, "UNAUTHORIZED");
    }

    const user = await this.UserService.FindById.call({
      id: payload.payload.sub,
    });

    if (!user) {
      return this.respond(res, "UNAUTHORIZED");
    }

    return this.respond(res, "SUCCESS", { data: this.Mapper.toPublic(user) });
  }
}

export default GetUserMeController;

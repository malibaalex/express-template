import BaseController from "@/core/base/base-controller.js";
import User from "@/database/services/user/index.js";
import RefreshToken from "@/database/services/refresh-token/index.js";
import { env } from "@/core/utils/utils-env.js";
import CookieUtils from "./utils-cookie.js";
import UserMapper from "@/app/mappers/mapper-user.js";
import TokenUtils from "./utils-token.js";
import { PasswordUtil } from "./utils-password.js";

/**
 * Shared dependencies for every user/auth controller.
 * Extend this instead of importing services and helpers one by one.
 */
abstract class UserBaseController extends BaseController {
  protected readonly env = env;

  // services
  protected readonly UserService = User;
  protected readonly RefreshTokenService = RefreshToken;

  // helpers
  protected readonly Cookie = new CookieUtils(env);
  protected readonly Token = new TokenUtils(env);
  protected readonly Password = new PasswordUtil();

  // mapper
  protected readonly Mapper = new UserMapper();
}

export default UserBaseController;

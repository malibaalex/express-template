import BaseMiddleware from "@/core/base/base-middleware.js";
import User from "@/database/services/user/index.js";
import { env } from "@/core/utils/utils-env.js";
import TokenUtils from "@/app/controllers/user/lib/utils-token.js";

/**
 * Shared dependencies for every user/auth middleware.
 * Extend this instead of importing services and helpers one by one.
 */
abstract class UserBaseMiddleware extends BaseMiddleware {
  // services
  protected readonly UserService = User;

  // helpers
  protected readonly Token = new TokenUtils(env);
}

export default UserBaseMiddleware;

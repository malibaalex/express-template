import BaseRoute from "@/core/base/base-route.js";
import Validator from "@/core/base/base-validator.js";
import RateLimit from "@/core/base/rate-limit/index.js";
import AuthMiddlewares from "../middlewares/user/index.js";

import { userRules } from "@/app/validators/validator-user.js";
import UserControllers from "../controllers/user/index.js";

// Refresh/logout must live under /api/auth: the refresh cookie is scoped to that path
const AUTH_PATH = "/api/auth";

const signUpLimit = RateLimit.create({ limit: 5, minutes: 15 });
const loginLimit = RateLimit.create({ limit: 5, minutes: 15 });
const refreshLimit = RateLimit.create({ limit: 20, minutes: 5 });

const UserRoutes = [
  new BaseRoute(AUTH_PATH, {
    method: "post",
    route: "/sign-up",
    middlewares: [
      signUpLimit.middleware,
      Validator.use(...userRules.create),
      AuthMiddlewares.CheckExistingUserEmail.handler,
    ],
    controller: UserControllers.SignUp,
  }),

  new BaseRoute(AUTH_PATH, {
    method: "post",
    route: "/signIn",
    middlewares: [loginLimit.middleware, Validator.use(...userRules.signin)],
    controller: UserControllers.SignIn,
  }),

  new BaseRoute(AUTH_PATH, {
    method: "post",
    route: "/refresh",
    middlewares: [refreshLimit.middleware],
    controller: UserControllers.Refresh,
  }),

  new BaseRoute(AUTH_PATH, {
    method: "post",
    route: "/logout",
    controller: UserControllers.SignOut,
  }),

  new BaseRoute(AUTH_PATH, {
    method: "get",
    route: "/me",
    middlewares: [AuthMiddlewares.AuthenticatedUser.handler],
    controller: UserControllers.GetMe,
  }),
];

export default UserRoutes;

import AuthenticatedUser from "./user-authenticated.js";
import CheckExistingUserEmail from "./user-check-email-middleware.js";

const AuthMiddlewares = {
  AuthenticatedUser: new AuthenticatedUser(),
  CheckExistingUserEmail: new CheckExistingUserEmail(),
};

export default AuthMiddlewares;

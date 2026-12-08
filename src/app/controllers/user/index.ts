import GetUserMeController from "./user-get-me-controller.js";
import UserLogoutController from "./user-logout-controller.js";
import RefreshUserController from "./user-refresh-controller.js";
import SignInUserController from "./user-signin-controller.js";
import SignUpUserController from "./user-signup-controller.js";

const UserControllers = {
  SignUp: new SignUpUserController(),
  SignIn: new SignInUserController(),
  Refresh: new RefreshUserController(),
  GetMe: new GetUserMeController(),
  SignOut: new UserLogoutController(),
};

export default UserControllers;

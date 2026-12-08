import request from "supertest";

import App from "@/app/app.js";
import routes from "@/app/routes/index.js";

const app = new App(routes).instance;

export const api = () => request(app);

/** Use for multi-request flows that need cookie persistence (signin → refresh → signout). */
export const browser = () => request.agent(app);

export const ROUTES = {
  signUp: "/api/auth/signup",
  signIn: "/api/auth/signin",
  refresh: "/api/auth/refresh",
  signOut: "/api/auth/signout",
  me: "/api/auth/me",
};

export const newUser = () => ({
  fullName: "John Doe",
  email: `user-${crypto.randomUUID()}@example.com`,
  password: "secret123",
});

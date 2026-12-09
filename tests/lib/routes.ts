// Single place for every URL the tests hit.
export const ROUTES = {
  signUp: "/api/auth/signup",
  signIn: "/api/auth/signin",
  refresh: "/api/auth/refresh",
  signOut: "/api/auth/signout",
  me: "/api/auth/me",
} as const;

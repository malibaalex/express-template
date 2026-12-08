import type { Prisma, UserStatus } from "@/generated/prisma/client.js";

export type UserWithProfile = Prisma.UserGetPayload<{
  include: { userProfile: true };
}>;

export type RefreshTokenWithUser = Prisma.RefreshTokenGetPayload<{
  include: { user: { include: { userProfile: true } } };
}>;

export type AccessTokenData = {
  userId: string;
  email: string;
  fullName: string;
  status: UserStatus;
};

export type JwtPayload = {
  payload: AccessTokenData;
  iat: number;
  exp: number;
};

export type AccessPayload = Omit<JwtPayload, "iat" | "exp">;

export type RefreshPayload = {
  userId: string;
};

export type VerifiedRefreshPayload = RefreshPayload & {
  iat: number;
  exp: number;
};

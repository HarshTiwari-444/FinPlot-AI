import jwt, { type SignOptions } from "jsonwebtoken";
import { config } from "../config/env";

export interface JwtPayload {
  sub: string; // user id
  email: string;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn as SignOptions["expiresIn"],
  });
}

export function verifyToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, config.jwt.secret);
  if (typeof decoded === "string") {
    throw new Error("Invalid token payload");
  }
  return { sub: String(decoded.sub), email: String((decoded as jwt.JwtPayload).email ?? "") };
}

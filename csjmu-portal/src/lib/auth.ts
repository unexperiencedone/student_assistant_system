import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { supabase } from "./supabase-client";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-for-csjmu-portal";
const encoder = new TextEncoder();
const secretKey = encoder.encode(JWT_SECRET);

export async function createJwt(payload: Record<string, unknown>) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey);
}

export async function verifyJwt(token: string): Promise<JWTPayload> {
  // 1. Try to verify via Supabase Auth server first
  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (!error && user) {
      // Convert Supabase User metadata and sub to JWTPayload
      return {
        sub: user.id,
        roll_number: user.user_metadata?.roll_number || "",
        email: user.email,
        supabase_auth: true
      } as JWTPayload;
    }
  } catch (err) {
    // Fall back to local validation
  }

  // 2. Fall back to local JWT validation (useful for test scripts/runners)
  const { payload } = await jwtVerify(token, secretKey);
  return payload as JWTPayload;
}

export function getAuthToken(req: Request): string | null {
  const authorization = req.headers.get("Authorization");
  if (authorization?.startsWith("Bearer ")) {
    return authorization.slice(7);
  }
  return null;
}

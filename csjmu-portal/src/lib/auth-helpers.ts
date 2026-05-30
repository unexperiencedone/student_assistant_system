import { verifyJwt } from "./auth";
import { decodeJwt } from "jose";

/**
 * Extract the roll_number from the JWT token in a request.
 * Supports both Bearer token and cookie-based authentication.
 */
export async function getRollNumberFromRequest(req: Request): Promise<string | null> {
  try {
    let token: string | null = null;

    // 1. Try Authorization header
    const authHeader = req.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7);
    }

    // 2. Fallback to cookie
    if (!token) {
      const cookieHeader = req.headers.get("cookie");
      const match = cookieHeader?.match(/csjmu_token=([^;]+)/);
      token = match ? match[1] : null;
    }

    if (!token) return null;

    // Try verifying properly first
    try {
      const payload = await verifyJwt(token);
      if (payload.roll_number) {
        return payload.roll_number as string;
      }
      // If roll_number not in verified payload, try decoding for it
      const decoded = decodeJwt(token);
      return (decoded.roll_number as string) || null;
    } catch {
      // Fallback: just decode without verification (for Supabase tokens)
      const decoded = decodeJwt(token);
      const rollNumber = decoded.roll_number as string 
        || (decoded.user_metadata as any)?.roll_number 
        || null;
      return rollNumber;
    }
  } catch (err) {
    console.error("Failed to extract roll_number from request:", err);
    return null;
  }
}

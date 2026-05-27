import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";
import { verifyJwt } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    // Extract token
    const authHeader = req.headers.get("Authorization");
    let token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    
    if (!token) {
      const cookieHeader = req.headers.get("cookie");
      const match = cookieHeader?.match(/csjmu_token=([^;]+)/);
      token = match ? match[1] : null;
    }

    if (!token) {
      return NextResponse.json({ error: "Unauthorized access." }, { status: 401 });
    }

    const payload = await verifyJwt(token);
    const studentId = payload.sub as string;

    if (!studentId) {
      return NextResponse.json({ error: "Invalid session payload." }, { status: 401 });
    }

    // Query student_profiles under RLS context
    const profiles = await queryDb(
      `SELECT roll_number, name, programme_code, year, semester, phone, research_consent 
       FROM student_profiles 
       WHERE id = $1`,
      [studentId],
      studentId
    );

    const profile = profiles[0] || null;

    if (!profile) {
      return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
    }

    return NextResponse.json({ profile });
  } catch (err: any) {
    console.error("Profile GET route error:", err);
    return NextResponse.json({ error: err.message || "Failed to load profile." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";
import { verifyJwt } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    // 1. Authenticate user via JWT
    const authHeader = req.headers.get("Authorization");
    let token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    
    if (!token) {
      const cookieHeader = req.headers.get("cookie");
      const match = cookieHeader?.match(/csjmu_token=([^;]+)/);
      token = match ? match[1] : null;
    }

    if (!token) {
      return NextResponse.json({ error: "Unauthorized access. No session token found." }, { status: 401 });
    }

    const payload = await verifyJwt(token);
    const studentId = payload.sub as string;
    const rollNumber = payload.roll_number as string;

    if (!studentId || !rollNumber) {
      return NextResponse.json({ error: "Invalid session claims." }, { status: 401 });
    }

    // First get the student's profile under RLS
    const profiles = await queryDb(
      `SELECT programme_code, year, semester FROM student_profiles WHERE id = $1`,
      [studentId],
      studentId
    );

    const profile = profiles[0];
    
    if (!profile) {
      return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
    }

    // Now fetch subjects for that specific programme and semester (subjects is a public metadata table, no RLS needed)
    const subjects = await queryDb(
      `SELECT id, subject_name, subject_code, semester, year 
       FROM subjects 
       WHERE programme_code = $1 AND semester = $2
       ORDER BY subject_name ASC`,
      [profile.programme_code, profile.semester]
    );

    return NextResponse.json({ subjects });
  } catch (err: any) {
    console.error("Subjects GET route error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch subjects." }, { status: 500 });
  }
}

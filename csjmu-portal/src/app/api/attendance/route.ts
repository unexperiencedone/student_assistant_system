import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";
import { verifyJwt } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    // 1. Authenticate user via JWT
    const authHeader = req.headers.get("Authorization");
    let token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    
    if (!token) {
      // Fallback to cookie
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

    const records = await queryDb(
      `SELECT r.id, r.status, r.date, r.subject_id, s.subject_name, s.programme_code, s.semester
       FROM attendance_records r
       LEFT JOIN subjects s ON r.subject_id = s.id
       WHERE r.roll_number = $1
       ORDER BY r.date DESC`,
      [rollNumber],
      studentId
    );

    const formattedRecords = records.map((r) => ({
      id: r.id,
      status: r.status,
      date: r.date,
      subjects: r.subject_name ? {
        subject_name: r.subject_name,
        programme_code: r.programme_code,
        semester: r.semester,
      } : null,
    }));

    return NextResponse.json({ attendance: formattedRecords });
  } catch (err: any) {
    console.error("Attendance GET route error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch attendance." }, { status: 500 });
  }
}

export async function POST(req: Request) {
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

    const body = await req.json();
    const subjectId = Number(body?.subject_id ?? 0);
    const date = String(body?.date || "").trim();
    const status = String(body?.status || "").trim();

    if (!subjectId || !date || !status) {
      return NextResponse.json({ error: "subject_id, date, and status are required." }, { status: 400 });
    }

    const records = await queryDb(
      `INSERT INTO attendance_records (roll_number, subject_id, date, status)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (roll_number, subject_id, date) DO UPDATE 
       SET status = EXCLUDED.status
       RETURNING id, roll_number, subject_id, date, status`,
      [rollNumber, subjectId, date, status],
      studentId
    );

    const record = records[0] || null;

    if (!record) {
      return NextResponse.json({ error: "Failed to record attendance session." }, { status: 500 });
    }

    return NextResponse.json({ success: true, record });
  } catch (err: any) {
    console.error("Attendance POST route error:", err);
    return NextResponse.json({ error: err.message || "Failed to log attendance." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const programmeCode = url.searchParams.get("programme_code");
    const year = url.searchParams.get("year");
    const semester = url.searchParams.get("semester");

    let sql = `SELECT id, programme_code, year, semester, subject_name, exam_year, file_url, uploaded_by, verified, created_at
               FROM question_papers WHERE 1=1`;
    const params: any[] = [];

    if (programmeCode) {
      params.push(programmeCode);
      sql += ` AND programme_code = $${params.length}`;
    }
    if (year) {
      params.push(Number(year));
      sql += ` AND year = $${params.length}`;
    }
    if (semester) {
      params.push(Number(semester));
      sql += ` AND semester = $${params.length}`;
    }

    sql += ` ORDER BY created_at DESC`;

    const papers = await queryDb(sql, params);
    return NextResponse.json({ papers: papers || [] });
  } catch (err: any) {
    console.error("Qpapers GET route error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch question papers." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const programmeCode = String(body?.programme_code || "").trim();
    const year = Number(body?.year ?? 0);
    const semester = Number(body?.semester ?? 0);
    const subjectName = String(body?.subject_name || "").trim();
    const examYear = Number(body?.exam_year ?? 0);
    const fileUrl = String(body?.file_url || "").trim();
    const uploadedBy = String(body?.uploaded_by || "student").trim();

    if (!programmeCode || !subjectName || !year || !semester || !examYear || !fileUrl) {
      return NextResponse.json({ error: "programme_code, year, semester, subject_name, exam_year, and file_url are required." }, { status: 400 });
    }

    const id = crypto.randomUUID();
    const papers = await queryDb(
      `INSERT INTO question_papers (id, programme_code, year, semester, subject_name, exam_year, file_url, uploaded_by, verified)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, programme_code, year, semester, subject_name, exam_year, file_url, uploaded_by, verified, created_at`,
      [id, programmeCode, year, semester, subjectName, examYear, fileUrl, uploadedBy, false]
    );

    const paper = papers[0] || null;

    if (!paper) {
      return NextResponse.json({ error: "Failed to record question paper upload." }, { status: 500 });
    }

    return NextResponse.json({ success: true, paper });
  } catch (err: any) {
    console.error("Qpapers POST route error:", err);
    return NextResponse.json({ error: err.message || "Failed to upload question paper." }, { status: 500 });
  }
}

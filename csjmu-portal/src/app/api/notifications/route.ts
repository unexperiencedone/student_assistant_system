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

    // Fetch notifications (public table)
    const notices = await queryDb(
      `SELECT id, title, raw_text, scraped_at 
       FROM documents 
       WHERE doc_type = 'notification'
       ORDER BY scraped_at DESC`
    );

    // Fetch read markers under RLS constraints
    let readIds = new Set<string>();
    const reads = await queryDb(
      `SELECT doc_id FROM notification_reads WHERE roll_number = $1`,
      [rollNumber],
      studentId
    );
    if (Array.isArray(reads)) {
      readIds = new Set(reads.map((item) => String(item.doc_id)));
    }

    const formattedNotices = notices.map((notice) => ({
      id: notice.id,
      title: notice.title,
      summary: notice.raw_text?.slice(0, 220) || "",
      createdAt: notice.scraped_at,
      read: readIds.has(notice.id),
    }));

    return NextResponse.json({ notices: formattedNotices });
  } catch (err: any) {
    console.error("Notifications GET route error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch notifications." }, { status: 500 });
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
    const docId = String(body?.doc_id || "").trim();

    if (!docId) {
      return NextResponse.json({ error: "doc_id is required." }, { status: 400 });
    }

    // Insert read log under RLS constraints
    const reads = await queryDb(
      `INSERT INTO notification_reads (roll_number, doc_id)
       VALUES ($1, $2)
       ON CONFLICT (roll_number, doc_id) DO UPDATE 
       SET read_at = NOW()
       RETURNING id, roll_number, doc_id, read_at`,
      [rollNumber, docId],
      studentId
    );

    const read = reads[0] || null;

    if (!read) {
      return NextResponse.json({ error: "Failed to log notification as read." }, { status: 500 });
    }

    return NextResponse.json({ success: true, read });
  } catch (err: any) {
    console.error("Notifications POST route error:", err);
    return NextResponse.json({ error: err.message || "Failed to mark read." }, { status: 500 });
  }
}

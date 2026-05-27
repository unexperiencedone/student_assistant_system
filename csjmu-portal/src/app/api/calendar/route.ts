import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";

export async function GET() {
  try {
    const events = await queryDb(
      `SELECT id, event_name, event_type, start_date, end_date, description, applies_to
       FROM academic_calendar
       ORDER BY start_date ASC`
    );
    return NextResponse.json({ events: events || [] });
  } catch (err: any) {
    console.error("Calendar GET route error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch academic calendar." }, { status: 500 });
  }
}

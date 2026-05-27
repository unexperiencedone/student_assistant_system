import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const studentHash = String(body?.student_hash || "").trim();
    const feature = String(body?.feature || "").trim();

    if (!studentHash || !feature) {
      return NextResponse.json({ error: "student_hash and feature are required." }, { status: 400 });
    }

    const logRecord = {
      student_hash: studentHash,
      session_id: body?.session_id ? String(body.session_id) : null,
      feature,
      query_text: body?.query_text ? String(body.query_text) : null,
      query_sentiment: body?.query_sentiment ? String(body.query_sentiment) : null,
      query_sentiment_score: body?.query_sentiment_score !== undefined ? Number(body.query_sentiment_score) : null,
      response_time_ms: body?.response_time_ms !== undefined ? Number(body.response_time_ms) : null,
      retrieved_docs: Array.isArray(body?.retrieved_docs) ? body.retrieved_docs : null,
      clicked_link: Boolean(body?.clicked_link ?? false),
    };

    const logs = await queryDb(
      `INSERT INTO research_interaction_log (
         student_hash, session_id, feature, query_text, query_sentiment, 
         query_sentiment_score, response_time_ms, retrieved_docs, clicked_link
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, student_hash, session_id, feature, timestamp AS created_at`,
      [
        logRecord.student_hash,
        logRecord.session_id,
        logRecord.feature,
        logRecord.query_text,
        logRecord.query_sentiment,
        logRecord.query_sentiment_score,
        logRecord.response_time_ms,
        logRecord.retrieved_docs,
        logRecord.clicked_link,
      ]
    );

    const log = logs[0] || null;

    if (!log) {
      return NextResponse.json({ error: "Failed to record research logging telemetry." }, { status: 500 });
    }

    return NextResponse.json({ success: true, log });
  } catch (err: any) {
    console.error("Research POST route error:", err);
    return NextResponse.json({ error: err.message || "Failed to log telemetry." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getRollNumberFromRequest } from "@/lib/auth-helpers";
import { createConversation, listConversations } from "@/lib/conversations";

/**
 * GET /api/conversations — List conversations for the authenticated user
 * Query params: ?page=1&limit=50
 */
export async function GET(req: Request) {
  try {
    const rollNumber = await getRollNumberFromRequest(req);
    if (!rollNumber) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const url = new URL(req.url);
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10)));

    const result = await listConversations(rollNumber, page, limit);

    return NextResponse.json({
      conversations: result.conversations,
      total: result.total,
      page,
      limit,
    });
  } catch (err: any) {
    console.error("GET /api/conversations error:", err);
    return NextResponse.json({ error: err.message || "Failed to list conversations." }, { status: 500 });
  }
}

/**
 * POST /api/conversations — Create a new conversation
 * Body: { title?: string }
 */
export async function POST(req: Request) {
  try {
    const rollNumber = await getRollNumberFromRequest(req);
    if (!rollNumber) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    let title = "New Chat";
    try {
      const body = await req.json();
      if (body?.title) {
        title = String(body.title).trim().slice(0, 255);
      }
    } catch {
      // No body or invalid JSON — use default title
    }

    const conversation = await createConversation(rollNumber, title);

    return NextResponse.json({ conversation }, { status: 201 });
  } catch (err: any) {
    console.error("POST /api/conversations error:", err);
    return NextResponse.json({ error: err.message || "Failed to create conversation." }, { status: 500 });
  }
}

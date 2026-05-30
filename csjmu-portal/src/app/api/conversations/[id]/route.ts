import { NextResponse } from "next/server";
import { getRollNumberFromRequest } from "@/lib/auth-helpers";
import { getConversation, getMessages, renameConversation, deleteConversation } from "@/lib/conversations";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/conversations/:id — Get conversation with all messages
 */
export async function GET(req: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const rollNumber = await getRollNumberFromRequest(req);
    if (!rollNumber) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const conversation = await getConversation(id, rollNumber);
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const messages = await getMessages(id, rollNumber);

    return NextResponse.json({ conversation, messages });
  } catch (err: any) {
    console.error("GET /api/conversations/[id] error:", err);
    return NextResponse.json({ error: err.message || "Failed to load conversation." }, { status: 500 });
  }
}

/**
 * PATCH /api/conversations/:id — Rename conversation
 * Body: { title: string }
 */
export async function PATCH(req: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const rollNumber = await getRollNumberFromRequest(req);
    if (!rollNumber) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await req.json();
    const title = String(body?.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Title is required." }, { status: 400 });
    }

    const updated = await renameConversation(id, rollNumber, title.slice(0, 255));
    if (!updated) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    return NextResponse.json({ conversation: updated });
  } catch (err: any) {
    console.error("PATCH /api/conversations/[id] error:", err);
    return NextResponse.json({ error: err.message || "Failed to rename conversation." }, { status: 500 });
  }
}

/**
 * DELETE /api/conversations/:id — Delete conversation (cascade deletes messages)
 */
export async function DELETE(req: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const rollNumber = await getRollNumberFromRequest(req);
    if (!rollNumber) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const deleted = await deleteConversation(id, rollNumber);
    if (!deleted) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("DELETE /api/conversations/[id] error:", err);
    return NextResponse.json({ error: err.message || "Failed to delete conversation." }, { status: 500 });
  }
}

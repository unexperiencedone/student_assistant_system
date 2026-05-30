import { NextResponse } from "next/server";
import { getRollNumberFromRequest } from "@/lib/auth-helpers";
import { getConversation, addMessage } from "@/lib/conversations";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * POST /api/conversations/:id/messages — Add a message to a conversation
 * Body: { role: "user" | "assistant", content: string, sources?: any[] }
 */
export async function POST(req: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const rollNumber = await getRollNumberFromRequest(req);
    if (!rollNumber) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    // Verify conversation ownership
    const conversation = await getConversation(id, rollNumber);
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const body = await req.json();
    const role = String(body?.role || "").trim();
    const content = String(body?.content || "").trim();
    const sources = Array.isArray(body?.sources) ? body.sources : [];

    if (!role || !content) {
      return NextResponse.json({ error: "Role and content are required." }, { status: 400 });
    }

    if (!["user", "assistant", "system"].includes(role)) {
      return NextResponse.json({ error: "Invalid role. Must be user, assistant, or system." }, { status: 400 });
    }

    const message = await addMessage(id, role, content, sources);

    return NextResponse.json({ message }, { status: 201 });
  } catch (err: any) {
    console.error("POST /api/conversations/[id]/messages error:", err);
    return NextResponse.json({ error: err.message || "Failed to add message." }, { status: 500 });
  }
}

import { queryDb } from "./supabase";
import { bedrockComplete } from "./bedrock";
import crypto from "crypto";

// ═══════════════════════════════════════════
// Conversation CRUD Service Layer
// ═══════════════════════════════════════════

/**
 * Create a new conversation for a student.
 */
export async function createConversation(
  rollNumber: string,
  title: string = "New Chat"
): Promise<{ id: string; roll_number: string; title: string; created_at: string; updated_at: string }> {
  const id = crypto.randomUUID();
  const rows = await queryDb(
    `INSERT INTO conversations (id, roll_number, title)
     VALUES ($1, $2, $3)
     RETURNING id, roll_number, title, created_at, updated_at`,
    [id, rollNumber, title]
  );
  return rows[0];
}

/**
 * List conversations for a student, paginated, sorted by most recent.
 */
export async function listConversations(
  rollNumber: string,
  page: number = 1,
  limit: number = 50
): Promise<{ conversations: any[]; total: number }> {
  const offset = (page - 1) * limit;

  const countResult = await queryDb(
    `SELECT COUNT(*) as total FROM conversations WHERE roll_number = $1`,
    [rollNumber]
  );
  const total = parseInt(countResult[0]?.total || "0", 10);

  const conversations = await queryDb(
    `SELECT id, roll_number, title, created_at, updated_at
     FROM conversations
     WHERE roll_number = $1
     ORDER BY updated_at DESC
     LIMIT $2 OFFSET $3`,
    [rollNumber, limit, offset]
  );

  return { conversations, total };
}

/**
 * Get a single conversation with ownership validation.
 */
export async function getConversation(
  id: string,
  rollNumber: string
): Promise<any | null> {
  const rows = await queryDb(
    `SELECT id, roll_number, title, created_at, updated_at
     FROM conversations
     WHERE id = $1 AND roll_number = $2`,
    [id, rollNumber]
  );
  return rows[0] || null;
}

/**
 * Get all messages in a conversation.
 */
export async function getMessages(
  conversationId: string,
  rollNumber: string
): Promise<any[]> {
  // Verify ownership first
  const conv = await getConversation(conversationId, rollNumber);
  if (!conv) return [];

  const messages = await queryDb(
    `SELECT id, conversation_id, role, content, sources, created_at
     FROM messages
     WHERE conversation_id = $1
     ORDER BY created_at ASC`,
    [conversationId]
  );
  return messages;
}

/**
 * Add a message to a conversation.
 */
export async function addMessage(
  conversationId: string,
  role: string,
  content: string,
  sources: any[] = []
): Promise<any> {
  const id = crypto.randomUUID();
  const rows = await queryDb(
    `INSERT INTO messages (id, conversation_id, role, content, sources)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, conversation_id, role, content, sources, created_at`,
    [id, conversationId, role, content, JSON.stringify(sources)]
  );

  // Update conversation's updated_at timestamp
  await queryDb(
    `UPDATE conversations SET updated_at = NOW() WHERE id = $1`,
    [conversationId]
  );

  return rows[0];
}

/**
 * Rename a conversation (with ownership validation).
 */
export async function renameConversation(
  id: string,
  rollNumber: string,
  title: string
): Promise<any | null> {
  const rows = await queryDb(
    `UPDATE conversations
     SET title = $1, updated_at = NOW()
     WHERE id = $2 AND roll_number = $3
     RETURNING id, roll_number, title, created_at, updated_at`,
    [title, id, rollNumber]
  );
  return rows[0] || null;
}

/**
 * Delete a conversation (with ownership validation). Cascade deletes messages.
 */
export async function deleteConversation(
  id: string,
  rollNumber: string
): Promise<boolean> {
  const rows = await queryDb(
    `DELETE FROM conversations
     WHERE id = $1 AND roll_number = $2
     RETURNING id`,
    [id, rollNumber]
  );
  return rows.length > 0;
}

/**
 * Auto-generate a short conversation title from the first user message.
 * Uses the LLM to create a concise 3-6 word title.
 */
export async function generateTitle(firstMessage: string): Promise<string> {
  try {
    const prompt = `Generate a very short conversation title (3-6 words max) for a student chat that starts with this message. Return ONLY the title text, nothing else:\n\n"${firstMessage.slice(0, 200)}"`;
    const systemPrompt = "You are a title generator. Return only a short title, 3-6 words, no quotes, no punctuation at the end, no explanation.";
    
    const title = await bedrockComplete(prompt, systemPrompt);
    // Clean up: remove quotes, trim, limit length
    const cleaned = title.replace(/["']/g, "").trim().slice(0, 100);
    return cleaned || "New Chat";
  } catch (err) {
    console.error("Failed to generate conversation title:", err);
    // Fallback: use first few words of the message
    const words = firstMessage.trim().split(/\s+/).slice(0, 5).join(" ");
    return words.length > 0 ? words : "New Chat";
  }
}

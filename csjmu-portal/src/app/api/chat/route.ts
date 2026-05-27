import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";
import { embedText } from "@/lib/embeddings";
import { bedrockComplete } from "@/lib/bedrock";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const query = String(body?.query || "").trim();
    const isHinglish = Boolean(body?.hinglish ?? false);

    if (!query) {
      return NextResponse.json({ error: "Query text is required." }, { status: 400 });
    }

    // 1. Generate Query Vector Embedding using Bedrock Titan (1536-dim)
    let embedding: number[];
    try {
      embedding = await embedText(query);
    } catch (embedError) {
      console.error("Embedding generation failed:", embedError);
      return NextResponse.json({ error: "Failed to process text query embeddings." }, { status: 500 });
    }

    // 2. Query vector store from the 'syllabus' table
    let matchingChunks: any[] = [];
    try {
      matchingChunks = await queryDb(
        `SELECT id, content, file_name, department, degree, 1 - (embedding <=> $1::vector) as similarity
         FROM syllabus
         WHERE 1 - (embedding <=> $1::vector) > $2
         ORDER BY embedding <=> $1::vector ASC
         LIMIT $3`,
        [`[${embedding.join(",")}]`, 0.20, 4]
      );
    } catch (dbError: any) {
      console.error("Database query failed:", dbError);
      return NextResponse.json({ error: dbError.message || "Failed to search vector store." }, { status: 500 });
    }

    // 3. Format sources from retrieved syllabus chunks
    let sources: Array<{ doc_id: string; title: string; doc_type: string; file_url: string; snippet: string }> = [];
    if (matchingChunks.length > 0) {
      sources = matchingChunks.map((chunk: any) => {
        // Clean output: remove headers if present, extract actual content
        const parts = chunk.content.split("\n\nContent:\n");
        const snippet = parts.length > 1 ? parts[1] : chunk.content;
        return {
          doc_id: String(chunk.id),
          title: chunk.file_name || "Syllabus Segment",
          doc_type: "Syllabus",
          file_url: "#",
          snippet: snippet,
        };
      });
    }

    // 4. Synthesize Context for LLM
    const contextText = matchingChunks
      .map((chunk: any, index: number) => `Source [${index + 1}]:\n${chunk.content}`)
      .join("\n\n");

    const systemPrompt = isHinglish
      ? "You are an empathetic college senior tutoring a student. Explain the syllabus concepts and answers using conversational Hinglish (Hindi written in Roman script mixed with English). Use real-life household analogies (e.g. comparing database indexes to a book's index page, or backpropagation to adjusting the seasoning in a curry after tasting it). Provide concise, clear, and helpful answers strictly based on the provided context."
      : "You are a helpful academic assistant for CSJMU university students. Provide concise, clear, and helpful answers strictly based on the provided context. Cite the sources where appropriate (e.g., \"[1]\").";

    const prompt = `You are an official college student assistant. Review the syllabus context below and answer the question.

<context>
${contextText}
</context>

Question: ${query}
Answer:`;

    // 5. Complete completion via Bedrock Mistral
    let answer = "Unable to generate an answer at this time.";
    try {
      answer = await bedrockComplete(prompt, systemPrompt);
    } catch (generationError) {
      console.error("Bedrock generation error:", generationError);
      answer = "System is experiencing high load. Please try again in a few minutes.";
    }

    return NextResponse.json({
      answer,
      query,
      sources,
    });
  } catch (err: any) {
    console.error("Unexpected error in chat route:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

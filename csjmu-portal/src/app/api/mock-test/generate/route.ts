import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";
import { embedText } from "@/lib/embeddings";
import { groqComplete } from "@/lib/groq";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const subject = String(body?.subject || "General").trim();
    const topic = String(body?.topic || "Overview").trim();

    // 1. Vector Search for relevant syllabus context
    let contextText = "";
    try {
      const queryText = `${subject} ${topic} syllabus modules exams`;
      const embedding = await embedText(queryText);
      const chunks = await queryDb(
        `SELECT chunk_text 
         FROM search_document_chunks($1::float8[], $2)`,
        [embedding, 4]
      );

      if (Array.isArray(chunks) && chunks.length > 0) {
        contextText = chunks.map((c: any) => c.chunk_text).join("\n\n");
      }
    } catch (searchError) {
      console.warn("Context search failed, generating generic questions:", searchError);
    }

    // 2. Generate Prompt for structured JSON output
    const prompt = `Based strictly on the following CSJMU curriculum details, generate a set of exactly 5 educational multiple choice questions (MCQs) for ${subject} related to "${topic}".

Context details:
${contextText || "Syllabus details for " + subject + " - " + topic}

Generate exactly 5 questions.
Return ONLY a valid JSON array of objects, with no extra text, no HTML tags, and no markdown formatting (do NOT wrap it in \`\`\`json).
Each question object must contain:
1. "question": string
2. "options": array of 4 strings
3. "answer": string (must exactly match one of the 4 options)

Example format:
[
  {
    "question": "What is paging?",
    "options": ["Memory allocation technique", "Process scheduler", "File storage layout", "Network protocol"],
    "answer": "Memory allocation technique"
  }
]`;

    // 3. Request LLM Completion
    let jsonText = "";
    try {
      jsonText = await groqComplete(prompt);
      
      // Clean up markdown block wraps if the LLM generated them despite instructions
      if (jsonText.includes("```")) {
        const matches = jsonText.match(/```(?:json)?([\s\S]*?)```/);
        if (matches && matches[1]) {
          jsonText = matches[1].trim();
        }
      }
      
      // Secondary filter to isolate JSON arrays
      const startIdx = jsonText.indexOf("[");
      const endIdx = jsonText.lastIndexOf("]");
      if (startIdx !== -1 && endIdx !== -1) {
        jsonText = jsonText.slice(startIdx, endIdx + 1);
      }
    } catch (llmError) {
      console.error("LLM completion failed:", llmError);
    }

    // 4. Parse JSON
    let questions = [];
    try {
      questions = JSON.parse(jsonText);
    } catch (parseError) {
      console.error("JSON parsing failed, returning fallback questions. Text was:", jsonText);
      
      // Fallback questions if JSON parsing fails
      questions = [
        {
          question: `What is the primary objective of studying ${subject}?`,
          options: ["Practical core engineering concepts", "Abstract theory only", "Skipping lectures", "None of the above"],
          answer: "Practical core engineering concepts"
        },
        {
          question: `Which area is crucial when preparing for exams in ${topic}?`,
          options: ["Exam patterns & syllabus blueprints", "Social media reviews", "Class chat boards", "Failing assignments"],
          answer: "Exam patterns & syllabus blueprints"
        },
        {
          question: `How does the CSJMU Assistant help you with ${subject}?`,
          options: ["Using AI vectors to study syllabus chunks", "Automating class skip logs", "Managing grade modifications", "None of the above"],
          answer: "Using AI vectors to study syllabus chunks"
        }
      ];
    }

    return NextResponse.json({
      subject,
      topic,
      questions,
      max_score: questions.length,
    });
  } catch (err: any) {
    console.error("MCQ generation endpoint error:", err);
    return NextResponse.json({ error: err.message || "Failed to generate mock test." }, { status: 500 });
  }
}

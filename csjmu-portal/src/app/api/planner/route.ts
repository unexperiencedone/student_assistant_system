import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";
import { bedrockComplete } from "@/lib/bedrock";

function getDegreeAndDept(programmeCode: string): { degree: string; department: string } {
  const code = programmeCode.toUpperCase().trim();
  if (code === "BCA") {
    return { degree: "BCA", department: "CSE" };
  } else if (code.includes("CSE-AI")) {
    return { degree: "BTech", department: "CSE-AI" };
  } else if (code.startsWith("B.TECH CSE") || code === "CSE") {
    return { degree: "BTech", department: "CSE" };
  } else if (code === "B.TECH IT" || code === "IT") {
    return { degree: "BTech", department: "CSE" };
  } else if (code.startsWith("B.TECH ECE") || code === "ECE") {
    return { degree: "BTech", department: "ECE" };
  } else if (code.startsWith("B.TECH MEE") || code.includes("MEE") || code.includes("MECHANICAL")) {
    return { degree: "BTech", department: "Mechanical/MEE" };
  } else if (code.startsWith("B.TECH CHE") || code.includes("CHE") || code.includes("CHEMICAL")) {
    return { degree: "BTech", department: "CHE" };
  } else if (code.startsWith("B.TECH MSME") || code.includes("MSME") || code.includes("METALLURGY")) {
    return { degree: "BTech", department: "MSME" };
  } else if (code.startsWith("B.DES") || code === "BDES" || code === "DESIGN") {
    return { degree: "BDes", department: "Design" };
  } else if (code.startsWith("B.VOC") || code === "BVOC") {
    return { degree: "BVoc", department: "Design" };
  }
  return { degree: "BTech", department: "General" };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const programmeCode = String(body?.programme_code || "").trim();
    const semester = Number(body?.semester ?? 1);
    const days = Number(body?.days ?? 5);

    if (!programmeCode || !semester || !days) {
      return NextResponse.json({ error: "programme_code, semester, and days are required." }, { status: 400 });
    }

    if (days <= 1) {
      return NextResponse.json({ error: "Too little time! Spend the remaining hours revising mock quizzes." }, { status: 400 });
    }

    const { degree, department } = getDegreeAndDept(programmeCode);

    // 1. Fetch relevant courses
    const courses = await queryDb(
      `SELECT course_code, course_title FROM courses 
       WHERE degree = $1 AND department = $2 AND semester = $3`,
      [degree, department, semester]
    );

    if (courses.length === 0) {
      return NextResponse.json({ error: `No courses found for ${degree} ${department} Sem ${semester}.` }, { status: 404 });
    }

    // 2. Fetch all syllabus chunks for these courses
    const courseCodes = courses.map((c) => c.course_code);
    const syllabusEntries = await queryDb(
      `SELECT course_code, content FROM syllabus 
       WHERE course_code = ANY($1)`,
      [courseCodes]
    );

    // Group syllabus contents by course code
    const courseSyllabi: Record<string, string[]> = {};
    syllabusEntries.forEach((item) => {
      const code = item.course_code;
      if (!courseSyllabi[code]) {
        courseSyllabi[code] = [];
      }
      courseSyllabi[code].push(item.content);
    });

    // Condense syllabus content for the LLM prompt (e.g. first 2 chunks)
    let syllabusSummaryText = "";
    courses.forEach((c) => {
      const code = c.course_code;
      const chunks = courseSyllabi[code] || ["No detailed syllabus chunks uploaded for this course code."];
      const condensedSyllabus = chunks.slice(0, 2).join("\n");
      syllabusSummaryText += `\n--- Course: ${code} - ${c.course_title} ---\n${condensedSyllabus}\n`;
    });

    // 3. Construct study plan compilation prompt
    const systemPrompt = "You are a master academic study coordinator for CSJMU university. Distribute the workload logically.";

    const prompt = `You are a master academic study coordinator. 
Your task is to organize a day-by-day study schedule for a student preparing for their sessional exams.

Constraints:
* Total Study Days: ${days} Days.
* Target Course Syllabus to Cover:
${syllabusSummaryText}

Schedule Design Criteria:
1. Divide the topics logically across Days 1 to ${days - 1}.
2. Reserve the final day (Day ${days}) ENTIRELY for revision and taking mock exams.
3. Be specific. Mention unit names and course codes (e.g., MTHS101, ISCS101) in the schedule.
4. Format your response cleanly in Markdown as a readable calendar checklist list. Do not output conversational preamble. Start directly with the Markdown plan.`;

    // 4. Call Bedrock converse API
    let plan = "Unable to compile study calendar at this time.";
    try {
      plan = await bedrockComplete(prompt, systemPrompt);
    } catch (bedrockError) {
      console.error("Bedrock compilation failed:", bedrockError);
      return NextResponse.json({ error: "Failed to generate study plan via Bedrock." }, { status: 500 });
    }

    return NextResponse.json({ plan });
  } catch (err: any) {
    console.error("Planner API error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

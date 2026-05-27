import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";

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

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const programmeCode = url.searchParams.get("programme_code");
    const semester = Number(url.searchParams.get("semester") || 1);

    if (!programmeCode) {
      return NextResponse.json({ error: "programme_code parameter is required" }, { status: 400 });
    }

    const { degree, department } = getDegreeAndDept(programmeCode);

    // Query courses table
    const courses = await queryDb(
      `SELECT id, course_code, course_title, credits, periods_l, periods_t, periods_p
       FROM courses
       WHERE degree = $1 AND department = $2 AND semester = $3
       ORDER BY course_code ASC`,
      [degree, department, semester]
    );

    return NextResponse.json({ courses });
  } catch (err: any) {
    console.error("Courses API error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch courses" }, { status: 500 });
  }
}

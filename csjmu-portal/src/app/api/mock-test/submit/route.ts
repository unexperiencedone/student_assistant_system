import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const body = await req.json();
  const answers = body?.answers ?? {};
  const questions = body?.questions ?? [];

  if (!Array.isArray(questions) || questions.length === 0) {
    return NextResponse.json({ error: "Questions are required." }, { status: 400 });
  }

  const score = questions.reduce((sum: number, item: any, index: number) => {
    const response = String(answers[index] || "").trim().toUpperCase();
    return response === String(item.answer).trim().toUpperCase() ? sum + 1 : sum;
  }, 0);

  return NextResponse.json({
    score,
    max_score: questions.length,
    percentage: Math.round((score / questions.length) * 100),
  });
}

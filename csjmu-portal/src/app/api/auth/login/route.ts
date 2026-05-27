import { NextResponse } from "next/server";
import { createJwt } from "@/lib/auth";
import { queryDb } from "@/lib/supabase";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rollNumber = String(body?.roll_number || "").trim();

    if (!rollNumber) {
      return NextResponse.json({ error: "Roll number is required." }, { status: 400 });
    }

    const profiles = await queryDb(
      `SELECT id, roll_number, name, programme_code, year, semester, phone, research_consent 
       FROM student_profiles 
       WHERE roll_number = $1`,
      [rollNumber]
    );

    const profile = profiles[0] || null;

    if (!profile) {
      return NextResponse.json({ error: "Student profile not found. Please create an account first." }, { status: 404 });
    }

    // Include the student's UUID in the sub claim of the JWT to enforce RLS
    const token = await createJwt({ 
      sub: profile.id,
      roll_number: profile.roll_number 
    });
    
    const response = NextResponse.json({ token, profile });
    
    // Set cookie for middleware validation
    response.cookies.set("csjmu_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });
    
    return response;
  } catch (err: any) {
    console.error("Login route error:", err);
    return NextResponse.json({ error: err.message || "Login failed." }, { status: 500 });
  }
}

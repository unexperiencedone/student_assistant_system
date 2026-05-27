import { NextResponse } from "next/server";
import { queryDb } from "@/lib/supabase";
import { supabase } from "@/lib/supabase-client";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rollNumber = String(body?.roll_number || "").trim();

    if (!rollNumber) {
      return NextResponse.json({ error: "Roll number is required." }, { status: 400 });
    }

    // Look up the profile to find the email in the auth users schema
    const profiles = await queryDb(
      `SELECT p.roll_number, u.email 
       FROM student_profiles p
       JOIN auth.users u ON p.id = u.id
       WHERE p.roll_number = $1`,
      [rollNumber]
    );

    const profile = profiles[0] || null;

    if (!profile || !profile.email) {
      return NextResponse.json({ 
        error: "Roll number not associated with any active student account. Please Register instead." 
      }, { status: 404 });
    }

    // Trigger Supabase OTP passwordless email delivery
    const { error } = await supabase.auth.signInWithOtp({
      email: profile.email,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, email: profile.email });
  } catch (err: any) {
    console.error("OTP route error:", err);
    return NextResponse.json({ error: err.message || "Failed to trigger OTP." }, { status: 500 });
  }
}

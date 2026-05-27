import { NextResponse } from "next/server";
import { createJwt } from "@/lib/auth";
import { queryDb } from "@/lib/supabase";
import crypto from "crypto";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rollNumber = String(body?.roll_number || "").trim();
    const name = String(body?.name || "").trim();
    const programme = String(body?.programme_code || "").trim();
    const year = Number(body?.year ?? 1);
    const semester = Number(body?.semester ?? 1);
    const phone = String(body?.phone || "").trim();
    const researchConsent = Boolean(body?.research_consent ?? false);

    if (!rollNumber || !name || !programme) {
      return NextResponse.json({ error: "Roll number, name, and programme are required." }, { status: 400 });
    }

    // Check if profile already exists
    const existing = await queryDb(
      `SELECT id, roll_number, name FROM student_profiles WHERE roll_number = $1`,
      [rollNumber]
    );

    let profile = existing[0] || null;

    if (!profile) {
      // 1. Generate new UUID for the auth student
      const userId = crypto.randomUUID();
      const studentEmail = `${rollNumber.toLowerCase()}@student.csjmu.ac.in`;

      // 2. Insert into auth.users (Superuser write bypasses REST API)
      await queryDb(
        `INSERT INTO auth.users (
          id, 
          instance_id, 
          email, 
          encrypted_password, 
          email_confirmed_at, 
          role, 
          aud, 
          raw_app_meta_data, 
          raw_user_meta_data, 
          created_at, 
          updated_at
        )
        VALUES (
          $1, 
          '00000000-0000-0000-0000-000000000000', 
          $2, 
          '$2a$10$Z3U6Gq5YpXU8/yvX3F.2aOpH6QZ/K4z3P9R3wWn3F1iT4F3sL7g9C', -- Default hash
          NOW(), 
          'authenticated', 
          'authenticated', 
          '{"provider": "email", "providers": ["email"]}', 
          $3, 
          NOW(), 
          NOW()
        )`,
        [
          userId, 
          studentEmail, 
          JSON.stringify({ 
            roll_number: rollNumber, 
            name, 
            programme_code: programme, 
            year, 
            semester, 
            phone, 
            research_consent: researchConsent 
          })
        ]
      );

      // Fetch the auto-onboarded profile populated by the trigger
      const newProfiles = await queryDb(
        `SELECT roll_number, name, programme_code, year, semester, phone, research_consent 
         FROM student_profiles 
         WHERE id = $1`,
        [userId]
      );
      profile = newProfiles[0] || null;
    } else {
      // Update existing profile details
      const updated = await queryDb(
        `UPDATE student_profiles 
         SET name = $1, 
             programme_code = $2, 
             year = $3, 
             semester = $4, 
             phone = $5, 
             research_consent = $6
         WHERE roll_number = $7
         RETURNING roll_number, name, programme_code, year, semester, phone, research_consent`,
        [name, programme, year, semester, phone || null, researchConsent, rollNumber]
      );
      profile = updated[0] || null;
    }

    if (!profile) {
      return NextResponse.json({ error: "Failed to record student profile." }, { status: 500 });
    }

    // Create a local custom JWT for session validation
    const token = await createJwt({ roll_number: profile.roll_number });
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
    console.error("Register route error:", err);
    return NextResponse.json({ error: err.message || "Registration failed." }, { status: 500 });
  }
}

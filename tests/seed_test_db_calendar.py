import psycopg2

# Connection settings for the test database (from mistral_talk.py)
DB_HOST = "db.ihszpvfiqfuqqpjgqmhp.supabase.co"
DB_NAME = "postgres"
DB_USER = "postgres"
DB_PASSWORD = "csjmu@2026@python"
DB_PORT = "5432"

CALENDAR_EVENTS = [
    # --- CSJMU Academic Calendar Events (2026) ---
    {
        "event_name": "Fee Submission (Odd Semester 2026-27)",
        "event_type": "fee_deadline",
        "start_date": "2026-07-01",
        "end_date": "2026-07-15",
        "applies_to": ["ALL"],
        "description": "Deadline window for odd semester fee submission and course enrollment registration."
    },
    {
        "event_name": "Orientation for 1st Year Students",
        "event_type": "semester_start",
        "start_date": "2026-07-15",
        "end_date": "2026-07-17",
        "applies_to": ["BTech", "BDes", "BVoc", "BCA", "Diploma", "MSc", "MTech"],
        "description": "Induction programs and orientation sessions for incoming first year students."
    },
    {
        "event_name": "Departmental Course Registration (2nd Year onwards)",
        "event_type": "other",
        "start_date": "2026-07-18",
        "end_date": "2026-07-18",
        "applies_to": ["ALL"],
        "description": "Course registration in respective department offices for senior batches."
    },
    {
        "event_name": "Commencement of Classes",
        "event_type": "semester_start",
        "start_date": "2026-07-20",
        "end_date": "2026-07-20",
        "applies_to": ["ALL"],
        "description": "Academic classes start for the ODD Semester 2026-27."
    },
    {
        "event_name": "Quiz 1 Week",
        "event_type": "exam",
        "start_date": "2026-08-17",
        "end_date": "2026-08-22",
        "applies_to": ["ALL"],
        "description": "First set of evaluations scheduled by individual course instructors."
    },
    {
        "event_name": "Cultural, Literary & Artistic Events (Department Level)",
        "event_type": "other",
        "start_date": "2026-08-31",
        "end_date": "2026-09-05",
        "applies_to": ["ALL"],
        "description": "Department-level creative events, debate competitions, and creative exhibitions."
    },
    {
        "event_name": "Mid-Semester Examinations",
        "event_type": "exam",
        "start_date": "2026-09-21",
        "end_date": "2026-09-26",
        "applies_to": ["ALL"],
        "description": "Mid-Semester theory and practical exams."
    },
    {
        "event_name": "Interdepartmental Sports Week",
        "event_type": "other",
        "start_date": "2026-10-05",
        "end_date": "2026-10-10",
        "applies_to": ["ALL"],
        "description": "Annual sports week matches across all campus departments."
    },
    {
        "event_name": "Quiz 2 Week",
        "event_type": "exam",
        "start_date": "2026-10-30",
        "end_date": "2026-11-05",
        "applies_to": ["ALL"],
        "description": "Second set of academic evaluation quizzes."
    },
    {
        "event_name": "Diwali Break / Holidays",
        "event_type": "holiday",
        "start_date": "2026-11-06",
        "end_date": "2026-11-12",
        "applies_to": ["ALL"],
        "description": "University closed for Deepawali break and holidays."
    },
    {
        "event_name": "Yuva Mahotsav (Youth Festival)",
        "event_type": "other",
        "start_date": "2026-11-13",
        "end_date": "2026-11-15",
        "applies_to": ["ALL"],
        "description": "Annual central university youth festival celebrations."
    },
    {
        "event_name": "Last Day of Classes",
        "event_type": "semester_end",
        "start_date": "2026-11-21",
        "end_date": "2026-11-21",
        "applies_to": ["ALL"],
        "description": "End of teaching classes. Admit cards issued to eligible students (requires >75% attendance)."
    },
    {
        "event_name": "End Semester Examinations",
        "event_type": "exam",
        "start_date": "2026-11-25",
        "end_date": "2026-12-12",
        "applies_to": ["ALL"],
        "description": "Main end-semester theory and practical exams."
    },
    {
        "event_name": "Last Day of Showing Evaluated Answer Copies",
        "event_type": "other",
        "start_date": "2026-12-19",
        "end_date": "2026-12-19",
        "applies_to": ["ALL"],
        "description": "Review session of graded end-semester answer copies."
    },
    {
        "event_name": "Odd Semester Result Declaration",
        "event_type": "result",
        "start_date": "2026-12-24",
        "end_date": "2026-12-24",
        "applies_to": ["ALL"],
        "description": "Official declaration of results on the university web portal."
    },
    
    # --- Standard North Indian Holidays (2026) ---
    {
        "event_name": "Muharram",
        "event_type": "holiday",
        "start_date": "2026-07-26",
        "end_date": "2026-07-26",
        "applies_to": ["ALL"],
        "description": "Gazetted Holiday: Muharram."
    },
    {
        "event_name": "Independence Day",
        "event_type": "holiday",
        "start_date": "2026-08-15",
        "end_date": "2026-08-15",
        "applies_to": ["ALL"],
        "description": "National Holiday: Independence Day of India."
    },
    {
        "event_name": "Raksha Bandhan",
        "event_type": "holiday",
        "start_date": "2026-08-28",
        "end_date": "2026-08-28",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Raksha Bandhan."
    },
    {
        "event_name": "Krishna Janmashtami",
        "event_type": "holiday",
        "start_date": "2026-09-03",
        "end_date": "2026-09-03",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Janmashtami."
    },
    {
        "event_name": "Eid-e-Milad",
        "event_type": "holiday",
        "start_date": "2026-09-15",
        "end_date": "2026-09-15",
        "applies_to": ["ALL"],
        "description": "Gazetted Holiday: Milad-un-Nabi."
    },
    {
        "event_name": "Mahatma Gandhi Jayanti",
        "event_type": "holiday",
        "start_date": "2026-10-02",
        "end_date": "2026-10-02",
        "applies_to": ["ALL"],
        "description": "National Holiday: Gandhi Jayanti."
    },
    {
        "event_name": "Maha Navami (Dussehra)",
        "event_type": "holiday",
        "start_date": "2026-10-19",
        "end_date": "2026-10-19",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Dussehra Maha Navami."
    },
    {
        "event_name": "Vijayadashami (Dussehra)",
        "event_type": "holiday",
        "start_date": "2026-10-20",
        "end_date": "2026-10-20",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Vijayadashami / Dussehra."
    },
    {
        "event_name": "Karwa Chauth",
        "event_type": "holiday",
        "start_date": "2026-10-28",
        "end_date": "2026-10-28",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Karwa Chauth."
    },
    {
        "event_name": "Diwali Eve / Dhanteras",
        "event_type": "holiday",
        "start_date": "2026-11-07",
        "end_date": "2026-11-07",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Dhanteras."
    },
    {
        "event_name": "Deepavali / Diwali",
        "event_type": "holiday",
        "start_date": "2026-11-08",
        "end_date": "2026-11-08",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Deepawali / Diwali."
    },
    {
        "event_name": "Govardhan Puja",
        "event_type": "holiday",
        "start_date": "2026-11-09",
        "end_date": "2026-11-09",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Govardhan Puja."
    },
    {
        "event_name": "Bhai Dooj",
        "event_type": "holiday",
        "start_date": "2026-11-10",
        "end_date": "2026-11-10",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Bhai Dooj."
    },
    {
        "event_name": "Chhath Puja",
        "event_type": "holiday",
        "start_date": "2026-11-16",
        "end_date": "2026-11-16",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Chhath Puja."
    },
    {
        "event_name": "Guru Nanak Jayanti",
        "event_type": "holiday",
        "start_date": "2026-11-24",
        "end_date": "2026-11-24",
        "applies_to": ["ALL"],
        "description": "Gazetted Holiday: Guru Nanak Jayanti."
    },
    {
        "event_name": "Christmas Day",
        "event_type": "holiday",
        "start_date": "2026-12-25",
        "end_date": "2026-12-25",
        "applies_to": ["ALL"],
        "description": "Gazetted Holiday: Christmas Day."
    }
]

def main():
    print(f"Connecting to Test Database at {DB_HOST}...")
    try:
        conn = psycopg2.connect(
            host=DB_HOST,
            database=DB_NAME,
            user=DB_USER,
            password=DB_PASSWORD,
            port=DB_PORT
        )
        conn.autocommit = True
        
        with conn.cursor() as cursor:
            # 1. Create table academic_calendar
            print("Creating 'academic_calendar' table...")
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS academic_calendar (
                id SERIAL PRIMARY KEY,
                event_name VARCHAR(200) NOT NULL,
                event_type VARCHAR(50) NOT NULL,
                start_date DATE NOT NULL,
                end_date DATE,
                applies_to VARCHAR(50)[] DEFAULT '{}',
                description TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW()
            );
            """)
            cursor.execute("ALTER TABLE academic_calendar DISABLE ROW LEVEL SECURITY;")
            print("Table 'academic_calendar' created. RLS disabled.")
            
            # 2. Truncate table
            print("Clearing existing entries...")
            cursor.execute("TRUNCATE TABLE academic_calendar RESTART IDENTITY CASCADE;")
            
            # 3. Seed calendar events
            print(f"Inserting {len(CALENDAR_EVENTS)} events...")
            sql = """
            INSERT INTO academic_calendar (event_name, event_type, start_date, end_date, applies_to, description)
            VALUES (%s, %s, %s, %s, %s, %s);
            """
            for ev in CALENDAR_EVENTS:
                cursor.execute(
                    sql,
                    (ev["event_name"], ev["event_type"], ev["start_date"], ev["end_date"], ev["applies_to"], ev["description"])
                )
            print("All events inserted successfully.")
            
        conn.close()
        print("Database seeding of academic calendar completed successfully!")
    except Exception as e:
        print(f"❌ Error seeding calendar: {e}")

if __name__ == "__main__":
    main()

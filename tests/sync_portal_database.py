import sys
import psycopg2

# Reconfigure stdout/stderr to handle UTF-8 printing safely on Windows
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

# Connection credentials
TEST_DB_CONF = {
    "host": "db.ihszpvfiqfuqqpjgqmhp.supabase.co",
    "database": "postgres",
    "user": "postgres",
    "password": "csjmu@2026@python",
    "port": "5432"
}

PORTAL_DB_CONF = {
    "host": "db.wovhfoiedmhxcbuybwii.supabase.co",
    "database": "postgres",
    "user": "postgres",
    "password": "Ja6vdpboe0TiHc5c",
    "port": "5432"
}

# ═════════════════════════════════════════════════════════════════════════
# CALENDAR EVENTS DATA (ODD Semester 2026-27 + North Indian Holidays)
# ═════════════════════════════════════════════════════════════════════════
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
        "description": "Mandatory orientation programs and campus induction sessions for newly admitted students."
    },
    {
        "event_name": "Departmental Course Registration (2nd Year onwards)",
        "event_type": "other",
        "start_date": "2026-07-18",
        "end_date": "2026-07-18",
        "applies_to": ["ALL"],
        "description": "Enrollment and registration verification at respective department offices for continuing senior batches."
    },
    {
        "event_name": "Commencement of Classes",
        "event_type": "semester_start",
        "start_date": "2026-07-20",
        "end_date": "2026-07-20",
        "applies_to": ["ALL"],
        "description": "Official start of academic classes and lectures for the ODD Semester 2026-27."
    },
    {
        "event_name": "Quiz 1 Week",
        "event_type": "exam",
        "start_date": "2026-08-17",
        "end_date": "2026-08-22",
        "applies_to": ["ALL"],
        "description": "First set of evaluations. Quizzes scheduled within regular lectures by individual instructors."
    },
    {
        "event_name": "Cultural, Literary & Artistic Events (Department Level)",
        "event_type": "other",
        "start_date": "2026-08-31",
        "end_date": "2026-09-05",
        "applies_to": ["ALL"],
        "description": "Department-level student competitions, literary sessions, and creative showcases."
    },
    {
        "event_name": "Mid-Semester Examinations",
        "event_type": "exam",
        "start_date": "2026-09-21",
        "end_date": "2026-09-26",
        "applies_to": ["ALL"],
        "description": "Mid-term written theory and practical exams for all semesters."
    },
    {
        "event_name": "Interdepartmental Sports Week",
        "event_type": "other",
        "start_date": "2026-10-05",
        "end_date": "2026-10-10",
        "applies_to": ["ALL"],
        "description": "Annual university sports meet featuring interdepartmental track, field, and indoor matches."
    },
    {
        "event_name": "Quiz 2 Week",
        "event_type": "exam",
        "start_date": "2026-10-30",
        "end_date": "2026-11-05",
        "applies_to": ["ALL"],
        "description": "Second set of academic quizzes for semester evaluation."
    },
    {
        "event_name": "Diwali Break / Holidays",
        "event_type": "holiday",
        "start_date": "2026-11-06",
        "end_date": "2026-11-12",
        "applies_to": ["ALL"],
        "description": "University closed for Deepawali breaks and festive holidays."
    },
    {
        "event_name": "Yuva Mahotsav (Youth Festival)",
        "event_type": "other",
        "start_date": "2026-11-13",
        "end_date": "2026-11-15",
        "applies_to": ["ALL"],
        "description": "University campus central youth festival featuring music, dance, theater, and arts."
    },
    {
        "event_name": "Last Day of Classes",
        "event_type": "semester_end",
        "start_date": "2026-11-21",
        "end_date": "2026-11-21",
        "applies_to": ["ALL"],
        "description": "Conclusion of teaching classes for the odd semester. Admit cards generated."
    },
    {
        "event_name": "End Semester Examinations",
        "event_type": "exam",
        "start_date": "2026-11-25",
        "end_date": "2026-12-12",
        "applies_to": ["ALL"],
        "description": "Main end-semester theory and laboratory examinations."
    },
    {
        "event_name": "Last Day of Showing Evaluated Answer Copies",
        "event_type": "other",
        "start_date": "2026-12-19",
        "end_date": "2026-12-19",
        "applies_to": ["ALL"],
        "description": "Instructors display graded answer sheets to students for review and feedback."
    },
    {
        "event_name": "Odd Semester Result Declaration",
        "event_type": "result",
        "start_date": "2026-12-24",
        "end_date": "2026-12-24",
        "applies_to": ["ALL"],
        "description": "Official announcement of results on the CSJMU university portal."
    },
    
    # --- Standard North Indian Festive & National Holidays (2026) ---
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
        "description": "National Holiday: Independence Day of India flag hoisting."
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
        "event_name": "Eid-e-Milad (Prophet Birthday)",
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
        "description": "National Holiday: Gandhi Jayanti birth anniversary."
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
        "description": "Festive Holiday: Ravana Dahan / Vijayadashami."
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
        "description": "Festive Holiday: Dhanteras celebrations."
    },
    {
        "event_name": "Deepavali / Diwali",
        "event_type": "holiday",
        "start_date": "2026-11-08",
        "end_date": "2026-11-08",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Laxmi Puja / Main Diwali festival."
    },
    {
        "event_name": "Govardhan Puja",
        "event_type": "holiday",
        "start_date": "2026-11-09",
        "end_date": "2026-11-09",
        "applies_to": ["ALL"],
        "description": "Festive Holiday: Annakut / Govardhan Puja."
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
        "description": "Festive Holiday: Chhath Puja Surya Arghya."
    },
    {
        "event_name": "Guru Nanak Jayanti",
        "event_type": "holiday",
        "start_date": "2026-11-24",
        "end_date": "2026-11-24",
        "applies_to": ["ALL"],
        "description": "Gazetted Holiday: Guru Nanak Dev Ji Gurpurab."
    },
    {
        "event_name": "Christmas Day",
        "event_type": "holiday",
        "start_date": "2026-12-25",
        "end_date": "2026-12-25",
        "applies_to": ["ALL"],
        "description": "Gazetted Holiday: Christmas Day celebrations."
    }
]

# ═════════════════════════════════════════════════════════════════════════
# SYNCHRONIZATION PIPELINE
# ═════════════════════════════════════════════════════════════════════════
def sync_databases():
    print("Reading data from TEST Database...")
    try:
        test_conn = psycopg2.connect(**TEST_DB_CONF)
        with test_conn.cursor() as test_cur:
            # Fetch courses data
            print("Fetching courses from test database...")
            test_cur.execute("SELECT course_code, course_title, department, degree, semester, credits, periods_l, periods_t, periods_p FROM courses;")
            courses_rows = test_cur.fetchall()
            
            # Fetch syllabus data
            print("Fetching syllabus entries from test database...")
            test_cur.execute("SELECT course_code, content, embedding, file_name, department, degree FROM syllabus;")
            syllabus_rows = test_cur.fetchall()
            
        test_conn.close()
        print(f"Read {len(courses_rows)} courses and {len(syllabus_rows)} syllabus rows successfully.")
    except Exception as e:
        print(f"❌ Failed to read from test database: {e}")
        return

    print("\nConnecting to PORTAL Database to write and sync...")
    try:
        portal_conn = psycopg2.connect(**PORTAL_DB_CONF)
        portal_conn.autocommit = True
        
        with portal_conn.cursor() as portal_cur:
            # 1. Verify and create courses table in Portal DB
            print("Creating 'courses' table in Portal DB...")
            portal_cur.execute("""
            CREATE TABLE IF NOT EXISTS courses (
                id BIGSERIAL PRIMARY KEY,
                course_code VARCHAR(50) NOT NULL,
                course_title TEXT NOT NULL,
                department TEXT NOT NULL,
                degree TEXT NOT NULL,
                semester INT NOT NULL,
                credits INT NOT NULL DEFAULT 0,
                periods_l INT DEFAULT 0,
                periods_t INT DEFAULT 0,
                periods_p INT DEFAULT 0,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                CONSTRAINT unique_course UNIQUE (course_code, department, degree, semester)
            );
            """)
            portal_cur.execute("ALTER TABLE courses DISABLE ROW LEVEL SECURITY;")
            print("Table 'courses' verified, RLS disabled.")

            # 2. Verify and create syllabus table in Portal DB
            print("Creating 'syllabus' table in Portal DB...")
            portal_cur.execute("""
            CREATE TABLE IF NOT EXISTS syllabus (
                id BIGSERIAL PRIMARY KEY,
                course_code VARCHAR(50),
                content TEXT NOT NULL,
                embedding VECTOR(1536) NOT NULL,
                file_name TEXT,
                department TEXT,
                degree TEXT
            );
            """)
            portal_cur.execute("ALTER TABLE syllabus DISABLE ROW LEVEL SECURITY;")
            print("Table 'syllabus' verified, RLS disabled.")

            # 3. Verify and create academic_calendar table in Portal DB
            print("Creating/Clearing 'academic_calendar' table in Portal DB...")
            portal_cur.execute("""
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
            portal_cur.execute("ALTER TABLE academic_calendar DISABLE ROW LEVEL SECURITY;")
            portal_cur.execute("TRUNCATE TABLE academic_calendar RESTART IDENTITY CASCADE;")
            print("Table 'academic_calendar' verified, cleared, RLS disabled.")

            # 4. Truncate Portal DB tables before syncing
            print("Clearing old courses and syllabus entries from Portal DB...")
            portal_cur.execute("TRUNCATE TABLE courses RESTART IDENTITY CASCADE;")
            portal_cur.execute("TRUNCATE TABLE syllabus RESTART IDENTITY CASCADE;")

            # 5. Insert courses data into Portal DB
            print(f"Syncing {len(courses_rows)} courses to Portal DB...")
            courses_insert_sql = """
            INSERT INTO courses (course_code, course_title, department, degree, semester, credits, periods_l, periods_t, periods_p)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s);
            """
            for row in courses_rows:
                portal_cur.execute(courses_insert_sql, row)
            print("Courses table synchronized.")

            # 6. Insert syllabus data into Portal DB
            print(f"Syncing {len(syllabus_rows)} syllabus rows to Portal DB...")
            syllabus_insert_sql = """
            INSERT INTO syllabus (course_code, content, embedding, file_name, department, degree)
            VALUES (%s, %s, %s::vector, %s, %s, %s);
            """
            for row in syllabus_rows:
                # Convert the vector to string representation to insert it correctly
                # embedding is returned as list of floats from psycopg2
                vector_list = row[2]
                vector_str = "[" + ",".join(map(str, vector_list)) + "]"
                payload = (row[0], row[1], vector_str, row[3], row[4], row[5])
                portal_cur.execute(syllabus_insert_sql, payload)
            print("Syllabus table synchronized.")

            # 7. Seed Calendar Events in Portal DB
            print(f"Seeding {len(CALENDAR_EVENTS)} calendar events into Portal DB...")
            calendar_insert_sql = """
            INSERT INTO academic_calendar (event_name, event_type, start_date, end_date, applies_to, description)
            VALUES (%s, %s, %s, %s, %s, %s);
            """
            for ev in CALENDAR_EVENTS:
                portal_cur.execute(
                    calendar_insert_sql, 
                    (ev["event_name"], ev["event_type"], ev["start_date"], ev["end_date"], ev["applies_to"], ev["description"])
                )
            print("Academic calendar table populated.")

        portal_conn.close()
        print("\n🎉 SUCCESS! Next.js Portal Database is synchronized and fully seeded!")
    except Exception as e:
        print(f"❌ Failed to write to portal database: {e}")

if __name__ == "__main__":
    sync_databases()

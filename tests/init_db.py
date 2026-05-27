import psycopg2

# Connection settings extracted from mistral_talk.py & database password
DB_HOST = "db.ihszpvfiqfuqqpjgqmhp.supabase.co"
DB_NAME = "postgres"
DB_USER = "postgres"
DB_PASSWORD = "csjmu@2026@python"
DB_PORT = "5432"

def init_supabase():
    print(f"Connecting to Supabase PostgreSQL at {DB_HOST}...")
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
            # 1. Create the courses table with the composite unique constraint
            print("Creating 'courses' table if it does not exist...")
            create_courses_sql = """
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
            """
            cursor.execute(create_courses_sql)
            print("Table 'courses' verified/created.")

            # 2. Add course_code column to syllabus table if not exists
            print("Adding 'course_code' column to 'syllabus' table if missing...")
            alter_syllabus_sql = """
            ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS course_code VARCHAR(50);
            """
            cursor.execute(alter_syllabus_sql)
            print("Column 'course_code' verified/added to 'syllabus' table.")

            # 3. Empty the syllabus table to avoid duplicate entries
            print("Emptying the 'syllabus' table...")
            cursor.execute("TRUNCATE TABLE syllabus RESTART IDENTITY CASCADE;")
            print("Table 'syllabus' truncated successfully.")

        conn.close()
        print("Database initialization completed successfully!")
    except Exception as e:
        print(f"❌ Database error: {e}")

if __name__ == "__main__":
    init_supabase()

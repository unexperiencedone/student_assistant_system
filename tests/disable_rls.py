import psycopg2

# Connection settings extracted from mistral_talk.py & database password
DB_HOST = "db.ihszpvfiqfuqqpjgqmhp.supabase.co"
DB_NAME = "postgres"
DB_USER = "postgres"
DB_PASSWORD = "csjmu@2026@python"
DB_PORT = "5432"

def disable_rls():
    print(f"Connecting to Supabase PostgreSQL at {DB_HOST} to disable RLS on 'courses' table...")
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
            cursor.execute("ALTER TABLE courses DISABLE ROW LEVEL SECURITY;")
            print("Row Level Security (RLS) has been successfully disabled on the 'courses' table.")
        conn.close()
    except Exception as e:
        print(f"❌ Error disabling RLS: {e}")

if __name__ == "__main__":
    disable_rls()

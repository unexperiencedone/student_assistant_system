import sys
import re
import psycopg2
from populate_courses import run_seeder

# Reconfigure stdout/stderr to handle UTF-8 printing safely on Windows
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

# Connection settings
DB_HOST = "db.ihszpvfiqfuqqpjgqmhp.supabase.co"
DB_NAME = "postgres"
DB_USER = "postgres"
DB_PASSWORD = "csjmu@2026@python"
DB_PORT = "5432"

def get_aligned_mapping(name: str):
    """
    Unifies degree and department mapping using tokenized word checking 
    to prevent substring collisions (e.g. 'che' matching in 'bachelor').
    """
    name = name.lower().strip()
    words = re.findall(r'\b[a-z0-9\-]+\b', name)
    
    # 1. Determine Degree
    if "bca" in words:
        degree = "BCA"
    elif "bvoc" in words or "b.voc" in name or "vocation" in words:
        degree = "BVoc"
    elif "bdes" in words or "b.des" in name or "design" in words:
        degree = "BDes"
    elif "m.sc" in name or "msc" in words or "vlsi" in words:
        degree = "MSc"
    elif "diploma" in words:
        degree = "Diploma"
    elif "m.tech" in name or "mtech" in words or "master" in words:
        degree = "MTech"
    elif any(k in name for k in ["b.tech", "btech", "b. tech"]) or any(w in words for w in ["bachelor", "technology", "engineering", "cse", "ece", "mee", "msme", "che"]):
        degree = "BTech"
    else:
        degree = "Undergraduate"
        
    # 2. Determine Department
    if "cse-ai" in name or "ai" in words:
        department = "CSE-AI"
    elif "cse" in words or "bca" in words:
        department = "CSE"
    elif "ece" in words:
        department = "ECE"
    elif "metallurgy" in words:
        department = "Metallurgy"
    elif "vlsi" in words or "iot" in words:
        department = "VLSI & IOT"
    elif "nano" in words or "nanotechnology" in name:
        department = "Nano Technology"
    elif "mee" in words or "mechanical" in words:
        department = "Mechanical/MEE"
    elif "msme" in words:
        department = "MSME"
    elif "che" in words or "chemical" in words:
        department = "CHE"
    elif "design" in words or "bdes" in words or "bvoc" in words:
        department = "Design"
    else:
        department = "General"
        
    return degree, department

def main():
    print("Connecting to Supabase PostgreSQL to align database metadata...")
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
            # 1. Fetch current file_names from syllabus
            print("Fetching syllabus table entries...")
            cursor.execute("SELECT id, file_name FROM syllabus;")
            rows = cursor.fetchall()
            print(f"Found {len(rows)} syllabus rows. Applying alignment...")
            
            # 2. Update each row with aligned degree and department
            updated_count = 0
            for row_id, file_name in rows:
                if not file_name:
                    continue
                deg, dept = get_aligned_mapping(file_name)
                cursor.execute(
                    "UPDATE syllabus SET degree = %s, department = %s WHERE id = %s;",
                    (deg, dept, row_id)
                )
                updated_count += 1
            print(f"Successfully aligned degree and department for {updated_count} syllabus entries!")
            
            # 3. Truncate courses table to clean up mismatched entries
            print("Truncating 'courses' table...")
            cursor.execute("TRUNCATE TABLE courses;")
            print("'courses' table truncated.")
            
        conn.close()
        
        # 4. Re-run courses seeder with correct mapping
        print("\nRe-seeding courses metadata with corrected mappings...")
        run_seeder()
        
        print("\nAll database entries are perfectly aligned and seeded!")
    except Exception as e:
        print(f"❌ Error during database alignment: {e}")

if __name__ == "__main__":
    main()

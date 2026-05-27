import sys
import time

# Reconfigure stdout/stderr to handle UTF-8 printing safely on Windows (prevents emoji crashes)
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

from populate_courses import run_seeder
from populate_syllabus import run_syllabus_seeder

def main():
    print("=========================================")
    print("🚀 CSJMU ACADEMIC HUB: UNIFIED SEEDER")
    print("=========================================")
    
    start_time = time.time()
    
    # Step 1: Seed Courses Table
    print("\n--- STEP 1: Seeding Course Metadata into 'courses' table ---")
    try:
        run_seeder()
    except Exception as e:
        print(f"❌ Error seeding courses table: {e}")
        return
        
    # Step 2: Seed Syllabus Table
    print("\n--- STEP 2: Seeding Syllabus Text Chunks & Embeddings into 'syllabus' table ---")
    try:
        run_syllabus_seeder()
    except Exception as e:
        print(f"❌ Error seeding syllabus table: {e}")
        return
        
    duration = time.time() - start_time
    print("\n=========================================")
    print(f"🎉 SUCCESS! Unified database seeding completed in {duration:.2f} seconds.")
    print("=========================================")

if __name__ == "__main__":
    main()

import sys
import json
import re
from supabase import create_client, Client

# Reconfigure stdout/stderr to handle UTF-8 printing safely on Windows (prevents emoji crashes)
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

# =====================================================================
# 1. CONFIGURATION & CREDENTIALS SETUP
# =====================================================================
SUPABASE_URL = "https://ihszpvfiqfuqqpjgqmhp.supabase.co"
SUPABASE_KEY = "sb_publishable_sTBwMenrIlLf8M32XXqqCg_1ZuhvrMg"

print("Initializing Supabase client...")
supabase_client: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# File path to the sanitized semester.json file
SEMESTER_JSON_PATH = "c:/student_assistant_system/tests/semester.json"

# =====================================================================
# 2. HELPER FUNCTIONS
# =====================================================================
def get_aligned_mapping(name: str):
    """
    Unifies degree and department mapping using tokenized word checking 
    to prevent substring collisions (e.g. 'che' matching in 'bachelor').
    """
    name = name.lower().strip()
    # Tokenize words using alphanumeric boundaries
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

def extract_courses_recursive(data):
    """
    Recursively searches any nested dictionary or list to find course objects
    distinguished by the presence of a 'course_code' key.
    """
    courses = []
    if isinstance(data, dict):
        if "course_code" in data:
            courses.append(data)
        else:
            for v in data.values():
                courses.extend(extract_courses_recursive(v))
    elif isinstance(data, list):
        for item in data:
            courses.extend(extract_courses_recursive(item))
    return courses

def clean_int_val(val):
    """Safely coerces any value to an integer."""
    if val is None or val == "" or str(val).strip().lower() == "null":
        return 0
    try:
        return int(float(val))
    except ValueError:
        return 0

# =====================================================================
# 3. SEEDING PIPELINE
# =====================================================================
def run_seeder():
    print(f"Reading student program structures from: {SEMESTER_JSON_PATH}")
    with open(SEMESTER_JSON_PATH, "r", encoding="utf-8") as f:
        programs_data = json.load(f)
        
    all_inserted_courses = []
    
    for p_idx, prog_entry in enumerate(programs_data):
        prog_meta = prog_entry.get("program", {})
        trade = prog_meta.get("trade", "General")
        full_name = prog_meta.get("full_name", "")
        
        combined_meta = f"{trade} {full_name}"
        degree, department = get_aligned_mapping(combined_meta)
        print(f"\n[{p_idx+1}/{len(programs_data)}] Processing Trade: {trade} -> Degree: {degree}, Dept: {department}")
        
        semesters_list = prog_entry.get("semester_wise_course_structure", [])
        for sem_entry in semesters_list:
            sem_str = sem_entry.get("semester", "")
            # Extract semester number from string (e.g. "Semester 1" or "Semester I")
            sem_match = re.search(r'\d+', sem_str)
            if sem_match:
                semester_num = int(sem_match.group())
            else:
                # Fallback to Roman numeral or text detection
                roman_map = {"1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10,
                             "i": 1, "ii": 2, "iii": 3, "iv": 4, "v": 5, "vi": 6, "vii": 7, "viii": 8, "ix": 9, "x": 10}
                words = sem_str.lower().split()
                semester_num = 1
                for w in words:
                    if w in roman_map:
                        semester_num = roman_map[w]
                        break
            
            # Recursively extract all course/subject dictionaries under this semester
            extracted = extract_courses_recursive(sem_entry)
            
            for course_dict in extracted:
                course_code = course_dict.get("course_code")
                if not course_code or not str(course_code).strip():
                    continue
                
                # Normalize title/subject
                course_title = course_dict.get("course_title") or course_dict.get("subject") or course_dict.get("course_name") or "Unnamed Course"
                
                # Normalize credits
                credits = clean_int_val(course_dict.get("credits"))
                
                # Normalize periods L, T, P
                periods = course_dict.get("periods")
                p_l, p_t, p_p = 0, 0, 0
                if isinstance(periods, dict):
                    p_l = periods.get("L")
                    p_t = periods.get("T")
                    p_p = periods.get("P")
                else:
                    p_l = course_dict.get("L")
                    p_t = course_dict.get("T")
                    p_p = course_dict.get("P")
                
                p_l = clean_int_val(p_l)
                p_t = clean_int_val(p_t)
                p_p = clean_int_val(p_p)
                
                course_record = {
                    "course_code": str(course_code).strip(),
                    "course_title": str(course_title).strip(),
                    "department": department,
                    "degree": degree,
                    "semester": semester_num,
                    "credits": credits,
                    "periods_l": p_l,
                    "periods_t": p_t,
                    "periods_p": p_p
                }
                
                all_inserted_courses.append(course_record)

    # De-duplicate inline to prevent upsert conflicts inside the same execution block
    unique_map = {}
    for c in all_inserted_courses:
        key = (c["course_code"], c["department"], c["degree"], c["semester"])
        # Preserve first encountered, or override if there are differences
        unique_map[key] = c
        
    deduplicated_courses = list(unique_map.values())
    print(f"\nTotal records extracted: {len(all_inserted_courses)}")
    print(f"Total unique records after de-duplication: {len(deduplicated_courses)}")
    
    # Upload to Supabase
    print("\nSeeding courses into Supabase...")
    
    # We batch uploads to prevent payload limits or database locks
    batch_size = 100
    success_count = 0
    
    for i in range(0, len(deduplicated_courses), batch_size):
        batch = deduplicated_courses[i:i + batch_size]
        try:
            res = supabase_client.table("courses").upsert(
                batch, 
                on_conflict="course_code,department,degree,semester"
            ).execute()
            success_count += len(batch)
            print(f"Uploaded batch {i // batch_size + 1}: {success_count}/{len(deduplicated_courses)} inserted.")
        except Exception as e:
            print(f"❌ Error inserting batch starting at index {i}: {e}")
            
    print(f"\nDone! Seeding completed successfully. {success_count} course structures populated.")

if __name__ == "__main__":
    run_seeder()

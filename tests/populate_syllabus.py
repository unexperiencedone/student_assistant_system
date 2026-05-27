import sys
import os
import re
import json
import boto3
from pypdf import PdfReader
from supabase import create_client, Client

# Reconfigure stdout/stderr to handle UTF-8 printing safely on Windows (prevents emoji crashes)
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

# =====================================================================
# 1. CONFIGURATION & CREDENTIALS SETUP
# =====================================================================
AWS_ACCESS_KEY_ID = "AKIAYVZSMPFXQ7GGM4NS"
AWS_SECRET_ACCESS_KEY = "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"
AWS_REGION = "us-east-1"
AWS_EMBEDDING_MODEL_ID = "amazon.titan-embed-text-v1"

SUPABASE_URL = "https://ihszpvfiqfuqqpjgqmhp.supabase.co"
SUPABASE_KEY = "sb_publishable_sTBwMenrIlLf8M32XXqqCg_1ZuhvrMg"

print("Initializing Supabase and Bedrock clients...")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
bedrock = boto3.client(
    service_name="bedrock-runtime",
    aws_access_key_id=AWS_ACCESS_KEY_ID,
    aws_secret_access_key=AWS_SECRET_ACCESS_KEY,
    region_name=AWS_REGION,
)

SOURCE_DIRECTORY = "C:/student_assistant_system/btech"
SEMESTER_JSON_PATH = "C:/student_assistant_system/tests/semester.json"

# =====================================================================
# 2. HELPER FUNCTIONS
# =====================================================================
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

def extract_courses_recursive(data):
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

def get_embedding(text):
    """Generate 1536-dimensional vector embedding using Amazon Titan."""
    body = json.dumps({"inputText": text})
    response = bedrock.invoke_model(
        body=body,
        modelId=AWS_EMBEDDING_MODEL_ID,
        accept="application/json",
        contentType="application/json"
    )
    return json.loads(response['body'].read()).get("embedding")

# =====================================================================
# 3. MAIN POPULATION PIPELINE
# =====================================================================
def run_syllabus_seeder():
    # 1. Load course codes grouped by program to perform smart course code tagging
    print("Loading programs course codes mappings from semester.json...")
    with open(SEMESTER_JSON_PATH, "r", encoding="utf-8") as f:
        programs_data = json.load(f)
        
    program_codes_map = {}
    for prog_entry in programs_data:
        prog_meta = prog_entry.get("program", {})
        trade = prog_meta.get("trade", "General")
        full_name = prog_meta.get("full_name", "")
        combined_meta = f"{trade} {full_name}"
        degree, department = get_aligned_mapping(combined_meta)
        
        extracted = extract_courses_recursive(prog_entry)
        codes = [str(c.get("course_code")).strip() for c in extracted if c.get("course_code")]
        program_codes_map[(degree, department)] = sorted(list(set(codes)), key=len, reverse=True)

    print("Populating syllabus text chunks...")
    
    total_pages_processed = 0
    total_inserted = 0
    
    for file in os.listdir(SOURCE_DIRECTORY):
        if not file.lower().endswith('.pdf'):
            continue
            
        file_path = os.path.join(SOURCE_DIRECTORY, file)
        dept, deg = get_aligned_mapping(file)
        print(f"\nProcessing PDF: {file} ➔ [Dept: {dept}, Degree: {deg}]")
        
        # Get course codes active for this program
        active_codes = program_codes_map.get((deg, dept), [])
        print(f"Active Course Codes ({len(active_codes)}): {active_codes}")
        
        try:
            reader = PdfReader(file_path)
            current_course_code = None
            
            for page_num, page in enumerate(reader.pages):
                page_text = page.extract_text()
                if not page_text or not page_text.strip():
                    continue
                
                # Search for any active course codes on this page
                found_codes = []
                normalized_text = page_text.upper()
                for code in active_codes:
                    normalized_code = code.upper()
                    if normalized_code in normalized_text:
                        found_codes.append(code)
                
                # Update current course code if any code is found on this page
                if found_codes:
                    current_course_code = found_codes[0]
                
                # Context Injection
                contextualized_text = f"Document: {file}\nDepartment: {dept}\nDegree: {deg}\nPage: {page_num + 1}\n\nContent:\n{page_text}"
                
                # Generate Embedding vector
                try:
                    embedding = get_embedding(contextualized_text)
                except Exception as embed_err:
                    print(f"  ⚠️ Embedding failed for page {page_num+1}: {embed_err}")
                    continue
                
                # Insert syllabus record
                payload = {
                    "content": contextualized_text,
                    "embedding": embedding,
                    "file_name": file,
                    "department": dept,
                    "degree": deg,
                    "course_code": current_course_code
                }
                
                supabase.table("syllabus").insert(payload).execute()
                total_pages_processed += 1
                total_inserted += 1
                
            print(f"✅ Successfully ingested {file}. Total pages: {len(reader.pages)}")
            
        except Exception as e:
            print(f"❌ Error processing file {file}: {e}")
            
    print(f"\nCompleted! Processed {total_pages_processed} pages, inserted {total_inserted} rows into syllabus table.")

if __name__ == "__main__":
    run_syllabus_seeder()

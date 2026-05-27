import os
import boto3
import json
from pypdf import PdfReader
from supabase import create_client, Client

AWS_MODEL_ID="mistral.magistral-small-2509"
AWS_ACCESS_KEY_ID="AKIAYVZSMPFXQ7GGM4NS"
AWS_SECRET_ACCESS_KEY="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"
AWS_REGION="us-east-1"

SUPABASE_URL="https://ihszpvfiqfuqqpjgqmhp.supabase.co"
SUPABASE_KEY="sb_publishable_sTBwMenrIlLf8M32XXqqCg_1ZuhvrMg" # Use service role key to bypass RLS errors

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
bedrock = boto3.client(
    service_name="bedrock-runtime",
    aws_access_key_id=AWS_ACCESS_KEY_ID,
    aws_secret_access_key=AWS_SECRET_ACCESS_KEY,
    region_name=AWS_REGION,
)
SOURCE_DIRECTORY = "C:/student_assistant_system/btech"

def get_embedding(text):
    body = json.dumps({"inputText": text})
    response = bedrock.invoke_model(
        body=body, modelId="amazon.titan-embed-text-v1",
        accept="application/json", contentType="application/json"
    )
    return json.loads(response['body'].read()).get("embedding")

def parse_metadata(filename):
    """Dynamically extracts department and degree from your specific file names"""
    name = filename.lower()
    
    # Determine Degree
    if "b. tech" in name or "b.tech" in name: degree = "BTech"
    elif "mtech" in name or "m tech" in name: degree = "MTech"
    elif "b.des" in name: degree = "BDes"
    elif "b.voc" in name: degree = "BVoc"
    elif "bca" in name: degree = "BCA"
    elif "diploma" in name: degree = "Diploma"
    elif "msc" in name: degree = "MSc"
    else: degree = "Undergraduate"
        
    # Determine Department
    if "cse-ai" in name: department = "CSE-AI"
    elif "cse" in name: department = "CSE"
    elif "ece" in name: department = "ECE"
    elif "metallurgy" in name: department = "Metallurgy"
    elif "vlsi" in name: department = "VLSI & IOT"
    elif "nano" in name: department = "Nano Technology"
    elif "mee" in name: department = "Mechanical/MEE"
    elif "msme" in name: department = "MSME"
    else: department = "General"
        
    return department, degree

# --- Main Processing Loop ---
for root, dirs, files in os.walk(SOURCE_DIRECTORY):
    for file in files:
        if file.lower().endswith('.pdf'):
            file_path = os.path.join(root, file)
            dept, deg = parse_metadata(file)
            print(f"\nProcessing: {file} ➔ [Dept: {dept}, Degree: {deg}]")
            
            try:
                reader = PdfReader(file_path)
                
                # 1. Create a "Global Summary Chunk" out of the first 2 pages (usually contains the scheme/index)
                summary_text = ""
                for i in range(min(2, len(reader.pages))):
                    text = reader.pages[i].extract_text()
                    if text: summary_text += text + "\n"
                
                if summary_text.strip():
                    global_chunk = f"SUMMARY & ROADMAP OVERVIEW FOR {dept} {deg}:\n\n{summary_text}"
                    supabase.table("syllabus").insert({
                        "content": global_chunk,
                        "embedding": get_embedding(global_chunk),
                        "file_name": file, "department": dept, "degree": deg
                    }).execute()

                # 2. Process detailed chunks for all pages
                for page_num, page in enumerate(reader.pages):
                    page_text = page.extract_text()
                    if not page_text: continue
                    
                    # Context Injection: Prepend exact structural headers to the chunk data
                    contextualized_text = f"Document: {file}\nDepartment: {dept}\nDegree: {deg}\nPage: {page_num + 1}\n\nContent:\n{page_text}"
                    
                    supabase.table("syllabus").insert({
                        "content": contextualized_text,
                        "embedding": get_embedding(contextualized_text),
                        "file_name": file,
                        "department": dept,
                        "degree": deg
                    }).execute()
                    
                print(f"✅ Embedded {file} successfully!")
            except Exception as e:
                print(f"❌ Error processing {file}: {e}")
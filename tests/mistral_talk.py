import boto3
import pypdf as PdfReader
import json 
from supabase import create_client, Client
import re

AWS_MODEL_ID="mistral.magistral-small-2509"
AWS_ACCESS_KEY_ID="AKIAYVZSMPFXQ7GGM4NS"
AWS_SECRET_ACCESS_KEY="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"
AWS_REGION="us-east-1"
AWS_EMBEDDING_MODEL_ID="amazon.titan-embed-text-v1"
DATABASE_PASSWORD = "csjmu@2026@python"
SUPABASE_URL="https://ihszpvfiqfuqqpjgqmhp.supabase.co"
SUPABASE_KEY="sb_publishable_sTBwMenrIlLf8M32XXqqCg_1ZuhvrMg"

SOURCE_DIRECTORY="C:/student_assistant_system/btech"

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

bedrock = boto3.client(
    service_name="bedrock-runtime",
    aws_access_key_id=AWS_ACCESS_KEY_ID,
    aws_secret_access_key=AWS_SECRET_ACCESS_KEY,
    region_name=AWS_REGION,
)

def get_embedding(text):
    body = json.dumps({"inputText": text})
    response = bedrock.invoke_model(
        body = body,
        modelId=AWS_EMBEDDING_MODEL_ID,
        accept="application/json",
        contentType="application/json"
    )
    response_body=json.loads(response['body'].read())
    return response_body.get("embedding")


def map_meta_to_filename(dept, deg):
    dept_lower = (dept or "").lower()
    deg_lower = (deg or "").lower()
    
    if "cse-ai" in dept_lower:
        return "CSE-AI B. Tech Syllabus.pdf"
    if "cse" in dept_lower:
        if "mtech" in deg_lower:
            return "CSE-MTech.pdf"
        return "CSE B. Tech Syllabus.pdf"
    if "ece" in dept_lower:
        if "mtech" in deg_lower:
            return "ECE MTech_syllabus.pdf"
        return "ECE B. Tech Syllabus.pdf"
    if "vlsi" in dept_lower or "iot" in dept_lower:
        return "Final_Integrated_MSC_VLSI_IOT_2023.pdf"
    if "nano" in dept_lower:
        return "M Tech Nano Science and Nano Technology Syllabus.pdf"
    if "metallurgy" in dept_lower:
        return "Diploma Metallurgy and Material Technology Syllabus.pdf"
    if "mee" in dept_lower or "mechanical" in dept_lower:
        return "MEE B. Tech Syllabus.pdf"
    if "msme" in dept_lower:
        return "MSME B. Tech Syllabus.pdf"
    if "bca" in deg_lower or "bca" in dept_lower:
        return "BCA.pdf"
    if "bdes" in deg_lower or "bdes" in dept_lower or "design" in dept_lower:
        return "B.Des.pdf"
    if "bvoc" in deg_lower or "bvoc" in dept_lower:
        return "B.Voc.pdf"
        
    return None


def get_pdf_link(file_name):
    # Map of PDF filenames to direct download links (placeholder links for now)
    links_map = {
        "B.Des.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "B.Voc.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "BCA.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "CSE B. Tech Syllabus.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "CSE-AI B. Tech Syllabus.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "CSE-MTech.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "Diploma Metallurgy and Material Technology Syllabus.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "ECE B. Tech Syllabus.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "ECE MTech_syllabus.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "Final_Integrated_MSC_VLSI_IOT_2023.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "M Tech Nano Science and Nano Technology Syllabus.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "MEE B. Tech Syllabus.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
        "MSME B. Tech Syllabus.pdf": "https://csjmu.ac.in/frontpage/syllabus/",
    }
    return links_map.get(file_name, "https://csjmu.ac.in/frontpage/syllabus/")


while True:
    user_query = input("\nYou: ")
    if user_query.strip().lower() == 'exit': break
    
    try:
        # Step A: Intent & Filter classification using Mistral
        classification_prompt = f"""Analyze this college student's query and extract data filters.
Options for department: ['CSE', 'CSE-AI', 'ECE', 'Metallurgy', 'VLSI & IOT', 'Nano Technology', 'Mechanical/MEE', 'MSME', 'General']
Options for degree: ['BTech', 'MTech', 'BDes', 'BVoc', 'BCA', 'Diploma', 'MSc', 'Undergraduate']

Query: "{user_query}"

Respond strictly in valid JSON format with keys:
"department": (string value matched from options or null),
"degree": (string value matched from options or null),
"is_broad_query": (true if they are asking for a general overview/syllabus of a whole branch, false if looking for specific topics/units)
"""
        cls_res = bedrock.converse(
            modelId=AWS_MODEL_ID,
            messages=[{"role": "user", "content": [{"text": classification_prompt}]}]
        )
        response_text = cls_res['output']['message']['content'][0]['text'].strip()
        
        # Robustly extract JSON object from the response
        start_idx = response_text.find("{")
        end_idx = response_text.rfind("}")
        if start_idx != -1 and end_idx != -1 and end_idx > start_idx:
            json_str = response_text[start_idx:end_idx + 1]
        else:
            json_str = response_text
            
        metadata_filters = json.loads(json_str)
        
        # Step B: Optimized Document Retrieval
        dept_filter = metadata_filters.get('department')
        deg_filter = metadata_filters.get('degree')
        is_broad = metadata_filters.get('is_broad_query', False)
        
        retrieved_context = ""
        source_files = set()
        
        # If the student is asking a broad question ("What is CSE syllabus?"), skip vector search and pull summary data directly!
        if is_broad and dept_filter:
            print(f"[Search] Fetching structural roadmap for {dept_filter}...")
            db_query = supabase.table("syllabus").select("content").eq("department", dept_filter)
            if deg_filter: 
                db_query = db_query.eq("degree", deg_filter)
            records = db_query.ilike("content", "%SUMMARY & ROADMAP%").limit(2).execute()
            for r in records.data:
                retrieved_context += r['content'] + "\n\n"
                guessed_file = map_meta_to_filename(dept_filter, deg_filter)
                if guessed_file:
                    source_files.add(guessed_file)
                
        # Fallback to standard vector similarity search for specific topic questions
        if not retrieved_context.strip():
            query_vector = get_embedding(user_query)
            # You can optionally modify your Postgres matching function to accept filters, 
            # but standard vector matching works beautifully now because headers are baked into text chunks.
            rpc_res = supabase.rpc("match_documents", {
                "query_embedding": query_vector, "match_threshold": 0.35, "match_count": 4
            }).execute()
            for r in rpc_res.data:
                content = r['content']
                retrieved_context += content + "\n\n"
                
                # Check for "Document: <file>" format
                doc_match = re.search(r"^Document:\s*(.+)$", content, re.MULTILINE)
                if doc_match:
                    source_files.add(doc_match.group(1).strip())
                elif r.get('file_name'):
                    source_files.add(r['file_name'])

        # Step C: Generate Answer using Mistral
        if not retrieved_context.strip():
            print("\nBot: I couldn't find any relevant details in the syllabus folders for that specific query.")
            continue

        links_section = ""
        if source_files:
            links_section = "\nDirect PDF Download Links:\n"
            for f in sorted(source_files):
                links_section += f"- {f}: {get_pdf_link(f)}\n"

        rag_prompt = f"""You are a college student assistant. Synthesize a comprehensive answer using the provided syllabus text.
If details are limited, summarize what is available and list the source document or page numbers provided in the context.

Always include a 'Complete Syllabus Download' section at the end of your answer listing the direct PDF download links provided below so the student can download the full document.

<context>
{retrieved_context}
</context>

{links_section}

Question: {user_query}
Answer:"""

        mistral_res = bedrock.converse(
            modelId=AWS_MODEL_ID,
            messages=[{"role": "user", "content": [{"text": rag_prompt}]}],
            inferenceConfig={"maxTokens": 800, "temperature": 0.2}
        )
        print(f"\nBot: {mistral_res['output']['message']['content'][0]['text']}")
        
    except Exception as e:
        print(f"\nError processing request: {e}")
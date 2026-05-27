import os
import re
import sys
import json
import boto3
from supabase import create_client, Client

# Reconfigure stdout/stderr to handle UTF-8 printing safely on Windows (prevents emoji crashes)
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

# =====================================================================
# 1. CONFIGURATION & CREDENTIALS SETUP
# =====================================================================
AWS_MODEL_ID = "mistral.magistral-small-2509"  # Rectified to match working workspace model ID
AWS_ACCESS_KEY_ID = "AKIAYVZSMPFXQ7GGM4NS"
AWS_SECRET_ACCESS_KEY = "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"
AWS_REGION = "us-east-1"
AWS_EMBEDDING_MODEL_ID = "amazon.titan-embed-text-v1"

SUPABASE_URL = "https://ihszpvfiqfuqqpjgqmhp.supabase.co"
SUPABASE_KEY = "sb_publishable_sTBwMenrIlLf8M32XXqqCg_1ZuhvrMg"

# =====================================================================
# 2. CLIENT INITIALIZATION
# =====================================================================
print("Initializing database and AI clients...")
supabase_client: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

bedrock_client = boto3.client(
    service_name="bedrock-runtime",
    aws_access_key_id=AWS_ACCESS_KEY_ID,
    aws_secret_access_key=AWS_SECRET_ACCESS_KEY,
    region_name=AWS_REGION,
)

# =====================================================================
# 3. UTILITY FUNCTIONS & SYLLABUS RESOLVERS
# =====================================================================
def get_embedding(text: str) -> list:
    """Generate 1536-dimensional vector embedding using Amazon Titan."""
    body = json.dumps({"inputText": text})
    response = bedrock_client.invoke_model(
        body=body,
        modelId=AWS_EMBEDDING_MODEL_ID,
        accept="application/json",
        contentType="application/json"
    )
    response_body = json.loads(response['body'].read())
    return response_body.get("embedding")


def extract_clean_json(text_content: str) -> dict:
    """Safely extracts JSON from LLM output, avoiding parser crashes."""
    tb = "`" * 3
    pattern = rf'(?:{tb}json\s*)?(\{{.*?\}})(?:\s*{tb})?'
    match = re.search(pattern, text_content, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(1))
        except json.JSONDecodeError:
            pass
    return json.loads(text_content.strip())


def get_pdf_link(file_name: str) -> str:
    """Resolves raw document filenames to the official CSJMU syllabus directory page."""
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


# =====================================================================
# 4. CORE TUTOR FUNCTIONS
# =====================================================================
def handle_explanation_request(user_query: str):
    """
    Checks if a topic is inside the student's syllabus. If yes, provides a 
    targeted explanation. If no, strictly denies answering.
    """
    print("[Search] Checking if topic exists in your official syllabus...")
    query_vector = get_embedding(user_query)
    
    # Query Supabase database using pgvector
    rpc_res = supabase_client.rpc("match_documents", {
        "query_embedding": query_vector,
        "match_threshold": 0.38,  # High threshold enforces strict alignment with the syllabus
        "match_count": 3
    }).execute()
    
    records = rpc_res.data
    
    # If no records pass the similarity threshold, the topic is Out Of Syllabus (OOS)
    if not records:
        print("\n🎓 [Tutor Mode]: This topic is not in your official syllabus. I am programmed to only teach subjects within your approved curriculum.")
        return

    # Aggregate the matching syllabus chunks and extract source filenames
    retrieved_context = ""
    source_files = set()
    for r in records:
        content = r['content']
        # Try to parse similarity safely (handles NaN/None)
        similarity_val = r.get('similarity')
        try:
            similarity_str = str(round(float(similarity_val), 3)) if similarity_val is not None else "N/A"
        except (ValueError, TypeError):
            similarity_str = "N/A"
            
        retrieved_context += f"Syllabus Source (Similarity: {similarity_str}):\n{content}\n\n"
        
        # Extract filename from chunk content or database metadata
        doc_match = re.search(r"^Document:\s*(.+)$", content, re.MULTILINE)
        if doc_match:
            source_files.add(doc_match.group(1).strip())
        elif r.get('file_name'):
            source_files.add(r['file_name'])

    # Check if the user is explicitly asking for syllabus link/download
    is_syllabus_requested = any(kw in user_query.lower() for kw in ["syllabus", "download", "link", "pdf", "file", "source"])

    # Build syllabus download section
    links_section = ""
    if is_syllabus_requested and source_files:
        links_section = "\nDirect PDF Download Links:\n"
        for f in sorted(source_files):
            links_section += f"- {f}: {get_pdf_link(f)}\n"

    links_instruction = "4. Always list the direct PDF download links provided below at the very end of your response so the student can download the full syllabus." if is_syllabus_requested else ""

    # Use Mistral to synthesize an explanation strictly bounded by the context
    rag_prompt = f"""You are a strict, personalized university tutor. 
Your student has asked: "{user_query}"

Explain this topic to them, but you must adhere to these strict constraints:
1. Base your explanation strictly and ONLY on the course boundaries outlined in the syllabus context.
2. If the user asks for advanced details (like complex math or programming) that are NOT explicitly mentioned in the syllabus boundaries, explain the concepts but mention that the advanced details are beyond their current syllabus scope.
3. Start your answer by stating which Course / Unit this belongs to based on the context.
{links_instruction}

<syllabus_context>
{retrieved_context}
</syllabus_context>

{links_section}

Explanation:"""

    response = bedrock_client.converse(
        modelId=AWS_MODEL_ID,
        messages=[{"role": "user", "content": [{"text": rag_prompt}]}],
        inferenceConfig={"maxTokens": 1000, "temperature": 0.3}
    )
    print(f"\n🎓 [Tutor Mode]:\n{response['output']['message']['content'][0]['text']}")


def handle_quiz_generation(topic_query: str):
    """
    Retrieves syllabus guidelines for a topic/subject and generates
    custom, relevant practice questions matched to the course objectives.
    """
    print(f"[Quiz] Generating custom mock exam questions for '{topic_query}'...")
    query_vector = get_embedding(topic_query)
    
    rpc_res = supabase_client.rpc("match_documents", {
        "query_embedding": query_vector,
        "match_threshold": 0.30,  # Slightly lower threshold for quiz generation
        "match_count": 3
    }).execute()
    
    records = rpc_res.data
    if not records:
        print(f"\n❌ I couldn't find any curriculum records matching '{topic_query}' to build a quiz from.")
        return

    retrieved_context = ""
    source_files = set()
    for r in records:
        content = r['content']
        retrieved_context += content + "\n\n"
        
        # Extract filename from chunk content or database metadata
        doc_match = re.search(r"^Document:\s*(.+)$", content, re.MULTILINE)
        if doc_match:
            source_files.add(doc_match.group(1).strip())
        elif r.get('file_name'):
            source_files.add(r['file_name'])

    # Check if the user is explicitly asking for syllabus link/download
    is_syllabus_requested = any(kw in topic_query.lower() for kw in ["syllabus", "download", "link", "pdf", "file", "source"])

    links_section = ""
    if is_syllabus_requested and source_files:
        links_section = "\nDirect PDF Download Links:\n"
        for f in sorted(source_files):
            links_section += f"- {f}: {get_pdf_link(f)}\n"

    links_instruction = "4. Always list the direct PDF download links provided below at the very end of your response so the student can download the full syllabus." if is_syllabus_requested else ""

    quiz_prompt = f"""You are an expert academic examiner. 
Based on the syllabus guidelines below, generate a personalized study quiz for the student.

Syllabus Guidelines:
{retrieved_context}

Please generate exactly:
1. Two Conceptual Questions (testing basic definitions/understanding of the topics listed)
2. One Analytical / Application Question (asking how they would apply this syllabus topic in a practical scenario)
3. A "Hints" section at the bottom mapping the questions back to the syllabus goals.
{links_instruction}

{links_section}

Do not provide the answers immediately. Format the output cleanly in markdown.
"""

    response = bedrock_client.converse(
        modelId=AWS_MODEL_ID,
        messages=[{"role": "user", "content": [{"text": quiz_prompt}]}],
        inferenceConfig={"maxTokens": 1000, "temperature": 0.5}
    )
    print(f"\n📝 [Practice Quiz]:\n{response['output']['message']['content'][0]['text']}")


# =====================================================================
# 5. TUTOR SESSION LOOP
# =====================================================================
print("\n" + "="*70)
print("🎓 WELCOME TO YOUR PERSONALIZED SYLLABUS TUTOR & EXAMINER!")
print("  - Ask any question to get an explanation aligned with your syllabus.")
print("  - Type '/quiz [topic]' to generate custom study/mock exam questions.")
print("  - Type 'exit' to terminate the session.")
print("="*70 + "\n")

while True:
    user_input = input("\nYou: ").strip()
    if user_input.lower() == 'exit':
        print("Goodbye! Good luck with your studies.")
        break
        
    if not user_input:
        continue
        
    # Check if the student is requesting a Quiz
    if user_input.startswith('/quiz'):
        topic = user_input.replace('/quiz', '').strip()
        if not topic:
            print("Please provide a topic. Example: /quiz metallurgy")
            continue
        try:
            handle_quiz_generation(topic)
        except Exception as e:
            print(f"Error generating quiz: {e}")
            
    else:
        # Standard tutoring explanation mode with strict guardrails
        try:
            handle_explanation_request(user_input)
        except Exception as e:
            print(f"Error processing tutor request: {e}")

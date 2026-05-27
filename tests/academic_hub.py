import os
import re
import json
import math
import boto3
from supabase import create_client, Client

# =====================================================================
# 1. CONFIGURATION & CREDENTIALS SETUP
# =====================================================================
# Set to the working workspace model ID to prevent AWS Bedrock errors
AWS_MODEL_ID = "mistral.magistral-small-2509"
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

# Grade mapping values
GRADE_VALUES = {
    "O": 10, "A+": 9, "A": 8, "B+": 7, "B": 6, "C": 5, "P": 4, "F": 0
}

# =====================================================================
# 3. UTILITY FUNCTIONS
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
    pattern = rf'(?:{tb}json\s*)?({{.*?}})(?:\s*{tb})?'
    match = re.search(pattern, text_content, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(1))
        except json.JSONDecodeError:
            pass
    return json.loads(text_content.strip())

# =====================================================================
# 4. GPA PREDICTION & BACK-SOLVER MODULE
# =====================================================================
def run_gpa_wizard():
    """
    Prompts user for their trade and semester, pulls real credit weights,
    and solves for target grades.
    """
    print("\n--- 🧮 Academic Credit & GPA Predictor ---")
    print("Available Departments: CSE, CSE-AI, ECE, Metallurgy, VLSI & IOT, Nano Technology, Mechanical/MEE, MSME, CHE, Design, General")
    dept = input("Enter Department: ").strip()
    degree = input("Enter Degree (BTech, MTech, Diploma, MSc, BDes, BVoc, BCA): ").strip()
    try:
        sem = int(input("Enter Semester (1-10): ").strip())
    except ValueError:
        print("Invalid semester number.")
        return

    # Fetch courses from standard relational metadata
    response = supabase_client.table("courses")\
        .select("*")\
        .eq("department", dept)\
        .eq("degree", degree)\
        .eq("semester", sem)\
        .execute()

    courses = response.data
    if not courses:
        print("❌ No structured courses found for this semester in our database.")
        print("Please seed your table first using 'populate_courses.py'.")
        return

    print(f"\n📚 Found {len(courses)} courses for {degree} {dept}, Semester {sem}:")
    total_credits = 0
    for idx, c in enumerate(courses):
        print(f" {idx+1}. {c['course_code']} - {c['course_title']} (Credits: {c['credits']})")
        total_credits += c['credits']
    print(f"   Total Semester Credits: {total_credits}")

    try:
        target_sgpa = float(input("\nEnter your Target SGPA (e.g. 8.5): ").strip())
    except ValueError:
        print("Invalid grade format.")
        return

    print("\nEnter any grades you have already secured or expect to get (press Enter to skip):")
    known_grades = {}
    unknown_courses = []

    for c in courses:
        code = c['course_code']
        title = c['course_title']
        grade = input(f"Grade for {code} ({title}) [O, A+, A, B+, B, C, P, F or Enter to skip]: ").strip().upper()
        if grade in GRADE_VALUES:
            known_grades[code] = GRADE_VALUES[grade]
        else:
            unknown_courses.append(c)

    # Solve the GPA Equation
    total_points_needed = target_sgpa * total_credits
    secured_points = sum(c['credits'] * known_grades[c['course_code']] for c in courses if c['course_code'] in known_grades)
    points_remaining = total_points_needed - secured_points
    remaining_credits = sum(c['credits'] for c in unknown_courses)

    print("\n" + "="*50)
    print("🎯 GPA BACK-SOLVER RESULTS:")
    print(f"Total Points Needed: {round(total_points_needed, 2)}")
    print(f"Points Secured so far: {round(secured_points, 2)}")
    print(f"Points remaining to gain in unsolved courses: {round(points_remaining, 2)}")
    print("="*50)

    if len(unknown_courses) == 0:
        actual_sgpa = secured_points / total_credits
        print(f"All grades are set! Your calculated SGPA is: {round(actual_sgpa, 2)}")
        return

    avg_grade_point_needed = points_remaining / remaining_credits
    if avg_grade_point_needed > 10.0:
        print("❌ Impossible Target! Even with perfect 'O' (10.0) grades across all remaining subjects,")
        print(f"you can only reach a maximum SGPA of {round((secured_points + remaining_credits*10)/total_credits, 2)}.")
    elif avg_grade_point_needed <= 4.0:
        print("✅ Safe Zone! You only need 'P' (Pass) grades in your remaining subjects to hit your target.")
    else:
        print(f"To hit your target, you need an average grade point of {round(avg_grade_point_needed, 2)} in the remaining courses.")
        print("\nSuggested distribution configurations to clear this target:")
        
        target_int = math.ceil(avg_grade_point_needed)
        lower_int = math.floor(avg_grade_point_needed)
        
        target_name = [g for g, v in GRADE_VALUES.items() if v == target_int]
        lower_name = [g for g, v in GRADE_VALUES.items() if v == lower_int]
        
        print(f"- Optimal path: Try to secure at least '{target_name[0]}' in all remaining subjects.")
        print(f"- Tiered path: Aim for '{target_name[0]}' in higher-credit courses and '{lower_name[0]}' in remaining labs.")

# =====================================================================
# 5. SMART STUDY CALENDAR GENERATOR
# =====================================================================
def generate_study_calendar():
    """
    Retrieves syllabus topics from 'syllabus' linked with 'courses'
    and structures a personalized study calendar.
    """
    print("\n--- 📅 Smart Study Calendar Generator ---")
    dept = input("Enter Department (e.g. CSE-AI, CSE, ECE, MSME, Design): ").strip()
    degree = input("Enter Degree (BTech, MTech, Diploma, MSc, BDes, BVoc, BCA): ").strip()
    try:
        sem = int(input("Enter Semester (1-10): ").strip())
        days = int(input("How many days do you have left before exams? ").strip())
    except ValueError:
        print("Invalid input values.")
        return

    if days <= 1:
        print("Too little time! Spend the remaining hours revising your short notes and mock quizzes.")
        return

    # 1. Fetch relevant courses
    response = supabase_client.table("courses")\
        .select("course_code, course_title")\
        .eq("department", dept)\
        .eq("degree", degree)\
        .eq("semester", sem)\
        .execute()

    courses = response.data
    if not courses:
        print("❌ No structured courses found for this trade.")
        return

    # 2. Fetch all syllabus chunks for these courses
    course_codes = [c['course_code'] for c in courses]

    syllabus_response = supabase_client.table("syllabus")\
        .select("course_code, content")\
        .in_("course_code", course_codes)\
        .execute()

    syllabus_entries = syllabus_response.data

    course_syllabi = {}
    for item in syllabus_entries:
        code = item['course_code']
        if code not in course_syllabi:
            course_syllabi[code] = []
        course_syllabi[code].append(item['content'])

    syllabus_summary_text = ""
    for code in course_codes:
        title = next(c['course_title'] for c in courses if c['course_code'] == code)
        chunks = course_syllabi.get(code, ["No detailed syllabus chunks uploaded for this course code."])
        condensed_syllabus = "\n".join(chunks[:2])
        syllabus_summary_text += f"\n--- Course: {code} - {title} ---\n{condensed_syllabus}\n"

    print("\n🧠 Distributing topics mathematically and generating custom schedule via Mistral...")

    prompt = f"""You are a master academic study coordinator. 
Your task is to organize a day-by-day study schedule for a student preparing for their exams.

Constraints:
* Total Study Days: {days} Days.
* Target Course Syllabus to Cover:
{syllabus_summary_text}

Schedule Design Criteria:
1. Divide the topics logically across Days 1 to {days-1}.
2. Reserve the final day (Day {days}) ENTIRELY for revision and mock exams.
3. Be specific. Mention unit names and course codes in the schedule.
4. Format your response cleanly in Markdown as a readable calendar list.
"""
    response = bedrock_client.converse(
        modelId=AWS_MODEL_ID,
        messages=[{"role": "user", "content": [{"text": prompt}]}],
        inferenceConfig={"maxTokens": 1200, "temperature": 0.4}
    )
    print(f"\n📅 [Your Personal Study Plan]:\n{response['output']['message']['content'][0]['text']}")

# =====================================================================
# 6. UNIVERSAL CONVERSATION PORTAL
# =====================================================================
def chat_with_assistant():
    """Fallback standard chat loop for syllabus query."""
    print("\n🤖 Academic Assistant Chatbot Online! Ask anything about your syllabus.")
    print("Type 'exit' to return to the main menu.")

    while True:
        user_query = input("\nYou: ")
        if user_query.strip().lower() == 'exit':
            break
        if not user_query.strip():
            continue
            
        try:
            # Generate embedding and query Supabase using vector search
            query_vector = get_embedding(user_query)
            
            rpc_res = supabase_client.rpc("match_documents", {
                "query_embedding": query_vector,
                "match_threshold": 0.30,
                "match_count": 4
            }).execute()
            
            retrieved_context = ""
            for item in rpc_res.data:
                retrieved_context += item['content'] + "\n\n"

            if not retrieved_context.strip():
                print("\nBot: I could not locate any relevant records in our syllabus database to answer that.")
                continue

            rag_prompt = f"""You are an official college student assistant. Review the syllabus context below and answer the question.

<context>
{retrieved_context}
</context>

Question: {user_query}
Answer:"""
            response = bedrock_client.converse(
                modelId=AWS_MODEL_ID,
                messages=[{"role": "user", "content": [{"text": rag_prompt}]}],
                inferenceConfig={"maxTokens": 800, "temperature": 0.2}
            )
            print(f"\nBot: {response['output']['message']['content'][0]['text']}")
        except Exception as e:
            print(f"Error: {e}")

# =====================================================================
# 7. MAIN HUB PORTAL RUNNER
# =====================================================================
if __name__ == "__main__":
    while True:
        print("\n" + "="*50)
        print("🎓 CHHATRAPATI SHAHU JI MAHARAJ UNIVERSITY ACADEMIC HUB")
        print("="*50)
        print("1. 🧮 GPA Predictor & Credit Back-Solver")
        print("2. 📅 Smart Study Calendar Planner (Syllabus-to-Days)")
        print("3. 💬 Talk to Syllabus Knowledge Base (Chatbot)")
        print("4. Exit")
        print("="*50)

        choice = input("Enter option [1-4]: ").strip()
        if choice == "1":
            run_gpa_wizard()
        elif choice == "2":
            generate_study_calendar()
        elif choice == "3":
            chat_with_assistant()
        elif choice == "4":
            print("Goodbye!")
            break
        else:
            print("Invalid selection. Please try again.")

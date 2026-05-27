"""
rag_assistant.py
────────────────
CSJMU Personalized RAG Assistant Orchestrator.
Retrieves context from Supabase using student profile filters, formats the prompt,
and calls an LLM (Gemini, Anthropic Claude, or OpenAI) to generate the final response.

Usage:
    # Run in mock/dry-run mode
    python rag_assistant.py --trade BCA --semester 4 --query "operating system syllabus"

    # Run with live LLM (requires GEMINI_API_KEY or ANTHROPIC_API_KEY in .env.local)
    python rag_assistant.py --trade BCA --semester 4 --query "when is the exam schedule?"
"""

import os
import argparse
import logging
import json
import psycopg2
from pathlib import Path

# Load pipeline connection helpers (this also triggers .env.local loading automatically)
from pipeline_supabase import get_embedding, get_db_connection

# Setup Logging
logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger(__name__)

# ── Context Retrieval ──────────────────────────────────────────────────────

def retrieve_context(trade, semester, year, query, limit, args):
    """Query Supabase pgvector to get matching chunks filtered by student profile."""
    conn = get_db_connection(args)
    c = conn.cursor()

    # Generate query embedding
    openai_client = None
    openai_key = os.environ.get("OPENAI_API_KEY")
    if openai_key and args.openai:
        try:
            from openai import OpenAI
            openai_client = OpenAI(api_key=openai_key)
        except ImportError:
            pass

    query_vector = get_embedding(query, openai_client)
    query_vector_str = "[" + ",".join(map(str, query_vector)) + "]"

    # Personalized Cosine Distance SQL Query
    sql = """
        SELECT 
            dc.chunk_text,
            d.title,
            d.doc_type,
            d.link,
            dm.download_url,
            dm.page_url,
            dm.link_type,
            dm.link_label,
            dm.category,
            1 - (dc.embedding <=> %s::vector) AS similarity
        FROM document_chunks dc
        JOIN documents d ON dc.doc_id = d.id
        JOIN document_metadata dm ON d.id = dm.doc_id
        WHERE 
            -- 1. Matches applies_all notices OR matches student's trade
            (dm.applies_all = TRUE OR dm.trades IS NULL OR cardinality(dm.trades) = 0 OR %s = ANY(dm.trades))
            AND
            -- 2. Matches notice's target semesters OR matches student's semester OR is a syllabus
            (dm.category = 'syllabus' OR dm.semesters IS NULL OR cardinality(dm.semesters) = 0 OR %s = ANY(dm.semesters))
            AND
            -- 3. Matches notice's target years OR matches student's year OR is a syllabus
            (dm.category = 'syllabus' OR dm.years IS NULL OR cardinality(dm.years) = 0 OR %s = ANY(dm.years))
        ORDER BY similarity DESC
        LIMIT %s;
    """
    
    c.execute(sql, (
        query_vector_str,
        trade if trade else None,
        int(semester) if semester else None,
        int(year) if year else None,
        limit
    ))
    
    results = []
    for r in c.fetchall():
        results.append({
            "chunk_text": r[0],
            "doc_title": r[1],
            "doc_type": r[2],
            "link": r[3],
            "download_url": r[4],
            "page_url": r[5],
            "link_type": r[6],
            "link_label": r[7],
            "category": r[8],
            "similarity": r[9]
        })
        
    conn.close()
    return results

# ── LLM Invocation ─────────────────────────────────────────────────────────

def call_llm(system_prompt, user_prompt):
    """Invoke the first available LLM API (Groq, Gemini, Claude, or OpenAI)."""
    groq_key = os.environ.get("GROQ_API_KEY")
    groq_model = os.environ.get("MODEL", "llama-3.3-70b-versatile")
    gemini_key = os.environ.get("GEMINI_API_KEY")
    anthropic_key = os.environ.get("ANTHROPIC_API_KEY")
    openai_key = os.environ.get("OPENAI_API_KEY")

    # 1. Groq (free, fast — preferred when key is present)
    if groq_key:
        try:
            from groq import Groq
            log.info(f"Connecting to Groq API (model: {groq_model})...")
            client = Groq(api_key=groq_key)
            resp = client.chat.completions.create(
                model=groq_model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.3,
                max_tokens=1024,
            )
            return resp.choices[0].message.content, f"Groq / {groq_model}"
        except ImportError:
            log.warning("groq package not installed. Run: pip install groq")
        except Exception as e:
            log.warning(f"Failed to query Groq API: {e}")

    # 2. Google Gemini
    if gemini_key:
        try:
            import google.generativeai as genai
            genai.configure(api_key=gemini_key)
            log.info("Connecting to Google Gemini API (gemini-1.5-flash)...")
            model = genai.GenerativeModel(
                model_name="gemini-1.5-flash",
                system_instruction=system_prompt
            )
            resp = model.generate_content(user_prompt)
            return resp.text, "Gemini 1.5 Flash"
        except Exception as e:
            log.warning(f"Failed to query Gemini API: {e}")

    # 2. Anthropic Claude
    if anthropic_key:
        try:
            from anthropic import Anthropic
            log.info("Connecting to Anthropic Claude API (claude-3-5-sonnet)...")
            client = Anthropic(api_key=anthropic_key)
            resp = client.messages.create(
                model="claude-3-5-sonnet-20241022",
                max_tokens=1024,
                system=system_prompt,
                messages=[{"role": "user", "content": user_prompt}]
            )
            return resp.content[0].text, "Claude 3.5 Sonnet"
        except Exception as e:
            log.warning(f"Failed to query Anthropic API: {e}")

    # 3. OpenAI
    if openai_key:
        try:
            from openai import OpenAI
            log.info("Connecting to OpenAI API (gpt-4o-mini)...")
            client = OpenAI(api_key=openai_key)
            resp = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ]
            )
            return resp.choices[0].message.content, "GPT-4o Mini"
        except Exception as e:
            log.warning(f"Failed to query OpenAI API: {e}")

    return None, None

# ── Main Orchestrator ──────────────────────────────────────────────────────

def run_rag_assistant(args):
    trade = args.trade
    semester = args.semester
    year = args.year
    query = args.query
    limit = args.limit

    # 1. Retrieve Context Chunks
    try:
        results = retrieve_context(trade, semester, year, query, limit, args)
    except Exception as e:
        log.error(f"Failed to retrieve context from vector database: {e}")
        log.error("Check that your database connection is active and pipeline has run.")
        return

    # 2. Build Prompts
    system_prompt = f"""You are Antigravity, a helpful, personalized student assistant for Chhatrapati Shahu Ji Maharaj University (CSJMU), Kanpur.
The student you are currently assisting is enrolled in:
- Programme / Trade: {trade or "General"}
- Year: {year or "N/A"}
- Semester: {semester or "N/A"}

Your goal is to answer the student's question accurately, basing your answer ONLY on the official university documents provided in the context below.

Follow these strict rules:
1. Grounding: Do not assume, generalize, or hallucinate. Only state facts directly supported by the context. If the context doesn't contain the answer, politely state that you cannot find it in the official records.
2. Personalization: Scope your explanations to this student's specific trade/syllabus.
3. Direct Links: If the context contains direct download links (e.g. `download_url` or `page_url`), you MUST include them inline using standard markdown links and the provided labels (e.g., `[Download Syllabus PDF](url)`). Always prioritize download_url if available. Do not invent links.
4. Style: Be clear, concise, and structured. Use bullet points and bold text for readability.
"""

    context_str = ""
    for idx, r in enumerate(results):
        context_str += f"\n--- DOCUMENT {idx + 1}: {r['doc_title']} (Type: {r['doc_type']}, Category: {r['category']}) ---\n"
        context_str += f"Content: {r['chunk_text']}\n"
        # Determine the link action
        link_target = r['download_url'] or r['page_url'] or r['link']
        context_str += f"Link: {link_target}\n"
        context_str += f"Link Label: {r['link_label']}\n"

    user_prompt = f"""Context:
{context_str}

Student Question: "{query}"

Answer the question now:"""

    # 3. Call LLM
    llm_response, model_name = call_llm(system_prompt, user_prompt)

    # 4. Output Response
    if llm_response:
        print("\n" + "="*80)
        print(f"RESPONSE GENERATED BY: {model_name}")
        print("="*80)
        print(llm_response)
        print("="*80 + "\n")
    else:
        # Dry-run/Mock Mode
        print("\n" + "="*80)
        print("MOCK RAG MODE (NO LLM KEYS FOUND)")
        print("="*80)
        print("We successfully retrieved the matching documents from your Supabase vector store!")
        print("Below is the structured prompt that would be passed to the LLM:")
        print(f"\n[SYSTEM PROMPT]:\n{system_prompt}")
        print(f"\n[USER PROMPT]:\n{user_prompt}")
        print("\n" + "="*80)
        print("SIMULATED GROUNDED RESPONSE:")
        print("="*80)
        print(f"Based on the official CSJMU documents retrieved for {trade or 'General'} student (Semester {semester or 'N/A'}):")
        for idx, r in enumerate(results):
            link = r['download_url'] or r['page_url'] or r['link']
            print(f"\n  • Source Document: {r['doc_title']}")
            print(f"    Action Link    : [{r['link_label']}]({link})")
            print(f"    Excerpt        : {r['chunk_text'][:120]}...")
        print("="*80 + "\n")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="CSJMU Personalized RAG Assistant")
    parser.add_argument("--trade", help="Student's trade (e.g. BCA, MCA, B.Tech CSE)")
    parser.add_argument("--semester", type=int, help="Student's semester (e.g. 1-8)")
    parser.add_argument("--year", type=int, help="Student's year (e.g. 1-4)")
    parser.add_argument("--query", required=True, help="Search query string")
    parser.add_argument("--limit", type=int, default=3, help="Max context documents to retrieve")
    parser.add_argument("--openai", action="store_true", help="Use OpenAI text-embedding-3-small embeddings")

    # DB credentials (fallback to environment variables)
    parser.add_argument("--host", help="Supabase database host url")
    parser.add_argument("--dbname", default="postgres", help="Supabase database name")
    parser.add_argument("--user", default="postgres", help="Supabase database user")
    parser.add_argument("--password", help="Supabase database password")
    parser.add_argument("--port", default="5432", help="Supabase database port")

    args = parser.parse_args()
    run_rag_assistant(args)

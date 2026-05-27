"""
rag_retrieval.py
────────────────
Simulates a personalized RAG search query against the Supabase pgvector database.
Uses the student's trade, year, and semester to filter target notices/documents
before calculating cosine similarity.

Usage:
    python rag_retrieval.py --trade BCA --semester 4 --query "exam schedule date sheet"
"""

import os
import argparse
import logging
import psycopg2
from pipeline_supabase import get_embedding, get_db_connection

# Setup Logging
logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger(__name__)

def run_rag_search(args):
    # Retrieve connection
    try:
        conn = get_db_connection(args)
    except Exception as e:
        log.error(f"Failed to connect to Supabase database: {e}")
        log.error("Make sure your database environment variables are set correctly.")
        return

    # Extract search criteria
    trade = args.trade
    semester = args.semester
    year = args.year
    query = args.query
    limit = args.limit

    log.info("\n" + "="*80)
    log.info("PERSONALIZED RAG SEARCH QUERY")
    log.info("="*80)
    log.info(f"Student Profile : Trade={trade or '(any)'}, Semester={semester or '(any)'}, Year={year or '(any)'}")
    log.info(f"Search Query    : '{query}'")
    log.info("="*80)

    # 1. Generate query embedding
    openai_client = None
    if args.openai:
        try:
            from openai import OpenAI
            api_key = os.environ.get("OPENAI_API_KEY")
            if api_key:
                openai_client = OpenAI(api_key=api_key)
        except ImportError:
            pass
            
    query_vector = get_embedding(query, openai_client)
    # Format embedding as vector string: '[0.01, -0.05, ...]'
    query_vector_str = "[" + ",".join(map(str, query_vector)) + "]"

    # 2. Execute SQL with personalized filters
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
            dm.applies_all,
            dm.trades,
            dm.semesters,
            dm.years,
            1 - (dc.embedding <=> %s::vector) AS similarity
        FROM document_chunks dc
        JOIN documents d ON dc.doc_id = d.id
        JOIN document_metadata dm ON d.id = dm.doc_id
        WHERE 
            -- 1. Universal notices always apply OR Trade must match
            (dm.applies_all = TRUE OR dm.trades IS NULL OR cardinality(dm.trades) = 0 OR %s = ANY(dm.trades))
            AND
            -- 2. Semester filter (notice has empty/broad semester OR matches student's semester OR is a syllabus)
            (dm.category = 'syllabus' OR dm.semesters IS NULL OR cardinality(dm.semesters) = 0 OR %s = ANY(dm.semesters))
            AND
            -- 3. Year filter (notice has empty/broad year OR matches student's year OR is a syllabus)
            (dm.category = 'syllabus' OR dm.years IS NULL OR cardinality(dm.years) = 0 OR %s = ANY(dm.years))
        ORDER BY similarity DESC
        LIMIT %s;
    """

    results = []
    with conn.cursor() as c:
        # Pass parameters
        # If no profile parameters are provided, pass None so the ANY filter is bypassed
        c.execute(sql, (
            query_vector_str,
            trade if trade else None,
            int(semester) if semester else None,
            int(year) if year else None,
            limit
        ))
        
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
                "applies_all": r[9],
                "trades": r[10],
                "semesters": r[11],
                "years": r[12],
                "similarity": r[13]
            })
            
    conn.close()

    # 3. Print results in a beautiful format
    if not results:
        log.info("No matching records found matching the personalized filters.")
        return

    log.info(f"Retrieved {len(results)} matching chunks (sorted by vector similarity):")
    for idx, r in enumerate(results):
        log.info(f"\n[{idx + 1}] Similarity: {r['similarity']:.4f} | Category: {r['category']} | Target: Trades={r['trades']}, Sems={r['semesters']}, Years={r['years']}")
        log.info(f"    Source Document: '{r['doc_title']}'")
        log.info(f"    Snippet: {r['chunk_text'][:180].replace(chr(10), ' ')}...")
        
        # Link Recommendation Details
        if r['download_url']:
            log.info(f"    → Link Action: [{r['link_label']}]({r['download_url']})")
        elif r['page_url']:
            log.info(f"    → Link Action: [{r['link_label']}]({r['page_url']})")
        else:
            log.info(f"    → Link Action: [View Document]({r['link']})")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Simulate personalized RAG search on Supabase")
    parser.add_argument("--trade", help="Student's trade (e.g. BCA, MCA, B.Tech CSE)")
    parser.add_argument("--semester", type=int, help="Student's semester (e.g. 1-8)")
    parser.add_argument("--year", type=int, help="Student's year (e.g. 1-4)")
    parser.add_argument("--query", required=True, help="Search query string")
    parser.add_argument("--limit", type=int, default=3, help="Max results to return")
    parser.add_argument("--openai", action="store_true", help="Use OpenAI text-embedding-3-small embeddings")

    # DB credentials (fallback to environment variables)
    parser.add_argument("--host", help="Supabase database host url")
    parser.add_argument("--dbname", default="postgres", help="Supabase database name")
    parser.add_argument("--user", default="postgres", help="Supabase database user")
    parser.add_argument("--password", help="Supabase database password")
    parser.add_argument("--port", default="5432", help="Supabase database port")

    args = parser.parse_args()
    run_rag_search(args)

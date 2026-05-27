"""
pipeline_supabase.py
────────────────────
Supabase pgvector Ingestion Pipeline for CSJMU Student Assistant.
Initializes PostgreSQL database using supabase_schema.sql, pre-populates course mappings,
tags scraped documents, chunks text, generates embeddings, and saves to Supabase.

Setup:
    Set the following environment variables or pass them as arguments:
    SUPABASE_DB_HOST, SUPABASE_DB_NAME, SUPABASE_DB_USER, SUPABASE_DB_PASSWORD, SUPABASE_DB_PORT

Usage:
    # Initialize schema and ingest
    python pipeline_supabase.py --init --input scraped_data/scraped_items.jsonl
"""

import os
import re
import json
import math
import hashlib
import random
import argparse
import logging
import psycopg2
from psycopg2.extras import execute_values
from pathlib import Path
from tagger import tag_document
from db_setup import DEFAULT_METADATA

# Setup Logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger(__name__)

# ── Pure Python Recursive / Boundary-Aware Text Splitter ───────────────────

def split_text(text: str, chunk_size: int = 500, chunk_overlap: int = 50) -> list[str]:
    """
    Split text into chunks of roughly chunk_size, trying to break at sentence
    or newline boundaries.
    """
    if not text or len(text.strip()) == 0:
        return []
    
    text = re.sub(r'\s+', ' ', text).strip() # clean extra spacing
    chunks = []
    start = 0
    
    while start < len(text):
        end = min(start + chunk_size, len(text))
        
        # Look back up to 100 characters for a clean sentence or boundary
        if end < len(text):
            boundary = -1
            for i in range(end - 1, max(start, end - 100), -1):
                if text[i] in ('.', '?', '!', '\n'):
                    boundary = i + 1
                    break
            if boundary != -1:
                end = boundary
        
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
            
        start = end - chunk_overlap
        if start >= len(text) or end >= len(text):
            break
            
    return chunks

# ── Embeddings: sentence-transformers all-MiniLM-L6-v2 (384-dim, CPU) ───────────────
# Next.js uses @xenova/transformers with the same model — identical vector space.

_local_model = None

def get_embeddings_batch(texts: list[str], openai_client=None) -> list[list[float]]:
    """
    Generate 384-dim embeddings using all-MiniLM-L6-v2 (CPU, no GPU, free forever).
    Next.js query side uses @xenova/transformers with the same model for compatibility.
    """
    if not texts:
        return []

    global _local_model
    if _local_model is None:
        from sentence_transformers import SentenceTransformer
        os.environ["TOKENIZERS_PARALLELISM"] = "false"
        log.info("Loading all-MiniLM-L6-v2 (CPU)...")
        _local_model = SentenceTransformer('all-MiniLM-L6-v2')
        log.info("Embedding model loaded.")

    embeddings = _local_model.encode(texts, batch_size=64, show_progress_bar=False)
    return embeddings.tolist()


def get_embedding(text: str, openai_client=None) -> list[float]:
    """Generate a single 384-dim embedding. openai_client kept for API compatibility."""
    return get_embeddings_batch([text])[0]

# ── Load Environment Variables from .env.local ──────────────────────────────

def load_env_local():
    """Manually parse .env.local to load keys into os.environ (DX optimization)."""
    env_path = Path(".env.local")
    if env_path.exists():
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if "=" in line:
                    key, val = line.split("=", 1)
                    # Strip surrounding quotes and whitespace
                    key = key.strip()
                    val = val.strip().strip("'\"")
                    os.environ[key] = val
        log.info("Loaded connection details from .env.local")

load_env_local()

# ── Database Connection ────────────────────────────────────────────────────

def get_db_connection(args):
    """Retrieve connection to Supabase PostgreSQL database."""
    host = args.host or os.environ.get("SUPABASE_DB_HOST") or os.environ.get("DB_HOST")
    dbname = args.dbname or os.environ.get("SUPABASE_DB_NAME") or os.environ.get("DB_NAME") or "postgres"
    user = args.user or os.environ.get("SUPABASE_DB_USER") or os.environ.get("DB_USER") or "postgres"
    password = args.password or os.environ.get("SUPABASE_DB_PASSWORD") or os.environ.get("DB_PASSWORD")
    port = args.port or os.environ.get("SUPABASE_DB_PORT") or os.environ.get("DB_PORT") or "5432"

    if not host or not password:
        raise ValueError(
            "Missing Supabase connection details. Provide host and password "
            "via arguments or in .env.local (keys: SUPABASE_DB_HOST/DB_HOST and SUPABASE_DB_PASSWORD/DB_PASSWORD)."
        )

    log.info(f"Connecting to Supabase PostgreSQL: {host}:{port}/{dbname} (User: {user})")
    return psycopg2.connect(
        host=host,
        database=dbname,
        user=user,
        password=password,
        port=port
    )

# ── Database Initialization ───────────────────────────────────────────────

def init_database(conn):
    """Execute supabase_schema.sql to set up tables and HNSW index."""
    log.info("Initializing database schema...")
    schema_path = Path("supabase_schema.sql")
    if not schema_path.exists():
        log.error("supabase_schema.sql not found in workspace!")
        return False
        
    with open(schema_path, "r", encoding="utf-8") as f:
        sql = f.read()

    with conn.cursor() as c:
        c.execute(sql)
    conn.commit()
    log.info("Database schema initialized successfully.")
    return True

# ── Populate Course Metadata ──────────────────────────────────────────────

def populate_metadata(conn):
    """Pre-populate default CSJMU courses and subject maps."""
    log.info("Populating default curriculum metadata...")
    with conn.cursor() as c:
        for prog_code, info in DEFAULT_METADATA.items():
            c.execute("""
                INSERT INTO programmes (code, name, duration_years)
                VALUES (%s, %s, %s)
                ON CONFLICT (code) DO UPDATE 
                SET name = EXCLUDED.name, duration_years = EXCLUDED.duration_years;
            """, (prog_code, info["name"], info["duration_years"]))

            for sem, subs in info["semesters"].items():
                sem_num = int(sem)
                year_num = (sem_num + 1) // 2
                for sub in subs:
                    c.execute("""
                        INSERT INTO subjects (programme_code, year, semester, subject_name)
                        VALUES (%s, %s, %s, %s)
                        ON CONFLICT (programme_code, semester, subject_name) DO NOTHING;
                    """, (prog_code, year_num, sem_num, sub))
        conn.commit()
    log.info("Populated reference metadata.")

# ── Ingest Documents ───────────────────────────────────────────────────────

def ingest_documents(args):
    input_path = Path(args.input)
    if not input_path.exists():
        log.error(f"Input scraper file not found: {args.input}")
        return

    # Check for connection
    try:
        conn = get_db_connection(args)
    except Exception as e:
        log.error(f"Failed to connect to Supabase PostgreSQL: {e}")
        log.error("Make sure your database environment variables are set correctly.")
        return

    # Initialize schema if requested
    if args.init:
        if not init_database(conn):
            conn.close()
            return
        populate_metadata(conn)

    # Initialize OpenAI Client if requested
    openai_client = None
    if args.openai:
        try:
            from openai import OpenAI
            api_key = os.environ.get("OPENAI_API_KEY")
            if not api_key:
                log.warning("OPENAI_API_KEY env var not set. Falling back to offline mock embeddings.")
            else:
                openai_client = OpenAI(api_key=api_key)
                log.info("Initialized OpenAI Client for embeddings.")
        except ImportError:
            log.warning("openai Python SDK not installed. Run: pip install openai")
            log.warning("Falling back to offline mock embeddings.")

    # Read items
    items = []
    with open(input_path, encoding="utf-8") as f:
        for line in f:
            if line.strip():
                items.append(json.loads(line))

    log.info(f"Loaded {len(items)} documents from scraper output.")

    doc_count = 0
    chunk_count = 0

    docs_data = []
    metadata_data = []
    chunks_data = []

    log.info("Generating embeddings and preparing bulk insertion payload...")
    for idx, item in enumerate(items):
        title = item.get("title", "")
        raw_text = item.get("raw_text") or ""
        doc_id = item.get("id")

        # 1. Run Tagger
        tags = tag_document(title, raw_text)
        
        trades = tags.get("trades", [])
        years = tags.get("years", [])
        semesters = tags.get("semesters", [])
        category = tags.get("category", "notification")
        applies_all = tags.get("applies_all", False)

        # Accumulate document data
        docs_data.append((
            doc_id,
            title,
            item.get("doc_type", "notification"),
            item.get("link", ""),
            raw_text or None,
            item.get("scraped_at", "")
        ))

        # Accumulate metadata
        metadata_data.append((
            doc_id,
            category,
            trades,
            years,
            semesters,
            applies_all,
            item.get("download_url"),
            item.get("page_url"),
            item.get("link_type"),
            item.get("link_label")
        ))

        # 2. Chunk text
        if raw_text and len(raw_text.strip()) > 50:
            chunks = split_text(raw_text, chunk_size=500, chunk_overlap=50)
        else:
            chunks = [title]

        # 3. Embed chunks (per-document batching)
        embeddings = get_embeddings_batch(chunks, openai_client)
        for c_idx, (chunk_txt, embedding) in enumerate(zip(chunks, embeddings)):
            chunk_id = f"{doc_id}_{c_idx}"
            embedding_str = "[" + ",".join(map(str, embedding)) + "]"
            chunks_data.append((
                chunk_id,
                doc_id,
                c_idx,
                chunk_txt,
                embedding_str
            ))
            chunk_count += 1

        doc_count += 1
        if doc_count % 50 == 0:
            log.info(f"  Generated embeddings for {doc_count}/{len(items)} documents...")

    log.info("Connecting to Supabase and executing bulk database operations...")
    with conn.cursor() as c:
        # Clean up old records for these document IDs (safeguard for re-runs)
        doc_ids = [d[0] for d in docs_data]
        if doc_ids and not args.init:
            log.info("Deleting old chunks and metadata...")
            c.execute("DELETE FROM document_metadata WHERE doc_id = ANY(%s)", (doc_ids,))
            c.execute("DELETE FROM document_chunks WHERE doc_id = ANY(%s)", (doc_ids,))

        # 1. Bulk insert raw documents in batches of 50
        log.info(f"Bulk inserting {len(docs_data)} documents in batches...")
        for i in range(0, len(docs_data), 50):
            batch = docs_data[i:i+50]
            execute_values(c, """
                INSERT INTO documents (id, title, doc_type, link, raw_text, scraped_at)
                VALUES %s
                ON CONFLICT (id) DO UPDATE SET
                    title = EXCLUDED.title,
                    doc_type = EXCLUDED.doc_type,
                    link = EXCLUDED.link,
                    raw_text = EXCLUDED.raw_text,
                    scraped_at = EXCLUDED.scraped_at;
            """, batch)

        # 2. Bulk insert document metadata in batches of 100
        log.info(f"Bulk inserting metadata records in batches...")
        for i in range(0, len(metadata_data), 100):
            batch = metadata_data[i:i+100]
            execute_values(c, """
                INSERT INTO document_metadata (
                    doc_id, category, trades, years, semesters, applies_all,
                    download_url, page_url, link_type, link_label
                ) VALUES %s
                ON CONFLICT (doc_id) DO UPDATE SET
                    category = EXCLUDED.category,
                    trades = EXCLUDED.trades,
                    years = EXCLUDED.years,
                    semesters = EXCLUDED.semesters,
                    applies_all = EXCLUDED.applies_all,
                    download_url = EXCLUDED.download_url,
                    page_url = EXCLUDED.page_url,
                    link_type = EXCLUDED.link_type,
                    link_label = EXCLUDED.link_label;
            """, batch)

        # 3. Bulk insert chunks in batches of 500
        log.info(f"Bulk inserting {len(chunks_data)} chunks...")
        for i in range(0, len(chunks_data), 500):
            batch = chunks_data[i:i+500]
            execute_values(c, """
                INSERT INTO document_chunks (id, doc_id, chunk_index, chunk_text, embedding)
                VALUES %s
                ON CONFLICT (id) DO UPDATE SET
                    chunk_text = EXCLUDED.chunk_text,
                    embedding = EXCLUDED.embedding;
            """, batch, template="(%s, %s, %s, %s, %s::vector)")
            
        conn.commit()

    conn.close()
    log.info("Supabase ingestion complete!")
    log.info(f"Ingested {doc_count} documents and {chunk_count} text chunks into Supabase pgvector database.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="CSJMU Ingestion Pipeline for Supabase pgvector")
    
    # Ingestion arguments
    parser.add_argument("--input", default="scraped_data/scraped_items.jsonl",
                        help="Path to scraped_items.jsonl scraper output")
    parser.add_argument("--init", action="store_true",
                        help="Execute supabase_schema.sql and load default metadata before ingestion")
    parser.add_argument("--openai", action="store_true",
                        help="Use OpenAI text-embedding-3-small instead of mock offline embeddings")
    
    # DB credentials (fallback to environment variables if not provided)
    parser.add_argument("--host", help="Supabase database host url")
    parser.add_argument("--dbname", default="postgres", help="Supabase database name")
    parser.add_argument("--user", default="postgres", help="Supabase database user")
    parser.add_argument("--password", help="Supabase database password")
    parser.add_argument("--port", default="5432", help="Supabase database port")

    args = parser.parse_args()
    ingest_documents(args)

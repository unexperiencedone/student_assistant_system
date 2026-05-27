"""
pipeline.py
───────────
CSJMU RAG Ingestion Pipeline.
Reads scraped items, tags them using tagger.py, chunks the text,
generates embeddings, and saves them to the SQLite database.

Usage:
    # Run setup first
    python db_setup.py

    # Run ingestion pipeline
    python pipeline.py --input scraped_data/scraped_items.jsonl
"""

import os
import re
import json
import math
import sqlite3
import hashlib
import random
import argparse
import logging
from pathlib import Path
from tagger import tag_document

# Setup Logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger(__name__)

DB_FILE = "csjmu_assistant.db"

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

# ── Embedding Generator ────────────────────────────────────────────────────

def get_embedding(text: str, openai_client=None) -> list[float]:
    """
    Generate a 1536-dimensional embedding vector for a given text.
    - If openai_client is provided, calls text-embedding-3-small.
    - Otherwise, falls back to a deterministic, unit-length mock embedding
      seeded by the text's MD5 hash (perfect for offline testing and fast runs).
    """
    if openai_client:
        try:
            resp = openai_client.embeddings.create(
                model="text-embedding-3-small",
                input=[text]
            )
            return resp.data[0].embedding
        except Exception as e:
            log.warning(f"OpenAI embedding failed, falling back to deterministic mock: {e}")

    # Offline deterministic unit vector (magnitude = 1.0)
    h = hashlib.md5(text.encode("utf-8")).hexdigest()
    random.seed(h)
    
    # Generate 1536 floats
    vec = [random.uniform(-1.0, 1.0) for _ in range(1536)]
    
    # Normalize to unit length for fast cosine similarity via dot product
    mag = math.sqrt(sum(x * x for x in vec))
    if mag > 0:
        vec = [x / mag for x in vec]
        
    return vec

# ── Ingestion Logic ────────────────────────────────────────────────────────

def ingest_documents(input_jsonl: str, db_path: str, use_openai: bool = False):
    """Read scraped items, tag them, chunk them, embed them, and insert into DB."""
    input_path = Path(input_jsonl)
    if not input_path.exists():
        log.error(f"Scraper output file not found: {input_jsonl}")
        return

    # Check if DB exists
    if not Path(db_path).exists():
        log.warning(f"Database {db_path} does not exist. Please run db_setup.py first.")
        return

    # Setup OpenAI if requested
    openai_client = None
    if use_openai:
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

    # Connect to SQLite
    conn = sqlite3.connect(db_path)
    c = conn.cursor()

    doc_count = 0
    chunk_count = 0

    for item in items:
        title = item.get("title", "")
        raw_text = item.get("raw_text") or ""
        doc_id = item.get("id")

        # 1. Generate Tags
        tags = tag_document(title, raw_text)
        item["tags"] = tags

        # 2. Insert Document
        c.execute("""
            INSERT OR REPLACE INTO documents (
                id, title, doc_type, link, download_url, page_url, raw_text, scraped_at, tags_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            doc_id,
            title,
            item.get("doc_type", "notification"),
            item.get("link", ""),
            item.get("download_url"),
            item.get("page_url"),
            raw_text or None,
            item.get("scraped_at", ""),
            json.dumps(tags)
        ))

        # 3. Clean up old chunks for this doc
        c.execute("DELETE FROM document_chunks WHERE doc_id = ?", (doc_id,))

        # 4. Chunk text
        chunks = []
        # If document has raw_text, split it. Otherwise, use title as sole chunk.
        if raw_text and len(raw_text.strip()) > 50:
            chunks = split_text(raw_text, chunk_size=500, chunk_overlap=50)
        else:
            chunks = [title]

        # 5. Embed & Save chunks
        for idx, chunk_txt in enumerate(chunks):
            chunk_id = f"{doc_id}_{idx}"
            embedding = get_embedding(chunk_txt, openai_client)
            
            c.execute("""
                INSERT INTO document_chunks (
                    id, doc_id, chunk_index, chunk_text, embedding_json, 
                    trades_json, years_json, semesters_json, category
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                chunk_id,
                doc_id,
                idx,
                chunk_txt,
                json.dumps(embedding),
                json.dumps(tags.get("trades", [])),
                json.dumps(tags.get("years", [])),
                json.dumps(tags.get("semesters", [])),
                tags.get("category", "notification")
            ))
            chunk_count += 1
        
        doc_count += 1
        if doc_count % 50 == 0:
            log.info(f"  Processed {doc_count}/{len(items)} documents...")

    conn.commit()
    conn.close()

    log.info(f"Ingestion complete!")
    log.info(f"Saved {doc_count} documents and {chunk_count} text chunks to {db_path}.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="CSJMU Ingestion Pipeline")
    parser.add_argument("--input", default="scraped_data/scraped_items.jsonl",
                        help="Path to scraped_items.jsonl scraper output")
    parser.add_argument("--db", default=DB_FILE,
                        help="Path to SQLite database file")
    parser.add_argument("--openai", action="store_true",
                        help="Use OpenAI text-embedding-3-small instead of mock")
    args = parser.parse_args()

    ingest_documents(args.input, args.db, args.openai)

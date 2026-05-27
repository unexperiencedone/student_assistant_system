"""
validate_system.py
──────────────────
CSJMU RAG System Diagnostic & Validation Script.
Verifies connection to Supabase, checks database schema tables,
confirms pgvector indexing status, and validates query orchestration.

Usage:
    python validate_system.py
    python validate_system.py --openai
"""

import os
import argparse
import sys
import logging
import psycopg2
from pathlib import Path
from pipeline_supabase import load_env_local, get_embedding

# Setup Logging
logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger(__name__)

class SystemValidator:
    def __init__(self, use_openai=False):
        self.use_openai = use_openai
        self.errors = []
        self.warnings = []
        self.db_conn = None

    def report(self, test_name, status, details=""):
        icon = "[ OK ]" if status == "OK" else ("[WARN]" if status == "WARN" else "[FAIL]")
        log.info(f"  {icon} {test_name:<30} {details}")

    def run_diagnostics(self):
        log.info("=" * 80)
        log.info("CSJMU STUDENT ASSISTANT — SYSTEM DIAGNOSTIC REPORT")
        log.info("=" * 80)

        # 1. Check .env.local file
        env_path = Path(".env.local")
        if env_path.exists():
            self.report(".env.local Configuration", "OK", f"Found .env.local file ({env_path.stat().st_size} bytes)")
        else:
            self.report(".env.local Configuration", "WARN", "No .env.local file found. Relying on environment variables.")
            self.warnings.append("No .env.local configuration file detected.")

        # 2. Check Database Environment Variables
        host = os.environ.get("SUPABASE_DB_HOST") or os.environ.get("DB_HOST")
        password = os.environ.get("SUPABASE_DB_PASSWORD") or os.environ.get("DB_PASSWORD")
        
        if host and password:
            self.report("DB Environment Keys", "OK", f"Host: {host[:20]}... | Password: [HIDDEN]")
        else:
            self.report("DB Environment Keys", "FAIL", "Missing SUPABASE_DB_HOST or SUPABASE_DB_PASSWORD env variables.")
            self.errors.append("Database connection details are missing from the environment.")
            return False

        # 3. Test Database Connection
        try:
            dbname = os.environ.get("SUPABASE_DB_NAME") or os.environ.get("DB_NAME") or "postgres"
            user = os.environ.get("SUPABASE_DB_USER") or os.environ.get("DB_USER") or "postgres"
            port = os.environ.get("SUPABASE_DB_PORT") or os.environ.get("DB_PORT") or "5432"
            
            self.db_conn = psycopg2.connect(
                host=host,
                database=dbname,
                user=user,
                password=password,
                port=port
            )
            self.report("Database Connectivity", "OK", f"Connected successfully to {host}:{port}")
        except Exception as e:
            self.report("Database Connectivity", "FAIL", f"Failed to connect: {e}")
            self.errors.append(f"Connection to Supabase failed: {e}")
            return False

        # 4. Check Database Tables Schema
        required_tables = ["programmes", "subjects", "documents", "document_metadata", "document_chunks"]
        schema_ok = True
        with self.db_conn.cursor() as c:
            for table in required_tables:
                c.execute("""
                    SELECT EXISTS (
                        SELECT FROM information_schema.tables 
                        WHERE table_schema = 'public' AND table_name = %s
                    );
                """, (table,))
                exists = c.fetchone()[0]
                if exists:
                    # Count rows
                    c.execute(f"SELECT COUNT(1) FROM {table}")
                    row_count = c.fetchone()[0]
                    self.report(f"Table '{table}' status", "OK", f"Exists | Row Count: {row_count}")
                else:
                    self.report(f"Table '{table}' status", "FAIL", "Not found in database schema!")
                    schema_ok = False
                    self.errors.append(f"Required table '{table}' is missing from the database.")
            
            if schema_ok:
                self.report("Database Schema Status", "OK", "All required normalized tables are present.")
            else:
                self.report("Database Schema Status", "FAIL", "One or more tables are missing. Run pipeline_supabase.py --init")

        # 5. Check Vector Extension and Index
        with self.db_conn.cursor() as c:
            try:
                c.execute("SELECT extname FROM pg_extension WHERE extname = 'vector';")
                ext_exists = c.fetchone()
                if ext_exists:
                    self.report("pgvector Extension", "OK", "pgvector is active in PostgreSQL.")
                else:
                    self.report("pgvector Extension", "FAIL", "pgvector extension is not enabled in database.")
                    self.errors.append("pgvector extension is missing.")

                # Check index
                c.execute("""
                    SELECT indexname FROM pg_indexes 
                    WHERE tablename = 'document_chunks' AND indexname = 'document_chunks_hnsw_idx';
                """)
                idx_exists = c.fetchone()
                if idx_exists:
                    self.report("HNSW Similarity Index", "OK", "HNSW vector search index 'document_chunks_hnsw_idx' is active.")
                else:
                    self.report("HNSW Similarity Index", "WARN", "HNSW index not found. Direct search will run sequentially.")
                    self.warnings.append("HNSW index is missing. Run supabase_schema.sql to build it.")
            except Exception as e:
                self.report("Extension / Index Verification", "FAIL", f"SQL Error checking extensions: {e}")

        # 6. Verify Embedding API Configuration
        if self.use_openai:
            openai_key = os.environ.get("OPENAI_API_KEY")
            if openai_key:
                try:
                    # Try a small embedding generation to verify key
                    vec = get_embedding("test", openai_client=None)  # triggers mock fallback or raw call
                    # To test live OpenAI connection:
                    from openai import OpenAI
                    client = OpenAI(api_key=openai_key)
                    resp = client.embeddings.create(model="text-embedding-3-small", input=["test"])
                    self.report("Embedding API Validation", "OK", f"Connected to OpenAI. Vector dims: {len(resp.data[0].embedding)}")
                except Exception as e:
                    self.report("Embedding API Validation", "FAIL", f"OpenAI embedding failed: {e}")
                    self.errors.append(f"OpenAI embedding verification failed: {e}")
            else:
                self.report("Embedding API Validation", "FAIL", "OpenAI requested but OPENAI_API_KEY env key is missing.")
                self.errors.append("OPENAI_API_KEY is not defined in environment/ .env.local")
        else:
            # Local mock/CPU embedding verification
            try:
                vec = get_embedding("test", openai_client=None)
                self.report("Embedding API Validation", "OK", f"Local CPU active. Vector dims: {len(vec)} | L2 Magnitude: {sum(x*x for x in vec):.2f}")
            except Exception as e:
                self.report("Embedding API Validation", "FAIL", f"Embedding generation failed: {e}")
                self.errors.append(f"Embedding generation fails: {e}")

        # 7. Execute Test Retrieval query
        with self.db_conn.cursor() as c:
            try:
                # Use a dummy vector matching dynamic length
                dummy_len = len(get_embedding("test", openai_client=None))
                test_vec = [0.0] * dummy_len
                test_vec[0] = 1.0  # unit vector
                test_vec_str = "[" + ",".join(map(str, test_vec)) + "]"
                
                c.execute("""
                    SELECT d.title, dm.category 
                    FROM document_chunks dc
                    JOIN documents d ON dc.doc_id = d.id
                    JOIN document_metadata dm ON d.id = dm.doc_id
                    LIMIT 1;
                """)
                test_row = c.fetchone()
                if test_row:
                    self.report("Personalized RAG Query", "OK", "JOIN on chunks, documents, and metadata works.")
                else:
                    self.report("Personalized RAG Query", "WARN", "RAG query parses, but table contains no documents.")
                    self.warnings.append("No documents available for RAG test.")
            except Exception as e:
                self.report("Personalized RAG Query", "FAIL", f"SQL execution failed: {e}")
                self.errors.append(f"RAG query execution failed: {e}")

        # Close Connection
        if self.db_conn:
            self.db_conn.close()

        # ── Print Final Summary ──
        log.info("\n" + "=" * 80)
        log.info("DIAGNOSTIC SUMMARY")
        log.info("=" * 80)
        log.info(f"Errors Found   : {len(self.errors)}")
        log.info(f"Warnings Found : {len(self.warnings)}")
        
        if len(self.errors) == 0:
            log.info("System Health: [ HEALTHY ] — System is production-ready for personalized RAG assistant!")
        else:
            log.info("System Health: [ ISSUES DETECTED ] — Fix the issues listed below before running.")
            for idx, err in enumerate(self.errors):
                log.info(f"  {idx + 1}. ERROR: {err}")
        for idx, warn in enumerate(self.warnings):
            log.info(f"  {idx + 1}. WARNING: {warn}")
        log.info("=" * 80 + "\n")
        
        return len(self.errors) == 0

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="CSJMU RAG System Health Validator")
    parser.add_argument("--openai", action="store_true", help="Validate live OpenAI connection details")
    args = parser.parse_args()

    validator = SystemValidator(use_openai=args.openai)
    success = validator.run_diagnostics()
    
    if not success:
        sys.exit(1)

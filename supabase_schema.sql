-- supabase_schema.sql
-- Schema for CSJMU Student Assistant System
-- Embeddings: all-MiniLM-L6-v2 (384-dim, sentence-transformers CPU pipeline)
-- Query-time: @xenova/transformers in Next.js uses same model — compatible vectors

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- ════════════════════════════════════════════════════════
-- CLEAN SLATE: Drop all tables in reverse dependency order
-- ════════════════════════════════════════════════════════
DROP TABLE IF EXISTS research_learning_signals;
DROP TABLE IF EXISTS research_interaction_log;
DROP TABLE IF EXISTS mock_test_sessions;
DROP TABLE IF EXISTS academic_calendar;
DROP TABLE IF EXISTS question_papers;
DROP TABLE IF EXISTS attendance_records;
DROP TABLE IF EXISTS notification_reads;
DROP TABLE IF EXISTS student_profiles;
DROP TABLE IF EXISTS document_chunks;
DROP TABLE IF EXISTS document_metadata;
DROP TABLE IF EXISTS documents;
DROP TABLE IF EXISTS subjects;
DROP TABLE IF EXISTS programmes;

-- ════════════════════════════════════════════════════════
-- CORE CURRICULUM TABLES
-- ════════════════════════════════════════════════════════

-- 1. programmes
CREATE TABLE programmes (
    code          VARCHAR(20)  PRIMARY KEY,
    name          VARCHAR(150) NOT NULL,
    duration_years INTEGER     NOT NULL
);

-- 2. subjects
CREATE TABLE subjects (
    id               SERIAL       PRIMARY KEY,
    programme_code   VARCHAR(20)  REFERENCES programmes(code) ON DELETE CASCADE,
    year             INTEGER      NOT NULL,
    semester         INTEGER      NOT NULL,
    subject_name     VARCHAR(150) NOT NULL,
    UNIQUE(programme_code, semester, subject_name)
);

-- ════════════════════════════════════════════════════════
-- RAG KNOWLEDGE BASE TABLES
-- ════════════════════════════════════════════════════════

-- 3. documents (raw scraped/uploaded content)
CREATE TABLE documents (
    id          VARCHAR(64)  PRIMARY KEY,
    title       TEXT         NOT NULL,
    doc_type    VARCHAR(50)  NOT NULL,
    link        TEXT         NOT NULL,
    raw_text    TEXT,
    scraped_at  TIMESTAMPTZ  NOT NULL
);

-- 4. document_metadata (targeting + link CTAs)
CREATE TABLE document_metadata (
    doc_id       VARCHAR(64)  PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
    category     VARCHAR(50),
    trades       VARCHAR(50)[] DEFAULT '{}',
    years        INTEGER[]     DEFAULT '{}',
    semesters    INTEGER[]     DEFAULT '{}',
    applies_all  BOOLEAN       DEFAULT FALSE,
    download_url TEXT,
    page_url     TEXT,
    link_type    VARCHAR(50),
    link_label   VARCHAR(100)
);

-- 5. document_chunks (768-dim nomic-embed-text vectors)
CREATE TABLE document_chunks (
    id           VARCHAR(70)  PRIMARY KEY,
    doc_id       VARCHAR(64)  REFERENCES documents(id) ON DELETE CASCADE,
    chunk_index  INTEGER      NOT NULL,
    chunk_text   TEXT         NOT NULL,
    embedding    vector(384)  -- all-MiniLM-L6-v2 (384-dim, CPU, sentence-transformers)
);

-- HNSW index for fast cosine similarity search
CREATE INDEX document_chunks_hnsw_idx
ON document_chunks
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);
-- Vector search helper function for 384-dim all-MiniLM-L6-v2 embeddings
CREATE OR REPLACE FUNCTION search_document_chunks(
    query_embedding float8[],
    match_count integer DEFAULT 5
)
RETURNS TABLE (
    id VARCHAR(70),
    doc_id VARCHAR(64),
    chunk_index INTEGER,
    chunk_text TEXT,
    embedding vector,
    distance FLOAT
)
AS $$
    SELECT
        id,
        doc_id,
        chunk_index,
        chunk_text,
        embedding,
        embedding <=> query_embedding::vector AS distance
    FROM document_chunks
    ORDER BY embedding <=> query_embedding::vector
    LIMIT match_count;
$$ LANGUAGE sql STABLE;
-- ════════════════════════════════════════════════════════
-- STUDENT IDENTITY & PROFILES
-- ════════════════════════════════════════════════════════

-- 6. student_profiles (roll number based identity)
CREATE TABLE student_profiles (
    roll_number      VARCHAR(20)  PRIMARY KEY,
    name             VARCHAR(100) NOT NULL,
    programme_code   VARCHAR(20)  REFERENCES programmes(code),
    year             INTEGER      NOT NULL,
    semester         INTEGER      NOT NULL,
    phone            VARCHAR(15),
    research_consent BOOLEAN      DEFAULT FALSE, -- affective computing opt-in
    created_at       TIMESTAMPTZ  DEFAULT NOW(),
    last_login       TIMESTAMPTZ
);

-- ════════════════════════════════════════════════════════
-- NOTIFICATION TRACKING
-- ════════════════════════════════════════════════════════

-- 7. notification_reads (read/unread state per student)
CREATE TABLE notification_reads (
    id           SERIAL       PRIMARY KEY,
    roll_number  VARCHAR(20)  REFERENCES student_profiles(roll_number) ON DELETE CASCADE,
    doc_id       VARCHAR(64)  REFERENCES documents(id) ON DELETE CASCADE,
    read_at      TIMESTAMPTZ  DEFAULT NOW(),
    UNIQUE(roll_number, doc_id)
);

-- ════════════════════════════════════════════════════════
-- ATTENDANCE
-- ════════════════════════════════════════════════════════

-- 8. attendance_records
CREATE TABLE attendance_records (
    id           SERIAL      PRIMARY KEY,
    roll_number  VARCHAR(20) REFERENCES student_profiles(roll_number) ON DELETE CASCADE,
    subject_id   INTEGER     REFERENCES subjects(id) ON DELETE CASCADE,
    date         DATE        NOT NULL,
    status       VARCHAR(10) CHECK (status IN ('present', 'absent', 'holiday')) NOT NULL,
    UNIQUE(roll_number, subject_id, date)
);

-- Index for fast per-student queries
CREATE INDEX attendance_roll_idx ON attendance_records(roll_number);

-- ════════════════════════════════════════════════════════
-- QUESTION PAPERS
-- ════════════════════════════════════════════════════════

-- 9. question_papers
CREATE TABLE question_papers (
    id               VARCHAR(64)  PRIMARY KEY,
    programme_code   VARCHAR(20),
    year             INTEGER,
    semester         INTEGER,
    subject_name     VARCHAR(150),
    exam_year        INTEGER,
    file_url         TEXT         NOT NULL,   -- Supabase Storage URL
    uploaded_by      VARCHAR(20),             -- roll_number or 'admin'
    verified         BOOLEAN      DEFAULT FALSE,
    created_at       TIMESTAMPTZ  DEFAULT NOW()
);

CREATE INDEX qpapers_programme_idx ON question_papers(programme_code, semester, exam_year);

-- ════════════════════════════════════════════════════════
-- ACADEMIC CALENDAR
-- ════════════════════════════════════════════════════════

-- 10. academic_calendar
CREATE TABLE academic_calendar (
    id           SERIAL       PRIMARY KEY,
    event_name   VARCHAR(200) NOT NULL,
    event_type   VARCHAR(50)  CHECK (event_type IN (
                     'exam', 'holiday', 'semester_start',
                     'semester_end', 'result', 'fee_deadline', 'other'
                 )),
    start_date   DATE         NOT NULL,
    end_date     DATE,
    applies_to   VARCHAR(20)[] DEFAULT '{}',  -- programme codes, empty = all
    description  TEXT,
    created_at   TIMESTAMPTZ  DEFAULT NOW()
);

-- ════════════════════════════════════════════════════════
-- MOCK TEST SESSIONS
-- ════════════════════════════════════════════════════════

-- 11. mock_test_sessions
CREATE TABLE mock_test_sessions (
    id             VARCHAR(64)  PRIMARY KEY,
    roll_number    VARCHAR(20)  REFERENCES student_profiles(roll_number) ON DELETE CASCADE,
    subject_name   VARCHAR(150),
    topic          VARCHAR(200),
    questions      JSONB        NOT NULL,  -- [{question, options:[A,B,C,D], answer}]
    answers        JSONB,                  -- {0: 'A', 1: 'C', ...} student responses
    score          INTEGER,
    max_score      INTEGER,
    time_taken_sec INTEGER,
    started_at     TIMESTAMPTZ  DEFAULT NOW(),
    submitted_at   TIMESTAMPTZ
);

CREATE INDEX mock_tests_roll_idx ON mock_test_sessions(roll_number);

-- ════════════════════════════════════════════════════════
-- AFFECTIVE COMPUTING RESEARCH LAYER
-- ════════════════════════════════════════════════════════

-- 12. research_interaction_log (anonymized — SHA256 of roll number)
CREATE TABLE research_interaction_log (
    id                    SERIAL       PRIMARY KEY,
    student_hash          VARCHAR(64)  NOT NULL,  -- SHA256(roll_number)
    session_id            VARCHAR(64),
    feature               VARCHAR(50)  CHECK (feature IN (
                              'chat', 'mock_test', 'q_papers',
                              'attendance', 'notifications', 'calendar'
                          )),
    query_text            TEXT,
    query_sentiment       VARCHAR(20)  CHECK (query_sentiment IN (
                              'positive', 'neutral', 'confused',
                              'anxious', 'frustrated'
                          )),
    query_sentiment_score FLOAT,
    response_time_ms      INTEGER,
    retrieved_docs        INTEGER,
    clicked_link          BOOLEAN      DEFAULT FALSE,
    timestamp             TIMESTAMPTZ  DEFAULT NOW()
);

CREATE INDEX research_log_hash_idx   ON research_interaction_log(student_hash);
CREATE INDEX research_log_time_idx   ON research_interaction_log(timestamp);
CREATE INDEX research_log_feature_idx ON research_interaction_log(feature);

-- 13. research_learning_signals (mock test performance over time)
CREATE TABLE research_learning_signals (
    id              SERIAL       PRIMARY KEY,
    student_hash    VARCHAR(64)  NOT NULL,
    subject_name    VARCHAR(150),
    topic           VARCHAR(200),
    score_pct       FLOAT,
    attempt_number  INTEGER,
    tested_at       TIMESTAMPTZ  DEFAULT NOW()
);

CREATE INDEX research_signals_hash_idx ON research_learning_signals(student_hash);

# CSJMU Academic Hub Feature Roadmap & Database Schema

This document details the database schema enhancement and feature roadmap for the Chhatrapati Shahu Ji Maharaj University (CSJMU) Student Assistant System, focusing on the structured storage of trade course structures.

## Database Schema Update

To support structured academic query features, GPA prediction, and study planners, we introduce the `courses` table. This table stores normalized metadata for every course across all 14 trades (including B.Des, B.Voc, BCA, and B.Tech specializations).

### The Repeating Elective Challenge

Academic curricula frequently reuse identical course codes or identifiers (e.g., `Elective-I`, `Elective-II`, or `PRTS401` for projects) across different departments, degrees, or semesters. A simple primary key constraint on `course_code` would cause insertions to crash.

### The Solution: Unique Composite Constraint

To resolve this cleanly and guarantee data integrity, we implement a unique composite constraint across four dimensions:
1. `course_code`
2. `department`
3. `degree`
4. `semester`

This composite constraint ensures that a specific course identifier can exist multiple times in the database, provided it belongs to a different program, degree path, or semester.

```sql
-- SQL DDL for the courses table
CREATE TABLE IF NOT EXISTS courses (
    id SERIAL PRIMARY KEY,
    course_code VARCHAR(50) NOT NULL,
    course_title TEXT NOT NULL,
    department VARCHAR(100) NOT NULL,
    degree VARCHAR(50) NOT NULL,
    semester INTEGER NOT NULL,
    credits INTEGER NOT NULL DEFAULT 0,
    periods_l INTEGER DEFAULT 0,
    periods_t INTEGER DEFAULT 0,
    periods_p INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Robust unique composite constraint
    CONSTRAINT unique_course_run UNIQUE (course_code, department, degree, semester)
);

-- Indexing for fast search and filtering by academic_hub
CREATE INDEX IF NOT EXISTS idx_courses_lookup 
ON courses(department, degree, semester);
```

---

## Seeding & Normalization Roadmap

All 14 academic curricula are seeded using a dedicated script: `populate_courses.py`. This script reads the unified `semester.json` datasets, handles the heterogeneous field mappings (such as nested periods vs. flat L-T-P numbers, and `subject` vs. `course_title` keys), and performs a single-run upsert execution.

---

## Core Application Roadmap

The academic functionalities are exposed through `academic_hub.py`, which supports:
1. **GPA Prediction & Back-Solving:** Calculating required grades to hit target SGPA.
2. **Smart Study Calendar Generator:** Bounding preparation schedules mathematically across remaining days.
3. **Universal Chat Portal:** RAG-based search over course syllabi.

# Chhatrapati Shahu Ji Maharaj University (CSJMU) Academic Hub: Validation & Campus Scalability Report

This report presents the validation results of the **CSJMU Academic Hub** terminal application and details the potential for scaling the system to support a full-blown university campus deployment of tens of thousands of students.

---

## 📊 Executive Summary

The **CSJMU Academic Hub** successfully transitions the student assistant from a standard text-retrieval chatbot into a **Hybrid Relational-Vector AI System**. By coupling structured SQL metadata (courses, semesters, departments, and credit weights) with semantic pgvector embeddings of course syllabi, the system resolves mathematical hallucinations in GPA predictions while maintaining contextual accuracy in study planning.

A live verification test was executed across all three main portal modules. The system executed without errors, displaying high computational accuracy and seamless integration with AWS Bedrock.

---

## 🔍 Feature Validation & Core Functionality

### 1. Credit-Weighted GPA Predictor & Back-Solver
* **Purpose:** Helps students calculate their target grades dynamically to clear desired SGPA targets.
* **Mechanism:** Relational SQL query fetches the exact courses, credit allocations ($C_i$), and grading values ($G_i$). It then applies discrete optimizer inequalities to recommend ideal study strategies.
* **Test Verification Logs:**
  * **Input Program:** CSE-AI B.Tech, Semester 1.
  * **Retrieved Courses:** Successfully pulled 6 structured courses representing a total workload of **23 credits**.
  * **Target SGPA:** `8.5`.
  * **Simulated Input Grades:** `O` (Grade Point: 10) for Math-I, `A+` (Grade Point: 9) for Physics-I, `A` (Grade Point: 8) for Workshop.
  * **Mathematical Output:**
    * *Secured points:* 125.
    * *Points remaining to gain in unsolved courses:* 70.5.
    * *Remaining credits:* 9.
    * *Required average grade point:* `7.83` (calculated exactly as $70.5 / 9$).
    * *Actionable Suggestions:*
      * **Optimal Path:** Secure at least an `A` (Grade Point: 8) in all remaining subjects.
      * **Tiered Path:** Prioritize higher-credit courses for an `A` and aim for a `B+` in lower-credit courses.
  * **Status:** **PASS** (Zero math hallucinations; recommendation paths match official university guidelines).

### 2. Smart Study Calendar Generator
* **Purpose:** Compiles a day-by-day study schedule mathematically based on available preparation days and syllabus complexity.
* **Mechanism:** Dynamically fetches course codes for the student's semester/branch, pulls active syllabus units from Supabase, and queries Mistral via Bedrock to distribute topics.
* **Test Verification Logs:**
  * **Parameters:** CSE-AI B.Tech, Semester 1, 5 days remaining.
  * **Mathematical Workload:** Calculated topic distribution over $D-1$ days (4 study days + 1 revision day).
  * **Generated Output:** A detailed daily study calendar. It prioritizes the core Mathematics course, details unit structures, integrates practice problems from textbooks, and isolates **Day 5** entirely for mock exams and final reviews.
  * **Status:** **PASS** (Workload distributed logically; no unit omissions).

### 3. Syllabus RAG Chatbot Portal
* **Purpose:** Real-time syllabus queries using vector similarity search.
* **Mechanism:** Computes 1536-dimensional Titan vector embeddings of queries, performs cosine similarity searches on the `syllabus` table, and constructs prompts for Bedrock.
* **Test Verification Logs:**
  * **Query:** *"What is the course code for Programming & Computing (C & Unix) and its credits?"*
  * **Response:** Correctly retrieved context from multiple program sheets, structured them, and presented a clear comparison table:
    * *MSME B.Tech:* Code `ISCS101` (5 credits).
    * *CSE/ECE B.Tech:* Code `ISC-S101` (5 credits).
  * **Status:** **PASS** (Accurate semantic mapping; successfully matched repeating course names across different departments).

---

## 🛠️ Data Infrastructure & Seeding Statistics

The database schema was successfully migrated and seeded using the finalized mappings.

| Table Name | Row Count | Purpose | Constraints & Keys |
| :--- | :--- | :--- | :--- |
| **`courses`** | 553 | Relational academic metadata (credits, hours, course codes). | Composite unique constraint: `(course_code, department, degree, semester)` to prevent repeating elective collisions. |
| **`syllabus`** | 866 | Vector storage of text chunks with 1536-dim embeddings. | Primary key linked to `file_name` and `course_code`. |

### Normalization Highlights
The seeding script [populate_courses.py](file:///c:/student_assistant_system/tests/populate_courses.py) resolved three parsing hurdles:
* **Degree Mismatches:** Differentiated B.Tech and M.Tech programs using tokenized word checking (`"master of technology"` vs. `"bachelor of technology"`) instead of basic substrings which previously mislabeled them as `Undergraduate`.
* **Degree Overlaps:** Placed B.Voc under `BVoc` rather than accidentally matching `BDes` due to the word "Design" in "Interior Design".
* **Standalone Collisions:** Corrected the `CHE` department mapping, resolving a bug where any trade with the word "Bachelor" (containing `che` as a substring) fell under Chemical Engineering.

---

## 🚀 Scaling to a Campus-Wide Production System

Deploying the CSJMU Academic Hub as a web and mobile application for the entire campus requires a robust scalability framework.

```mermaid
graph TD
    User([Campus Student App]) --> Gateway[Kong API Gateway]
    Gateway --> Auth[Supabase Auth / OAuth2]
    Gateway --> WebApp[FastAPI Academic Services]
    WebApp --> Cache[Redis Cache: Course Codes/Structures]
    WebApp --> DB[(Supabase PostgreSQL)]
    DB --> RAG[pgvector HNSW Index]
    DB --> Relational[Relational Metadata Tables]
    WebApp --> Bedrock[AWS Bedrock Connection Pool]
```

### 1. Database & Vector Performance Optimization
* **HNSW Indexing:** Since there are hundreds of syllabus pages and potentially thousands of past year papers (PYQs), we should implement HNSW (Hierarchical Navigable Small World) index templates for cosine distance operators on the `syllabus` table:
  ```sql
  CREATE INDEX ON syllabus USING hnsw (embedding vector_cosine_ops);
  ```
* **Database Connection Pooling:** Use transaction pools (Supabase connection pooler on port `6543`) to handle concurrent database requests from thousands of students during exam seasons.

### 2. AWS Bedrock Cost & Rate Limiting
* **Redis Caching:** GPA calculations are pure relational database queries and cost $0$ in LLM APIs. Study schedules and chatbot queries can be cached. Common chatbot queries (e.g., "What is the syllabus of CSE Sem 3?") can be cached in Redis with a 24-hour expiration window to prevent redundant Bedrock calls.
* **Rate Limits:** Implement throttle middleware at the API Gateway level (e.g., maximum 5 RAG queries per minute per user) to control Bedrock throughput costs.

### 3. Feature Extensions for Campus Launch
* **Canvas/Moodle LMS Integration:** Sync the `courses` table automatically with the campus Learning Management System (LMS) using LTI (Learning Tools Interoperability) standards, so students' enrolled courses are pre-loaded in the GPA predictor.
* **PYQ Auto-Evaluator:** Enable students to upload photos of their handwritten mock answers. Use Bedrock's multimodal capabilities (e.g., Claude or similar) to transcribe their handwriting, compare it against the syllabus topics from the `syllabus` table, and assign a practice score.

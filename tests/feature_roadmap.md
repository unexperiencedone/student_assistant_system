# 🚀 Next-Gen Student Assistant: Feature Expansion Roadmap

To turn your syllabus-bound chatbot into the ultimate campus companion, we are transitioning the architecture from a single-table vector database to a Hybrid Relational-Vector Schema. By linking structured academic metadata (credits, hours, semesters) with unstructured text blocks (unit descriptions), we can build mathematically exact, highly personalized student helper utilities.

---

## 🏛️ Ground-Truth Foundation: The Unified Schema

We establish two primary tables in Supabase. Rather than forcing the large language model (LLM) to guess course codes, credits, or structural semesters from raw text, we store structural information in SQL and link detailed text segments to it using a relational key.

### 1. Database Schema Definitions

```sql
-- Table A: Structured course metadata (Non-probabilistic)
-- Stored with a composite unique constraint to allow identical generic codes 
-- (e.g., 'Elective-I' or 'SSTS401') to exist across different trades without conflicts.
CREATE TABLE IF NOT EXISTS courses (
  id BIGSERIAL PRIMARY KEY,
  course_code VARCHAR(50) NOT NULL,
  course_title TEXT NOT NULL,
  department TEXT NOT NULL,         -- e.g., 'CSE', 'CSE-AI', 'ECE', 'Metallurgy', 'Design', 'General'
  degree TEXT NOT NULL,             -- e.g., 'BTech', 'MTech', 'Diploma', 'MSc', 'BDes', 'BVoc', 'BCA'
  semester INT NOT NULL,            -- e.g., 1 to 10
  credits INT NOT NULL,             -- e.g., 1 to 24
  lecture_hours INT DEFAULT 0,      -- L
  tutorial_hours INT DEFAULT 0,     -- T
  practical_hours INT DEFAULT 0,     -- P (Also represents Studio "S" values)
  CONSTRAINT unique_course UNIQUE (course_code, department, degree, semester)
);
```

```sql
-- Table B: Unstructured syllabus text chunks (Vector Store)
-- Linked directly back to the course metadata
CREATE TABLE IF NOT EXISTS syllabus (
  id BIGSERIAL PRIMARY KEY,
  course_code VARCHAR(50) NOT NULL,
  content TEXT NOT NULL,
  embedding VECTOR(1536) NOT NULL,  -- Standard dimensional size for amazon.titan-embed-text-v1
  file_name TEXT,
  department TEXT,
  degree TEXT
);
```

---

## 1. Credit-Weighted GPA Predictor & Calculator

### 💡 The Problem
Students frequently want to estimate what grades they need in their final exams to achieve a target Cumulative Grade Point Average (CGPA) or Semester Grade Point Average (SGPA). Relying on semantic vector retrieval to calculate GPAs often results in mathematical hallucinations.

### 🛠️ Mathematical Implementation
Using the SQL `courses` table, credit weights ($C_i$) are pulled deterministically. The formula for the SGPA is:

$$SGPA = \frac{\sum_{i=1}^{n} (C_i \times G_i)}{\sum_{i=1}^{n} C_i}$$

Where:
* $C_i$ is the exact credit weight of course $i$ retrieved from the database.
* $G_i$ is the numerical grade point earned in course $i$, mapped under the official university grading scale:

$$G_i \in \{O: 10, A^+: 9, A: 8, B^+: 7, B: 6, C: 5, P: 4, F: 0\}$$

The CGPA over multiple semesters is calculated similarly:

$$CGPA = \frac{\sum_{j=1}^{m} (SGPA_j \times S_j)}{\sum_{j=1}^{m} S_j}$$

Where $S_j$ is the sum of credits registered in semester $j$.

### 🎯 Dynamic Target Grade Back-Solver
If a student inputs a target SGPA ($T$), and some of their grades are already known (set of courses $K$) while others are unsolved (set of courses $U$), the system solves the remaining weighted grade requirement:

$$\sum_{j \in U} (C_j \times G_j) \ge \left( T \times \sum_{all} C_i \right) - \sum_{k \in K} (C_k \times G_k)$$

#### The Discrete Optimization Algorithm
Since $G_j$ must belong to a discrete set of integers $\{4, 5, 6, 7, 8, 9, 10\}$, the back-solver:
1. Calculates the minimum average grade point needed across unsolved credits:
   $$\bar{G}_{needed} = \frac{\sum_{j \in U} (C_j \times G_j)}{\sum_{j \in U} C_j}$$
2. Rejects targets where $\bar{G}_{needed} > 10.0$ as mathematically impossible.
3. Automatically computes combinations of discrete grades that satisfy the inequality, prioritizing higher grades in courses with larger credit weights ($C_j$) to minimize student effort.

---

## 2. Smart Study Planner (Syllabus-to-Calendar)

### 💡 The Problem
Students often look at a massive syllabus before an exam and struggle to allocate their preparation time effectively.

### 🛠️ Algorithmic Implementation
Rather than relying on general LLM planning, the Smart Study Planner acts as a compiler:

```
[Student Input: Trade, Semester, Days Left (D)]
                       │
                       ▼
         [Query relational table: courses]
(Fetch all Course Codes & Titles for Semester/Trade)
                       │
                       ▼
        [Query vector table: syllabus chunks]
  (Extract Unit counts & subtopic lists for each course)
                       │
                       ▼
           [Workload Allocation Engine]
       (Divide Units mathematically over D-1 Days)
                       │
                       ▼
          [Interactive Study Calendar]
     (Day D reserved for Revision & Practice Quizzes)
```

The system dynamically divides the academic workload. If there are $T$ total distinct syllabus subtopics/units to cover and $D$ days remaining:

$$Workload\_Per\_Day = \left\lceil \frac{T}{D - 1} \right\rceil$$

For example, if a BCA student in Semester 4 has 4 days before exams, and the database indicates 10 total units across DBMS, Networks, and CV, the compiler schedules:
* **Days 1 to 3:** $\lceil 10 / 3 \rceil = 4$ units per day.
* **Day 4:** Reserved entirely for revision and taking practice quizzes.

---

## 3. The "Hinglish" (Vernacular) Conceptual Translator

### 💡 The Problem
In many Indian universities, technical terms are easier to grasp when explained in conversational "Hinglish" (Hindi written in Roman script mixed with English).

### 🛠️ Implementation
A system prompt modifier allows the tutor to seamlessly translate complex mathematical operations into localized, relatable analogies.

#### Example System Prompt:
> "You are an empathetic college senior tutoring a student. When explaining syllabus topics, use conversational Hinglish. Explain concepts using real-life household analogies (e.g., comparing database indexes to a book's index page, or backpropagation to adjusting the seasoning in a curry after tasting it)."

#### Example Output:
> "Dekho, Backpropagation basically kuch nahi hai bas feedback loop hai. Jaise tum sabzi bana rahe ho aur taste karne par namak kam lagta hai, toh tum next time namak badha dete ho—it's the same thing! Neural network output check karta hai, error (loss) nikalta hai, aur weights ko adjust karte hue peeche (backwards) jata hai taaki next time prediction perfect ho sake."

---

## 4. PYQ (Past Year Question) Alignment & Evaluator

### 💡 The Problem
Students study the syllabus, but they practice using Past Year Questions (PYQs). They want to know exactly which unit a past question belongs to and if their answers are correct.

### 🛠️ Implementation
This module bridges the gap between old exam papers and the core syllabus database.

```sql
-- Table to store structured past papers linked to courses
CREATE TABLE IF NOT EXISTS past_papers (
  id BIGSERIAL PRIMARY KEY,
  course_code VARCHAR(50) REFERENCES courses(course_code) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  year INT NOT NULL,
  max_marks INT
);
```

### 🔄 Pipeline Flow

* **Syllabus Auto-Mapping:** When a PDF of a past paper is uploaded, the script extracts and embeds individual questions. It runs a vector similarity query against the syllabus table:

$$Similarity = \cos(\theta) = \frac{\vec{A} \cdot \vec{B}}{\|\vec{A}\| \|\vec{B}\|}$$

The question is then automatically tagged with the corresponding course unit.

* **Interactive Mock Grading:** The student inputs a draft answer to a PYQ. The assistant retrieves the corresponding syllabus grading criteria and course outcomes, assesses the student's submission, highlights missing academic concepts or keywords, and suggests improvements.

---

## 5. Elective Course Advisor & Career Mapper

### 💡 The Problem
In later semesters, students must select elective subjects. They often lack information about what these courses cover or how they align with their career goals.

### 🛠️ Implementation
This module maps student career ambitions directly to elective pools (such as the detailed elective options provided in the BCA, ECE, or B.Des course structures) using semantic search.

#### 🧠 Semantic Match Algorithm
1. The student describes their career goal: `"I want to work in UI/UX design for mobile applications."`
2. The system embeds this input into a high-dimensional vector.
3. It performs a similarity search restricted to the available elective options in their current semester (e.g., comparing the goal with `BDS 5010: Digital Storytelling` or `BCA 6007T: Computer Vision`):

```sql
-- Find the best matching elective for a student's career choice
SELECT course_code, course_title, 
       1 - (embedding <=> query_embedding) as match_similarity
FROM syllabus
WHERE degree = :student_degree 
  AND semester = :upcoming_semester
ORDER BY embedding <=> query_embedding ASC
LIMIT 2;
```

4. It presents a tailored recommendation:
   > "Based on your interest in mobile UI/UX, you should choose BDS 5010 (Digital Storytelling). It covers interaction frameworks and user narratives which are critical for interface design. It is a 5-credit course, requiring 2 hours of lectures and 6 hours of practical studio work per week."
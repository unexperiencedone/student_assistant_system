"""
db_setup.py
───────────
Initializes the SQLite database schema for the CSJMU Student Assistant System.
Creates tables for:
  - programmes: academic programs (trades)
  - subjects: course syllabi mapping (subjects per semester/year)
  - documents: raw scraped documents
  - document_chunks: chunked texts with embeddings for RAG Reranking/Search
Populates tables with default CSJMU curriculum metadata.
"""

import sqlite3
import json
from pathlib import Path

DB_FILE = Path("csjmu_assistant.db")

# Default metadata mapping for personalized trade & syllabus knowledge
DEFAULT_METADATA = {
    "BCA": {
        "name": "Bachelor of Computer Applications",
        "duration_years": 3,
        "semesters": {
            "1": ["Computer Fundamental & Office Automation", "Programming Principle & Algorithm", "Principle of Management", "Business Communication", "Mathematics-I"],
            "2": ["Digital Electronics & Computer Organization", "Programming in C", "Organization Behavior", "Financial Accounting & Management", "Mathematics-II"],
            "3": ["Object Oriented Programming using C++", "Data Structure Using C & C++", "Computer Architecture & Assembly Language", "Business Economics", "Elements of Statistics"],
            "4": ["Computer Graphics & Multimedia Application", "Operating System", "Software Engineering", "Optimization Techniques", "Mathematics-III"],
            "5": ["Introduction to DBMS", "Java Programming and Dynamic Webpage Design", "Computer Network", "Numerical Methods"],
            "6": ["Computer Network Security", "Information System: Analysis Design & Implementation", "E-Commerce", "Knowledge Management"]
        }
    },
    "B.Tech CSE": {
        "name": "Bachelor of Technology in Computer Science & Engineering",
        "duration_years": 4,
        "semesters": {
            "1": ["Mathematics-I", "Physics-I", "Basic Electrical Engineering", "Engineering Graphics", "Communication Skills"],
            "2": ["Mathematics-II", "Physics-II", "Basic Electronics Engineering", "Programming for Problem Solving", "Workshop Practice"],
            "3": ["Data Structures", "Digital Electronics", "Discrete Mathematics", "Object Oriented Programming using C++", "Humanities & Social Sciences"],
            "4": ["Computer Organization & Architecture", "Operating Systems", "Design & Analysis of Algorithms", "Database Management Systems", "Formal Language & Automata Theory"],
            "5": ["Computer Networks", "Software Engineering", "Theory of Computation", "Microprocessor & Interfacing", "Web Engineering"],
            "6": ["Compiler Design", "Computer Graphics", "Artificial Intelligence", "Information Security", "Distributed Systems"],
            "7": ["Machine Learning", "Cloud Computing", "Cryptography & Network Security", "Open Elective I", "Professional Elective I"],
            "8": ["Project Phase II", "Professional Elective II", "Open Elective II", "Industrial Training"]
        }
    },
    "B.Tech IT": {
        "name": "Bachelor of Technology in Information Technology",
        "duration_years": 4,
        "semesters": {
            "1": ["Mathematics-I", "Physics-I", "Basic Electrical Engineering", "Engineering Graphics", "Communication Skills"],
            "2": ["Mathematics-II", "Physics-II", "Basic Electronics Engineering", "Programming for Problem Solving", "Workshop Practice"],
            "3": ["Data Structures", "Digital Electronics", "Object Oriented Programming", "Discrete Structures", "IT Fundamentals"],
            "4": ["Operating Systems", "Database Management Systems", "Design & Analysis of Algorithms", "Computer Networks", "Software Engineering"],
            "5": ["Web Technology", "Theory of Computation", "Information Security", "Management Information System", "Computer Graphics"],
            "6": ["Data Mining & Warehousing", "Mobile Computing", "Compiler Design", "Artificial Intelligence", "Cloud Computing"]
        }
    },
    "B.Tech MEE": {
        "name": "Bachelor of Technology in Mechanical Engineering",
        "duration_years": 4,
        "semesters": {
            "1": ["Mathematics-I", "Physics-I", "Basic Electrical Engineering", "Engineering Graphics", "Communication Skills"],
            "2": ["Mathematics-II", "Chemistry", "Basic Mechanical Engineering", "Programming for Problem Solving", "Workshop Practice"],
            "3": ["Thermodynamics", "Strength of Materials", "Fluid Mechanics", "Material Science", "Machine Drawing"],
            "4": ["Applied Thermodynamics", "Theory of Machines", "Fluid Machinery", "Manufacturing Process", "Kinematics of Machines"]
        }
    },
    "MCA": {
        "name": "Master of Computer Applications",
        "duration_years": 2,
        "semesters": {
            "1": ["Computer Concepts & Mathematical Foundations", "Computer Organization & Architecture", "Database Management System", "Data Structures using C", "Programming in C++"],
            "2": ["Operating System", "Software Engineering", "Design & Analysis of Algorithms", "Java Programming", "Computer Networks"],
            "3": ["Artificial Intelligence", "Python Programming", "Cloud Computing", "Web Technology", "Data Science & Analytics"],
            "4": ["Project Work", "Mobile Computing", "Cyber Security", "Cryptography"]
        }
    },
    "MBA": {
        "name": "Master of Business Administration",
        "duration_years": 2,
        "semesters": {
            "1": ["Management Principles & Organizational Behavior", "Managerial Economics", "Accounting for Management", "Quantitative Techniques", "Business Environment"],
            "2": ["Financial Management", "Marketing Management", "Human Resource Management", "Production & Operations Management", "Research Methodology"],
            "3": ["Strategic Management", "Specialization Elective I", "Specialization Elective II", "Summer Training Viva"],
            "4": ["Project Report", "Corporate Governance & Ethics", "Elective III", "Elective IV"]
        }
    },
    "B.Sc": {
        "name": "Bachelor of Science",
        "duration_years": 3,
        "semesters": {
            "1": ["Physics-I", "Chemistry-I", "Mathematics-I", "Zoology-I", "Botany-I"],
            "2": ["Physics-II", "Chemistry-II", "Mathematics-II", "Zoology-II", "Botany-II"],
            "3": ["Physics-III", "Chemistry-III", "Mathematics-III", "Zoology-III", "Botany-III"]
        }
    },
    "B.A": {
        "name": "Bachelor of Arts",
        "duration_years": 3,
        "semesters": {
            "1": ["English Literature-I", "Hindi Literature-I", "History-I", "Political Science-I", "Sociology-I"],
            "2": ["English Literature-II", "Hindi Literature-II", "History-II", "Political Science-II", "Sociology-II"]
        }
    },
    "B.Com": {
        "name": "Bachelor of Commerce",
        "duration_years": 3,
        "semesters": {
            "1": ["Business Organization", "Financial Accounting", "Business Communication", "Business Mathematics"],
            "2": ["Business Regulatory Framework", "Business Economics", "Business Statistics", "Office Management"],
            "3": ["Company Law", "Cost Accounting", "Business Management", "Income Tax Law & Practice"]
        }
    },
    "LLB": {
        "name": "Bachelor of Laws",
        "duration_years": 3,
        "semesters": {
            "1": ["Jurisprudence", "Law of Contract-I", "Constitutional Law-I", "Law of Torts", "Family Law-I"],
            "2": ["Law of Contract-II", "Constitutional Law-II", "Family Law-II", "Public International Law", "Environmental Law"]
        }
    }
}

def setup_db():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()

    # Enable foreign keys
    c.execute("PRAGMA foreign_keys = ON;")

    # 1. programmes table
    c.execute("""
        CREATE TABLE IF NOT EXISTS programmes (
            code VARCHAR(20) PRIMARY KEY,
            name VARCHAR(150) NOT NULL,
            duration_years INTEGER NOT NULL
        );
    """)

    # 2. subjects table
    c.execute("""
        CREATE TABLE IF NOT EXISTS subjects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            programme_code VARCHAR(20),
            year INTEGER NOT NULL,
            semester INTEGER NOT NULL,
            subject_name VARCHAR(150) NOT NULL,
            FOREIGN KEY (programme_code) REFERENCES programmes(code) ON DELETE CASCADE
        );
    """)

    # 3. documents table
    c.execute("""
        CREATE TABLE IF NOT EXISTS documents (
            id VARCHAR(64) PRIMARY KEY,
            title TEXT NOT NULL,
            doc_type VARCHAR(50) NOT NULL,
            link TEXT NOT NULL,
            download_url TEXT,
            page_url TEXT,
            raw_text TEXT,
            scraped_at VARCHAR(30) NOT NULL,
            tags_json TEXT
        );
    """)

    # 4. document_chunks table
    c.execute("""
        CREATE TABLE IF NOT EXISTS document_chunks (
            id VARCHAR(70) PRIMARY KEY,
            doc_id VARCHAR(64),
            chunk_index INTEGER NOT NULL,
            chunk_text TEXT NOT NULL,
            embedding_json TEXT, -- serialized float array [0.01, -0.05, ...]
            trades_json TEXT,    -- list of applicable trades
            years_json TEXT,     -- list of applicable years
            semesters_json TEXT, -- list of applicable semesters
            category VARCHAR(50),
            FOREIGN KEY (doc_id) REFERENCES documents(id) ON DELETE CASCADE
        );
    """)

    # Populate default metadata
    print("Populating default metadata for courses and subjects...")
    for prog_code, info in DEFAULT_METADATA.items():
        c.execute("""
            INSERT OR REPLACE INTO programmes (code, name, duration_years)
            VALUES (?, ?, ?)
        """, (prog_code, info["name"], info["duration_years"]))

        for sem, subs in info["semesters"].items():
            sem_num = int(sem)
            year_num = (sem_num + 1) // 2  # sem 1,2 = year 1; sem 3,4 = year 2 etc.
            for sub in subs:
                # Check if subject already exists
                c.execute("""
                    SELECT id FROM subjects 
                    WHERE programme_code = ? AND semester = ? AND subject_name = ?
                """, (prog_code, sem_num, sub))
                if not c.fetchone():
                    c.execute("""
                        INSERT INTO subjects (programme_code, year, semester, subject_name)
                        VALUES (?, ?, ?, ?)
                    """, (prog_code, year_num, sem_num, sub))

    conn.commit()
    conn.close()
    print(f"Database setup complete! SQLite db file created: {DB_FILE}")

if __name__ == "__main__":
    setup_db()

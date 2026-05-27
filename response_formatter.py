"""
response_formatter.py
─────────────────────
Shows how the AI response layer uses the download_url and link_label
stored by the scraper to give students direct document access.

This sits between the RAG retrieval result and the final LLM response.
The LLM is told to include the link block in its answer via the system prompt.
"""

from dataclasses import dataclass
from typing import Optional


@dataclass
class RetrievedChunk:
    """A chunk returned from the vector store query."""
    text: str
    title: str
    doc_type: str
    link_type: str
    link_label: str
    download_url: Optional[str]
    page_url: Optional[str]
    scraped_at: str
    source_page: str


def build_link_block(chunk: RetrievedChunk) -> str:
    """
    Build the markdown link block appended to AI responses.
    This is what the student sees as a button/link in the frontend.

    Examples:
        [Download Syllabus PDF](https://csjmu.ac.in/.../BCA_sem4_syllabus.pdf)
        [Download Official Notice](https://csjmu.ac.in/.../notice_bca_exam.pdf)
        [Open Admission Portal](https://csjmu.ac.in/admissions/)
    """
    url = chunk.download_url or chunk.page_url
    if not url:
        return ""
    label = chunk.link_label or "View Document"
    return f"[{label}]({url})"


def format_rag_context_for_llm(chunks: list[RetrievedChunk]) -> str:
    """
    Format retrieved chunks into the context block sent to the LLM.
    Each chunk includes its text AND its download link — the LLM is
    instructed to mention the link naturally in its response.
    """
    parts = []
    for i, chunk in enumerate(chunks, 1):
        link_url = chunk.download_url or chunk.page_url or ""
        parts.append(f"""
[Source {i}]
Title: {chunk.title}
Type: {chunk.doc_type}
Content: {chunk.text}
Official link: {link_url}
Link label: {chunk.link_label}
""".strip())
    return "\n\n---\n\n".join(parts)


def build_system_prompt(student_profile: dict) -> str:
    """
    System prompt that instructs the LLM to include download links
    naturally in its answer whenever a relevant document is referenced.
    """
    trade    = student_profile.get("trade", "")
    year     = student_profile.get("year", "")
    semester = student_profile.get("semester", "")

    return f"""You are an academic assistant for students at CSJMU (Chhatrapati Shahu Ji Maharaj University), Kanpur.

The student's profile:
- Trade / Programme: {trade}
- Year: {year}
- Semester: {semester}

You have access to official CSJMU documents — syllabuses, notices, exam schedules — retrieved from the university website.

RULES:
1. Answer only from the provided source documents. Do not invent information.
2. Whenever you reference an official document, include its download link exactly like this:
   → [Link label](URL)
   Place the link at the end of the sentence or paragraph that references it.
3. If a notice or syllabus PDF link is available, always include it — students need
   direct access to the official document, not just a summary.
4. If multiple relevant documents exist, list each with its own link.
5. Keep answers concise. For syllabus questions, list the relevant topics and
   point to the official PDF for full details.
6. Always mention the document's official nature: "According to the official CSJMU notice..."

EXAMPLE RESPONSE FORMAT:
"The BCA 4th semester syllabus covers Data Structures, DBMS, Computer Networks,
and Operating Systems. You can download the official syllabus here:
→ [Download Syllabus PDF](https://csjmu.ac.in/.../BCA_Sem4_Syllabus.pdf)

The exam schedule for even semester 2025-26 has also been released:
→ [Download Schedule PDF](https://csjmu.ac.in/.../even_sem_schedule_2025.pdf)"
"""


# ── Demo: simulate what a real query response looks like ──────────────────

if __name__ == "__main__":
    # Simulated chunks that would come back from the vector store
    sample_chunks = [
        RetrievedChunk(
            text="BCA 4th Semester subjects: Data Structures using C, Database Management Systems, Computer Networks, Operating Systems, Software Engineering, Web Technologies.",
            title="BCA Semester 4 Syllabus 2024-25",
            doc_type="syllabus",
            link_type="syllabus_pdf",
            link_label="Download Syllabus PDF",
            download_url="https://csjmu.ac.in/wp-content/uploads/BCA_Sem4_Syllabus.pdf",
            page_url=None,
            scraped_at="2026-05-01T08:00:00",
            source_page="campus_syllabus",
        ),
        RetrievedChunk(
            text="Even Semester Examination 2025-26 for BCA 2nd and 4th semester will commence from 15th June 2026. Students must submit exam forms by 30th May 2026.",
            title="Even Semester Exam Schedule BCA 2025-26",
            doc_type="exam_schedule",
            link_type="schedule_pdf",
            link_label="Download Exam Schedule",
            download_url="https://csjmu.ac.in/wp-content/uploads/BCA_Even_Sem_Schedule_2025-26.pdf",
            page_url=None,
            scraped_at="2026-05-10T10:00:00",
            source_page="notices",
        ),
    ]

    student = {"trade": "BCA", "year": 2, "semester": 4}

    print("=== SYSTEM PROMPT (sent to LLM) ===")
    print(build_system_prompt(student))

    print("\n=== RAG CONTEXT (sent as user message) ===")
    print(format_rag_context_for_llm(sample_chunks))

    print("\n=== LINK BLOCKS (appended to response) ===")
    for chunk in sample_chunks:
        print(build_link_block(chunk))
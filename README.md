# CSJMU Scraper

Scrapes notices, syllabus PDFs, and exam schedules from `csjmu.ac.in`.
Tracks changes using SHA-256 hashing — never re-processes the same content.

## Setup

```bash
pip install -r requirements.txt
```

## Run

```bash
# Scrape once (downloads PDFs + extracts text)
python scraper.py

# Scrape without downloading PDFs (titles/links only, much faster)
python scraper.py --no-pdfs

# Run continuously every 6 hours (for production)
python scraper.py --schedule

# Also fetch text from non-PDF notice pages
python scraper.py --fetch-subpages
```

## Output

All data goes into `scraped_data/`:

```
scraped_data/
├── scraped_items.jsonl     ← one JSON record per scraped item
├── seen_hashes.json        ← dedup hash store
└── pdfs/                   ← downloaded PDFs
    ├── abc123.pdf
    └── ...
```

### scraped_items.jsonl format

Each line is a JSON object:

```json
{
  "id": "sha256hash",
  "scraped_at": "2026-05-24T10:00:00",
  "source_page": "notices",
  "source_url": "https://csjmu.ac.in/frontpage/notices/",
  "doc_type": "notification",
  "title": "Regarding 2025-26 BCA 1st Year Admissions",
  "link": "https://csjmu.ac.in/wp-content/uploads/notice.pdf",
  "is_pdf": true,
  "raw_text": "Full extracted text from PDF...",
  "pdf_local_path": "scraped_data/pdfs/abc123.pdf"
}
```

## Inspect output

```bash
python inspector.py --stats               # summary counts
python inspector.py --type notification   # filter notifications
python inspector.py --type syllabus       # syllabus items
python inspector.py --pdfs-only --text    # items with extracted text
```

## Pages scraped

| Page | URL | doc_type |
|------|-----|----------|
| Notices | /frontpage/notices/ | notification |
| Campus syllabus | /university-campus-syllabus/ | syllabus |
| Affiliated syllabus | /affiliated-college-syllabus/ | syllabus |
| Revised syllabus | /frontpage/revised-syllabus/ | syllabus |
| Academic calendar | /frontpage/academic-calendar/ | calendar |
| Exam schedule | /frontpage/exam-schedule/ | exam_schedule |

## Next step: ingestion pipeline

Once scraper is running, feed `scraped_items.jsonl` into the pipeline:

```python
from pipeline import ingest_from_scraper_output
ingest_from_scraper_output("scraped_data/scraped_items.jsonl")
```

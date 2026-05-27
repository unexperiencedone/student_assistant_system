"""
CSJMU Scraper
Scrapes notices, syllabus PDFs, and exam schedules from csjmu.ac.in
Tracks changes via SHA-256 hashing to skip already-seen content.

Usage:
    python scraper.py              # run once
    python scraper.py --schedule   # run on a loop every 6 hours
"""

import hashlib
import json
import logging
import time
import re
import selenium
import argparse
from datetime import datetime
from pathlib import Path
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup

# ── Config ─────────────────────────────────────────────────────────────────

BASE_URL = "https://csjmu.ac.in"

# Pages to scrape: (name, url, type)
TARGET_PAGES = [
    ("notices",            "https://csjmu.ac.in/frontpage/notices/",                "notification"),
    ("campus_syllabus",    "https://csjmu.ac.in/university-campus-syllabus/",        "syllabus"),
    ("affiliated_syllabus","https://csjmu.ac.in/affiliated-college-syllabus/",       "syllabus"),
    ("revised_syllabus",   "https://csjmu.ac.in/frontpage/revised-syllabus/",        "syllabus"),
    ("academic_calendar",  "https://csjmu.ac.in/frontpage/academic-calendar/",       "calendar"),
    ("exam_schedule",      "https://csjmu.ac.in/frontpage/exam-schedule/",           "exam_schedule"),
]

SCRAPE_INTERVAL_HOURS = 6
DATA_DIR = Path("scraped_data")
HASH_STORE_FILE = DATA_DIR / "seen_hashes.json"
OUTPUT_FILE = DATA_DIR / "scraped_items.jsonl"
PDF_DIR = DATA_DIR / "pdfs"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-IN,en;q=0.9,hi;q=0.8",
    "Referer": "https://csjmu.ac.in/",
}

# Set USE_SELENIUM = True if the site returns 403 (run from cloud/VPS)
# Requires: pip install selenium && install ChromeDriver
USE_SELENIUM = False

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger(__name__)


# ── Hash Store ─────────────────────────────────────────────────────────────

def load_hashes() -> set:
    if HASH_STORE_FILE.exists():
        with open(HASH_STORE_FILE) as f:
            return set(json.load(f))
    return set()


def save_hashes(hashes: set):
    with open(HASH_STORE_FILE, "w") as f:
        json.dump(list(hashes), f)


def content_hash(text: str) -> str:
    return hashlib.sha256(text.strip().encode("utf-8")).hexdigest()


# ── HTTP Helpers ───────────────────────────────────────────────────────────

def safe_get(url: str, timeout: int = 15) -> requests.Response | None:
    try:
        session = requests.Session()
        session.headers.update(HEADERS)
        resp = session.get(url, timeout=timeout)
        if resp.status_code == 403:
            log.warning(
                f"403 Forbidden for {url}. "
                "This is normal when running from a cloud/VPS IP. "
                "Run locally OR set USE_SELENIUM=True in scraper.py"
            )
            return None
        resp.raise_for_status()
        return resp
    except requests.RequestException as e:
        log.warning(f"Failed to fetch {url}: {e}")
        return None


def selenium_get_html(url: str) -> str | None:
    """
    Fetch page HTML using a headless Chrome browser.
    Use this when the site blocks server IPs (403).
    Requires: pip install selenium
    And ChromeDriver matching your Chrome version.
    """
    if not USE_SELENIUM:
        return None
    try:
        from selenium import webdriver
        from selenium.webdriver.chrome.options import Options
        from selenium.webdriver.support.ui import WebDriverWait

        opts = Options()
        opts.add_argument("--headless")
        opts.add_argument("--no-sandbox")
        opts.add_argument("--disable-dev-shm-usage")
        opts.add_argument(f"user-agent={HEADERS['User-Agent']}")

        driver = webdriver.Chrome(options=opts)
        try:
            driver.get(url)
            WebDriverWait(driver, 10).until(
                lambda d: d.execute_script("return document.readyState") == "complete"
            )
            return driver.page_source
        finally:
            driver.quit()
    except Exception as e:
        log.warning(f"Selenium fetch failed for {url}: {e}")
        return None


# ── Link Classification ────────────────────────────────────────────────────

def classify_link(url: str, title: str, parent_doc_type: str = None) -> str:
    """Classify document type from URL + title for student-facing labels."""
    u, t = url.lower(), title.lower()
    if u.endswith(".pdf") or "/pdf" in u or "upload" in u:
        if parent_doc_type == "syllabus":
            return "syllabus_pdf"
        if parent_doc_type == "exam_schedule":
            return "schedule_pdf"
        if parent_doc_type == "calendar":
            return "schedule_pdf"
            
        if any(k in t for k in ["syllabus", "syllabi", "course"]):
            return "syllabus_pdf"
        if any(k in t for k in ["question paper", "question bank", "previous year", "py ", "p.y."]):
            return "question_paper_pdf"
        if any(k in t for k in ["result", "merit list", "marks"]):
            return "result_pdf"
        if any(k in t for k in ["admit", "hall ticket", "roll number"]):
            return "admit_card_pdf"
        if any(k in t for k in ["calendar", "timetable", "time table"]):
            return "schedule_pdf"
        return "notice_pdf"
    if any(k in t for k in ["apply", "admission", "portal", "register"]):
        return "admission_portal"
    if any(k in t for k in ["result", "mark sheet"]):
        return "result_page"
    return "info_page"


# Human-readable CTA labels shown to students
LINK_TYPE_LABELS = {
    "syllabus_pdf":       "Download Syllabus PDF",
    "question_paper_pdf": "Download Question Paper",
    "notice_pdf":         "Download Official Notice",
    "result_pdf":         "Download Result PDF",
    "admit_card_pdf":     "Download Admit Card",
    "schedule_pdf":       "Download Schedule",
    "admission_portal":   "Open Admission Portal",
    "result_page":        "View Result",
    "info_page":          "View on CSJMU Website",
}


def verify_link_alive(url: str) -> bool:
    """Quick HEAD request to check if a download link still resolves."""
    try:
        r = requests.head(url, headers=HEADERS, timeout=8, allow_redirects=True)
        return r.status_code < 400
    except Exception:
        return False


# ── Text + Link Extraction ─────────────────────────────────────────────────

def extract_notice_items(soup: BeautifulSoup, page_url: str, parent_doc_type: str = None) -> list[dict]:
    """
    Pull all text links and PDF links from a CSJMU notices/syllabus page.
    Returns list of raw item dicts before dedup.
    """
    items = []

    # CSJMU uses <li> and <a> tags for notice listings
    # We grab every anchor that has meaningful text
    for a in soup.find_all("a", href=True):
        text = a.get_text(separator=" ", strip=True)
        href = a["href"].strip()

        # Skip empty, nav, or footer links
        if not text or len(text) < 10:
            continue
        if any(skip in href for skip in ["#", "javascript:", "mailto:", "tel:"]):
            continue
        if any(skip in text.lower() for skip in [
            "home", "contact", "login", "logout", "sitemap",
            "disclaimer", "privacy", "copyright"
        ]):
            continue

        full_url = urljoin(page_url, href)
        is_pdf = href.lower().endswith(".pdf") or "pdf" in href.lower()
        link_type = classify_link(full_url, text, parent_doc_type)

        items.append({
            "text": text,
            "url": full_url,
            "is_pdf": is_pdf,
            "link_type": link_type,
            # download_url = the direct URL a student can click to get the file
            "download_url": full_url if is_pdf else None,
            "page_url": full_url if not is_pdf else None,
        })

    return items


def parse_page(page_name: str, page_url: str, doc_type: str, seen: set) -> list[dict]:
    """Fetch a page and extract new items not in seen hashes."""
    log.info(f"Scraping: {page_name} → {page_url}")

    html = None
    resp = safe_get(page_url)
    if resp:
        html = resp.text
    elif USE_SELENIUM:
        log.info(f"  Trying Selenium fallback for {page_url}")
        html = selenium_get_html(page_url)

    if not html:
        return []

    soup = BeautifulSoup(html, "html.parser")

    raw_items = extract_notice_items(soup, page_url, doc_type)
    new_items = []

    for item in raw_items:
        key = content_hash(item["text"] + item["url"])
        if key in seen:
            continue

        seen.add(key)
        link_type = item.get("link_type", "info_page")
        record = {
            "id": key,
            "scraped_at": datetime.utcnow().isoformat(),
            "source_page": page_name,
            "source_url": page_url,
            "doc_type": doc_type,
            "title": item["text"],
            # ── Link fields (used at AI response time to give students direct access) ──
            "link": item["url"],              # the URL (PDF or page)
            "download_url": item.get("download_url"),   # direct PDF URL if applicable
            "page_url": item.get("page_url"),           # landing page URL if not PDF
            "link_type": link_type,           # e.g. "syllabus_pdf", "notice_pdf"
            "link_label": LINK_TYPE_LABELS.get(link_type, "Open Link"),  # CTA text
            "link_verified": None,            # filled by verify step (True/False/None)
            # ── Content fields ──
            "is_pdf": item["is_pdf"],
            "raw_text": None,
            "pdf_local_path": None,
        }
        new_items.append(record)

    log.info(f"  → {len(new_items)} new items from {page_name}")
    return new_items


# ── PDF Downloader ─────────────────────────────────────────────────────────

def download_pdf(url: str, doc_id: str) -> Path | None:
    """Download a PDF and save locally. Returns path or None on failure."""
    resp = safe_get(url, timeout=30)
    if not resp:
        return None
    if "application/pdf" not in resp.headers.get("Content-Type", "") and not url.endswith(".pdf"):
        return None

    pdf_path = PDF_DIR / f"{doc_id}.pdf"
    with open(pdf_path, "wb") as f:
        f.write(resp.content)
    log.info(f"  Downloaded PDF: {pdf_path.name}")
    return pdf_path


def extract_text_from_pdf(pdf_path: Path) -> str:
    """Extract plain text from a PDF using PyMuPDF (fitz)."""
    try:
        import fitz  # PyMuPDF
        doc = fitz.open(str(pdf_path))
        pages_text = []
        for page in doc:
            pages_text.append(page.get_text())
        doc.close()
        return "\n".join(pages_text).strip()
    except ImportError:
        log.warning("PyMuPDF not installed. Skipping PDF text extraction.")
        log.warning("Install with: pip install pymupdf")
        return ""
    except Exception as e:
        log.warning(f"Failed to extract text from {pdf_path}: {e}")
        return ""


def ocr_pdf_fallback(pdf_path: Path) -> str:
    """OCR fallback for scanned PDFs using pytesseract."""
    try:
        import fitz
        from PIL import Image
        import pytesseract
        import io

        doc = fitz.open(str(pdf_path))
        text_parts = []
        for page in doc:
            pix = page.get_pixmap(dpi=200)
            img = Image.open(io.BytesIO(pix.tobytes("png")))
            text_parts.append(pytesseract.image_to_string(img, lang="eng"))
        doc.close()
        return "\n".join(text_parts).strip()
    except ImportError:
        log.warning("pytesseract or Pillow not installed — OCR unavailable.")
        return ""
    except Exception as e:
        log.warning(f"OCR failed for {pdf_path}: {e}")
        return ""


# ── Sub-page Text Fetch ────────────────────────────────────────────────────

def fetch_subpage_text(url: str) -> str:
    """Fetch plain text content of a non-PDF page."""
    resp = safe_get(url)
    if not resp:
        return ""
    soup = BeautifulSoup(resp.text, "html.parser")

    # Remove nav, header, footer noise
    for tag in soup(["nav", "header", "footer", "script", "style", "noscript"]):
        tag.decompose()

    return soup.get_text(separator="\n", strip=True)


# ── Output Writer ──────────────────────────────────────────────────────────

def append_to_output(records: list[dict]):
    """Append records to JSONL output file (one JSON object per line)."""
    with open(OUTPUT_FILE, "a", encoding="utf-8") as f:
        for r in records:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")


# ── Main Scrape Run ────────────────────────────────────────────────────────

def run_scrape(download_pdfs: bool = True, fetch_subpages: bool = False, verify_links: bool = False):
    DATA_DIR.mkdir(exist_ok=True)
    PDF_DIR.mkdir(exist_ok=True)

    seen = load_hashes()
    log.info(f"Loaded {len(seen)} known hashes")
    all_new = []

    for page_name, page_url, doc_type in TARGET_PAGES:
        items = parse_page(page_name, page_url, doc_type, seen)

        for item in items:
            if item["is_pdf"] and download_pdfs:
                pdf_path = download_pdf(item["link"], item["id"])
                if pdf_path:
                    item["pdf_local_path"] = str(pdf_path)
                    text = extract_text_from_pdf(pdf_path)
                    if len(text) < 100:
                        log.info(f"  Low text yield, trying OCR for {pdf_path.name}")
                        text = ocr_pdf_fallback(pdf_path)
                    item["raw_text"] = text or None

            elif not item["is_pdf"] and fetch_subpages:
                item["raw_text"] = fetch_subpage_text(item["link"]) or None

            # Verify the download link is still alive (optional, slower)
            if verify_links and item.get("download_url"):
                item["link_verified"] = verify_link_alive(item["download_url"])
                status = "live" if item["link_verified"] else "DEAD"
                log.info(f"  [{status}] {item['download_url'][:70]}")

            all_new.append(item)
            time.sleep(0.5)

    if all_new:
        append_to_output(all_new)
        save_hashes(seen)
        log.info(f"Saved {len(all_new)} new records → {OUTPUT_FILE}")
    else:
        log.info("No new content found this run.")

    return all_new


# ── Scheduler ─────────────────────────────────────────────────────────────

def run_scheduled():
    log.info(f"Starting scheduled scraper — interval: {SCRAPE_INTERVAL_HOURS}h")
    while True:
        run_scrape()
        next_run = SCRAPE_INTERVAL_HOURS * 3600
        log.info(f"Next run in {SCRAPE_INTERVAL_HOURS} hours. Sleeping...")
        time.sleep(next_run)


# ── Entry Point ────────────────────────────────────────────────────────────

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="CSJMU website scraper")
    parser.add_argument("--schedule", action="store_true",
                        help="Run continuously every 6 hours")
    parser.add_argument("--no-pdfs", action="store_true",
                        help="Skip PDF downloads (scrape link titles only)")
    parser.add_argument("--fetch-subpages", action="store_true",
                        help="Also fetch text from non-PDF notice pages")
    parser.add_argument("--verify-links", action="store_true",
                        help="HEAD-check each download URL is still live (slower)")
    args = parser.parse_args()

    if args.schedule:
        run_scheduled()
    else:
        results = run_scrape(
            download_pdfs=not args.no_pdfs,
            fetch_subpages=args.fetch_subpages,
            verify_links=args.verify_links,
        )
        print(f"\nDone. {len(results)} new items scraped.")
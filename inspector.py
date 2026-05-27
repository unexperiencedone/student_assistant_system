"""
inspector.py — View and filter scraped CSJMU data

Usage:
    python inspector.py                        # show all items
    python inspector.py --type notification    # filter by doc_type
    python inspector.py --type syllabus        # syllabus items only
    python inspector.py --pdfs-only            # items with PDF text
    python inspector.py --stats                # summary statistics
"""

import json
import argparse
from pathlib import Path
from collections import Counter

OUTPUT_FILE = Path("scraped_data/scraped_items.jsonl")


def load_items() -> list[dict]:
    if not OUTPUT_FILE.exists():
        print("No scraped_items.jsonl found. Run scraper.py first.")
        return []
    with open(OUTPUT_FILE, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def print_item(item: dict, show_text: bool = False):
    print(f"\n{'─'*60}")
    print(f"Type    : {item['doc_type']}")
    print(f"Title   : {item['title'][:100]}")
    print(f"Link    : {item['link']}")
    print(f"PDF     : {item['is_pdf']}")
    print(f"Scraped : {item['scraped_at']}")
    if show_text and item.get("raw_text"):
        preview = item["raw_text"][:300].replace("\n", " ")
        print(f"Text    : {preview}...")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--type", help="Filter by doc_type (notification/syllabus/calendar/exam_schedule)")
    parser.add_argument("--pdfs-only", action="store_true", help="Only items that have PDF text")
    parser.add_argument("--stats", action="store_true", help="Show statistics")
    parser.add_argument("--text", action="store_true", help="Show text preview")
    parser.add_argument("--limit", type=int, default=20, help="Max items to show (default 20)")
    args = parser.parse_args()

    items = load_items()
    if not items:
        return

    if args.stats:
        print(f"\nTotal items : {len(items)}")
        type_counts = Counter(i["doc_type"] for i in items)
        for t, c in type_counts.most_common():
            print(f"  {t:<20} {c}")
        pdf_count = sum(1 for i in items if i["is_pdf"])
        text_count = sum(1 for i in items if i.get("raw_text"))
        print(f"\nWith PDF link  : {pdf_count}")
        print(f"With raw text  : {text_count}")
        return

    filtered = items
    if args.type:
        filtered = [i for i in filtered if i["doc_type"] == args.type]
    if args.pdfs_only:
        filtered = [i for i in filtered if i.get("raw_text")]

    print(f"Showing {min(len(filtered), args.limit)} of {len(filtered)} items")
    for item in filtered[:args.limit]:
        print_item(item, show_text=args.text)


if __name__ == "__main__":
    main()

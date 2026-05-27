"""
tagger.py
─────────
Extracts structured tags from CSJMU notice/document titles and text.

Two-pass approach:
  Pass 1 — Rule-based (fast, free, handles 80% of cases)
            Uses regex + keyword maps to extract trade, semester, category etc.

  Pass 2 — LLM-based (for ambiguous/complex notices, optional)
            Sends the title+text to Claude and asks for structured JSON tags.
            Only runs when rule-based pass is uncertain.

Output tags per document:
  {
    "trades":      ["BCA", "B.Tech CSE"]   # which programmes this applies to
    "years":       [1, 2]                  # which years (1/2/3)
    "semesters":   [3, 4]                  # which semesters (1-6 or 1-8)
    "category":    "exam_schedule"         # what kind of notice this is
    "keywords":    ["exam form", "fee"]    # free-form searchable keywords
    "applies_all": False                   # True = relevant to every student
    "confidence":  "high" | "medium" | "low"
  }
"""

import re
import json
import logging
from pathlib import Path

log = logging.getLogger(__name__)

# ── Trade / Programme Keyword Map ──────────────────────────────────────────
# Maps every alias/abbreviation CSJMU uses → canonical name

TRADE_ALIASES: dict[str, str] = {
    # BCA
    "bca": "BCA", "b.c.a": "BCA",
    # B.Tech variants
    "b.tech": "B.Tech", "btech": "B.Tech", "b tech": "B.Tech",
    "b.tech cse": "B.Tech CSE", "btech cse": "B.Tech CSE",
    "b.tech cs": "B.Tech CSE", "b.tech (cse)": "B.Tech CSE", "b.tech(cse)": "B.Tech CSE", "btech(cse)": "B.Tech CSE",
    "b.tech it": "B.Tech IT", "btech it": "B.Tech IT", "b.tech (it)": "B.Tech IT", "b.tech(it)": "B.Tech IT", "btech(it)": "B.Tech IT",
    "b.tech mee": "B.Tech MEE", "b.tech (mee)": "B.Tech MEE", "b.tech(mee)": "B.Tech MEE", "btech(mee)": "B.Tech MEE", "btech mee": "B.Tech MEE",
    "b.tech me": "B.Tech MEE", "b.tech (me)": "B.Tech MEE", "b.tech(me)": "B.Tech MEE", "btech(me)": "B.Tech MEE", "btech me": "B.Tech MEE",
    "b.tech ee": "B.Tech EE", "b.tech (ee)": "B.Tech EE", "b.tech(ee)": "B.Tech EE", "btech(ee)": "B.Tech EE", "btech ee": "B.Tech EE",
    "b.tech civil": "B.Tech Civil", "b.tech (civil)": "B.Tech Civil", "b.tech(civil)": "B.Tech Civil", "btech(civil)": "B.Tech Civil", "btech civil": "B.Tech Civil", "b.tech ce": "B.Tech Civil", "b.tech (ce)": "B.Tech Civil", "b.tech(ce)": "B.Tech Civil", "btech ce": "B.Tech Civil",
    "b.tech ece": "B.Tech ECE", "b.tech (ece)": "B.Tech ECE", "b.tech(ece)": "B.Tech ECE", "btech(ece)": "B.Tech ECE", "btech ece": "B.Tech ECE", "b.tech electronics": "B.Tech ECE",
    "b.tech che": "B.Tech CHE", "b.tech (che)": "B.Tech CHE", "b.tech(che)": "B.Tech CHE", "btech(che)": "B.Tech CHE", "btech che": "B.Tech CHE", "b.tech chemical": "B.Tech CHE",
    # MCA
    "mca": "MCA", "m.c.a": "MCA",
    # MBA
    "mba": "MBA", "m.b.a": "MBA",
    # BBA
    "bba": "BBA", "b.b.a": "BBA",
    # B.Com
    "b.com": "B.Com", "bcom": "B.Com", "b com": "B.Com",
    "b.com (h)": "B.Com (H)", "b.com(h)": "B.Com (H)", "b.com hons": "B.Com (H)", "bcom hons": "B.Com (H)", "b.com(hons)": "B.Com (H)", "bcom(hons)": "B.Com (H)",
    # M.Com
    "m.com": "M.Com", "mcom": "M.Com", "m com": "M.Com",
    # B.Sc
    "b.sc": "B.Sc", "bsc": "B.Sc", "b sc": "B.Sc",
    "b.sc ag": "B.Sc Agriculture", "b.sc (ag)": "B.Sc Agriculture", "b.sc agriculture": "B.Sc Agriculture", "bsc ag": "B.Sc Agriculture", "bsc agriculture": "B.Sc Agriculture",
    "b.sc biotech": "B.Sc Biotechnology", "bsc biotech": "B.Sc Biotechnology", "b.sc biotechnology": "B.Sc Biotechnology", "bsc biotechnology": "B.Sc Biotechnology",
    "b.sc microbiology": "B.Sc Microbiology", "bsc microbiology": "B.Sc Microbiology", "medical microbiology": "B.Sc Microbiology",
    "b.sc cs": "B.Sc Computer Science", "bsc cs": "B.Sc Computer Science", "b.sc computer science": "B.Sc Computer Science", "bsc computer science": "B.Sc Computer Science",
    "b.sc mlt": "B.Sc MLT", "bsc mlt": "B.Sc MLT", "medical laboratory technology": "B.Sc MLT",
    "b.sc (hons)": "B.Sc (Hons)", "bsc hons": "B.Sc (Hons)",
    # M.Sc
    "m.sc": "M.Sc", "msc": "M.Sc", "m sc": "M.Sc",
    "m.sc maths": "M.Sc Maths", "m.sc mathematics": "M.Sc Maths", "msc maths": "M.Sc Maths", "msc mathematics": "M.Sc Maths",
    "m.sc physics": "M.Sc Physics", "msc physics": "M.Sc Physics",
    "m.sc chemistry": "M.Sc Chemistry", "msc chemistry": "M.Sc Chemistry",
    "m.sc biotech": "M.Sc Biotechnology", "msc biotech": "M.Sc Biotechnology", "m.sc biotechnology": "M.Sc Biotechnology", "msc biotechnology": "M.Sc Biotechnology",
    "m.sc microbiology": "M.Sc Microbiology", "msc microbiology": "M.Sc Microbiology",
    "m.sc biochem": "M.Sc Biochemistry", "msc biochem": "M.Sc Biochemistry", "m.sc biochemistry": "M.Sc Biochemistry", "msc biochemistry": "M.Sc Biochemistry",
    # B.A
    "b.a": "B.A", "ba": "B.A", "b a": "B.A",
    # M.A
    "m.a": "M.A", "ma": "M.A", "m a": "M.A",
    # Law
    "b.a.ll.b": "BA.LLB", "ballb": "BA.LLB", "ba llb": "BA.LLB", "b.a. ll.b": "BA.LLB", "ba.llb": "BA.LLB",
    "ll.b": "LLB", "llb": "LLB", "ll b": "LLB",
    "ll.m": "LLM", "llm": "LLM", "ll m": "LLM",
    # Education
    "b.ed": "B.Ed", "bed": "B.Ed", "b ed": "B.Ed",
    "m.ed": "M.Ed", "med": "M.Ed", "m ed": "M.Ed",
    "b.p.ed": "B.P.Ed", "bped": "B.P.Ed",
    "m.p.ed": "M.P.Ed", "mped": "M.P.Ed",
    # Medical & Pharmacy
    "mbbs": "MBBS",
    "bams": "BAMS",
    "bums": "BUMS",
    "b.pharm": "B.Pharm", "bpharm": "B.Pharm",
    "d.pharm": "D.Pharm", "dpharm": "D.Pharm",
    "m.pharm": "M.Pharm", "mpharm": "M.Pharm",
    "bpt": "BPT", "b.p.t": "BPT", "physiotherapy": "BPT",
    "mpt": "MPT", "m.p.t": "MPT",
    "b.optom": "B.Optom", "boptom": "B.Optom", "optometry": "B.Optom",
    # Library Science
    "b.lib": "B.Lib.I.Sc", "blib": "B.Lib.I.Sc", "b.lib.i.sc": "B.Lib.I.Sc", "b.lib.sc": "B.Lib.I.Sc",
    "m.lib": "M.Lib.I.Sc", "mlib": "M.Lib.I.Sc", "m.lib.i.sc": "M.Lib.I.Sc", "m.lib.sc": "M.Lib.I.Sc",
    # Other Professional
    "bhmct": "BHMCT", "b.h.m.c.t": "BHMCT", "hotel management": "BHMCT",
    "bfa": "BFA", "b.f.a": "BFA", "fine arts": "BFA",
    "b.des": "B.Des", "bdes": "B.Des",
    "b.voc": "B.Voc", "bvoc": "B.Voc",
    "msw": "MSW", "m.s.w": "MSW", "social work": "MSW",
    "bjmc": "BJMC", "b.j.m.c": "BJMC",
    "mjmc": "MJMC", "m.j.m.c": "MJMC",
    "pgdca": "PGDCA", "p.g.d.c.a": "PGDCA",
    # PhD
    "ph.d": "PhD", "phd": "PhD",
}

# ── Semester / Year Patterns ───────────────────────────────────────────────

SEM_PATTERNS = [
    # "1st semester", "II semester", "3rd sem", "4 sem"
    r'\b([1-8](?:st|nd|rd|th)?)\s*sem(?:ester)?\b',
    r'\b(i{1,3}|iv|vi{0,3}|viii?)\s*sem(?:ester)?\b',    # roman numerals
    r'\bsem(?:ester)?\s*([1-8])\b',
    r'\bsem(?:ester)?\s*(i{1,3}|iv|vi{0,3}|viii?)\b',
    # "odd semester" → semesters 1,3,5  "even semester" → 2,4,6
]

ODD_EVEN_PATTERN = re.compile(r'\b(odd|even)\s*sem(?:ester)?\b', re.I)

ROMAN = {"i": 1, "ii": 2, "iii": 3, "iv": 4, "v": 5, "vi": 6, "vii": 7, "viii": 8}

YEAR_PATTERNS = [
    r'\b([1-4](?:st|nd|rd|th)?)\s*year\b',
    r'\byear\s*([1-4])\b',
    r'\b(first|second|third|fourth)\s*year\b',
]
YEAR_WORDS = {"first": 1, "second": 2, "third": 3, "fourth": 4}

# ── Category Map ───────────────────────────────────────────────────────────

CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "exam_schedule":   ["exam schedule", "examination schedule", "exam date", "date sheet",
                        "scheme", "timetable", "time table", "commence", "exam form"],
    "exam_result":     ["result", "merit list", "marks", "marksheet", "mark sheet", "declared"],
    "admit_card":      ["admit card", "hall ticket", "roll number", "roll no"],
    "syllabus":        ["syllabus", "syllabi", "course structure", "curriculum", "nep syllabus"],
    "admission":       ["admission", "counselling", "counseling", "seat", "cut-off", "cutoff",
                        "apply", "registration", "enrollment", "enrolment"],
    "fee":             ["fee", "fees", "payment", "deposit", "challan"],
    "exam_form":       ["exam form", "examination form", "form submission", "form fill"],
    "back_paper":      ["back paper", "bprd", "b.p.r.d", "back exam", "supplementary"],
    "practical":       ["practical", "viva", "lab exam", "internal assessment"],
    "notification":    ["notice", "circular", "regarding", "important", "announcement"],
    "question_paper":  ["question paper", "question bank", "previous year", "pyq", "model paper"],
    "calendar":        ["academic calendar", "holiday", "session"],
}

# ── Applies-to-All Signals ─────────────────────────────────────────────────
# Notices that are relevant regardless of trade/semester

ALL_STUDENT_KEYWORDS = [
    "all students", "all courses", "all programmes",
    "academic calendar", "holiday", "convocation", "fest", "cultural",
    "nss", "sports", "scholarship", "grievance", "anti-ragging",
    "hostel", "library", "campus", "wi-fi", "internet",
]


# ── Rule-based Tagger ──────────────────────────────────────────────────────

def extract_trades(text: str) -> list[str]:
    """Find all trade/programme mentions in text."""
    found = set()
    text_lower = text.lower()

    # Matched canonical names (prevents B.Tech CSE being overridden by B.Tech)
    matched_aliases = set()

    # Sort by length descending so longer/specific aliases win (B.Tech CSE > B.Tech)
    for alias, canonical in sorted(TRADE_ALIASES.items(), key=lambda x: -len(x[0])):
        # Skip if a more specific alias for same canonical already matched
        if canonical in found:
            continue

        # Use word-boundary-aware matching:
        # Escape dots (b.tech → b\.tech), then wrap in \b or space/start/end
        escaped = re.escape(alias)
        pattern = r'(?<![a-z])' + escaped + r'(?![a-z])'
        if re.search(pattern, text_lower):
            found.add(canonical)
            matched_aliases.add(alias)

    # Remove overly broad matches if a specific sub-match exists
    # e.g. if "B.Tech CSE" found, remove bare "B.Tech"
    if any(t.startswith("B.Tech ") for t in found):
        found.discard("B.Tech")
    if "BA.LLB" in found:
        found.discard("B.A")
        found.discard("LLB")

    return sorted(found)


def parse_roman(s: str) -> int | None:
    return ROMAN.get(s.lower())


def extract_semesters(text: str) -> list[int]:
    """Extract semester numbers mentioned in text."""
    found = set()
    text_lower = text.lower()

    # Odd/even shorthand
    oe = ODD_EVEN_PATTERN.search(text_lower)
    if oe:
        if oe.group(1).lower() == "odd":
            found.update([1, 3, 5])
        else:
            found.update([2, 4, 6])

    # Explicit sem numbers
    for pat in SEM_PATTERNS:
        for m in re.finditer(pat, text_lower, re.I):
            val = m.group(1).strip().lower()
            digits = re.findall(r'\d+', val)
            if digits:
                found.add(int(digits[0]))
            elif val in ROMAN:
                found.add(ROMAN[val])

    return sorted(s for s in found if 1 <= s <= 8)


def extract_years(text: str) -> list[int]:
    """Extract year numbers mentioned in text."""
    found = set()
    text_lower = text.lower()

    for pat in YEAR_PATTERNS:
        for m in re.finditer(pat, text_lower, re.I):
            val = m.group(1).strip().lower()
            digits = re.findall(r'\d+', val)
            if digits:
                found.add(int(digits[0]))
            elif val in YEAR_WORDS:
                found.add(YEAR_WORDS[val])

    return sorted(y for y in found if 1 <= y <= 4)


def extract_category(text: str) -> str:
    """Return the best-matching category for this notice."""
    text_lower = text.lower()
    scores: dict[str, int] = {}

    for category, keywords in CATEGORY_KEYWORDS.items():
        score = sum(1 for kw in keywords if kw in text_lower)
        if score:
            scores[category] = score

    if not scores:
        return "notification"
    return max(scores, key=lambda k: scores[k])


def extract_keywords(text: str) -> list[str]:
    """Pull important free-form keywords for search."""
    important = [
        "exam form", "fee deposit", "result", "syllabus", "admit card",
        "hall ticket", "back paper", "supplementary", "practical", "viva",
        "counselling", "admission", "merit list", "cut-off", "re-appear",
        "revised scheme", "date extended", "postponed", "cancelled",
        "schedule", "timetable", "question paper", "model paper",
        "nep", "regular", "ex-student", "old student", "private",
    ]
    text_lower = text.lower()
    return [kw for kw in important if kw in text_lower]


def is_applies_all(text: str) -> bool:
    text_lower = text.lower()
    return any(kw in text_lower for kw in ALL_STUDENT_KEYWORDS)


def compute_confidence(tags: dict) -> str:
    """
    Rate how confident the rule-based tagger is.
    High  = found trades AND semesters/years AND a specific category
    Medium = found at least trade or semester
    Low   = nothing structural found (LLM pass recommended)
    """
    has_trade    = bool(tags["trades"])
    has_sem      = bool(tags["semesters"]) or bool(tags["years"])
    has_category = tags["category"] != "notification"
    applies_all  = tags["applies_all"]

    if applies_all:
        return "high"   # no trade/sem needed — it's universal
    if has_trade and has_sem and has_category:
        return "high"
    if has_trade or has_sem:
        return "medium"
    return "low"


def tag_document(title: str, raw_text: str = "") -> dict:
    """
    Main entry point. Given a document title and optional body text,
    return a structured tags dict.
    """
    combined = f"{title} {raw_text[:500]}"   # title matters most; first 500 chars of body

    applies_all = is_applies_all(combined)
    trades      = extract_trades(combined)
    semesters   = extract_semesters(combined)
    years       = extract_years(combined)
    category    = extract_category(combined)
    keywords    = extract_keywords(combined)

    # If no trades found but semesters found, and it's an exam/result notice,
    # it likely applies to multiple trades — mark as broad
    if not trades and semesters and category in ("exam_schedule", "exam_result", "admit_card"):
        applies_all = True

    tags = {
        "trades":      trades,
        "years":       years,
        "semesters":   semesters,
        "category":    category,
        "keywords":    keywords,
        "applies_all": applies_all,
    }
    tags["confidence"] = compute_confidence(tags)
    return tags


# ── LLM-based Tagger (pass 2 for low-confidence items) ────────────────────

async def tag_with_llm(title: str, raw_text: str, api_key: str) -> dict:
    """
    Use Claude to extract tags for notices that rule-based tagging
    couldn't confidently parse. Returns same schema as tag_document().
    Only call this when confidence == 'low'.
    """
    import httpx

    prompt = f"""You are parsing a notice from CSJMU (Chhatrapati Shahu Ji Maharaj University), Kanpur.

Notice title: {title}
Notice text (first 400 chars): {raw_text[:400]}

Extract structured metadata. Respond ONLY with a JSON object, no other text:
{{
  "trades": [],          // list of programmes e.g. ["BCA", "B.Tech CSE", "MCA"] or [] if unknown
  "years": [],           // list of year numbers e.g. [1, 2] or [] if unknown
  "semesters": [],       // list of semester numbers e.g. [3, 4] or [] if unknown
  "category": "",        // one of: exam_schedule, exam_result, admit_card, syllabus, admission, fee, exam_form, back_paper, practical, notification, question_paper, calendar
  "keywords": [],        // 2-5 relevant search keywords
  "applies_all": false   // true if this notice applies to all students regardless of trade
}}

CSJMU trade names: BCA, MCA, MBA, B.Tech CSE, B.Tech IT, B.Tech EE, B.Tech Civil, B.Tech MEE,
B.Com, B.Com (H), B.A, B.Sc, B.Sc Agriculture, LLB, BA.LLB, B.Ed, M.Ed, MBBS, B.Pharm, PhD
"""

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json={
                "model": "claude-haiku-4-5-20251001",  # fast + cheap for tagging
                "max_tokens": 300,
                "messages": [{"role": "user", "content": prompt}],
            },
            timeout=15,
        )
        resp.raise_for_status()
        content = resp.json()["content"][0]["text"].strip()

        # Strip markdown fences if present
        content = re.sub(r"^```json\s*|```$", "", content, flags=re.M).strip()
        tags = json.loads(content)
        tags["confidence"] = "high"   # LLM-confirmed
        return tags


# ── Batch Tagger ───────────────────────────────────────────────────────────

def tag_all_items(jsonl_path: str, output_path: str = None, llm_api_key: str = None):
    """
    Read scraped_items.jsonl, tag each item, write back with tags added.
    If llm_api_key provided, runs LLM pass on low-confidence items.
    """
    import asyncio

    input_path = Path(jsonl_path)
    output_path = Path(output_path or jsonl_path.replace(".jsonl", "_tagged.jsonl"))

    items = []
    with open(input_path, encoding="utf-8") as f:
        for line in f:
            if line.strip():
                items.append(json.loads(line))

    log.info(f"Tagging {len(items)} items...")
    stats = {"high": 0, "medium": 0, "low": 0}

    async def process():
        tagged = []
        low_confidence_items = []

        for item in items:
            tags = tag_document(
                title=item.get("title", ""),
                raw_text=item.get("raw_text", "") or "",
            )
            item["tags"] = tags
            tagged.append(item)

            stats[tags["confidence"]] += 1

            if tags["confidence"] == "low" and llm_api_key:
                low_confidence_items.append(item)

        # LLM pass on low-confidence items
        if llm_api_key and low_confidence_items:
            log.info(f"Running LLM pass on {len(low_confidence_items)} low-confidence items...")
            for item in low_confidence_items:
                try:
                    llm_tags = await tag_with_llm(
                        title=item.get("title", ""),
                        raw_text=item.get("raw_text", "") or "",
                        api_key=llm_api_key,
                    )
                    item["tags"] = llm_tags
                    stats["low"] -= 1
                    stats["high"] += 1
                except Exception as e:
                    log.warning(f"LLM tagging failed for '{item.get('title', '')}': {e}")

        return tagged

    tagged_items = asyncio.run(process())

    with open(output_path, "w", encoding="utf-8") as f:
        for item in tagged_items:
            f.write(json.dumps(item, ensure_ascii=False) + "\n")

    log.info(f"Tagged {len(tagged_items)} items → {output_path}")
    log.info(f"Confidence: high={stats['high']} medium={stats['medium']} low={stats['low']}")
    return tagged_items


# ── Query Matcher (used at retrieval time) ─────────────────────────────────

def matches_student_profile(tags: dict, profile: dict) -> tuple[bool, str]:
    """
    Check whether a tagged document is relevant to a student's profile.
    Returns (is_match, reason).

    profile = {
        "trade": "BCA",
        "year": 2,
        "semester": 4,
    }
    """
    # Universal notices always match
    if tags.get("applies_all"):
        return True, "applies to all students"

    trade    = profile.get("trade", "").strip()
    year     = profile.get("year")
    semester = profile.get("semester")

    trade_match = (
        not tags.get("trades") or           # no trade specified = broad
        not trade or                        # no trade in profile = wildcard
        any(trade.lower() in t.lower() or t.lower() in trade.lower()
            for t in tags["trades"])
    )

    sem_match = (
        not tags.get("semesters") or        # no semester specified = broad
        not semester or                     # no semester in profile = wildcard
        semester in tags["semesters"]
    )

    year_match = (
        not tags.get("years") or
        not year or                         # no year in profile = wildcard
        year in tags["years"]
    )

    if trade_match and sem_match and year_match:
        reasons = []
        if trade_match and tags.get("trades") and trade:
            reasons.append(f"trade={trade}")
        if sem_match and tags.get("semesters") and semester:
            reasons.append(f"semester={semester}")
        if year_match and tags.get("years") and year:
            reasons.append(f"year={year}")
        return True, ", ".join(reasons) if reasons else "broad notice"

    return False, "profile mismatch"


def filter_by_profile(items: list[dict], profile: dict) -> list[dict]:
    """Return only items relevant to the given student profile."""
    result = []
    for item in items:
        tags = item.get("tags", {})
        match, reason = matches_student_profile(tags, profile)
        if match:
            result.append({**item, "_match_reason": reason})
    return result


# ── Demo ───────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(message)s")

    # Sample notices that CSJMU actually publishes
    test_notices = [
        "Regarding 2025-26 BCA 1st Year Admissions — Vacant SC/ST Seats",
        "Even Semester Exam Schedule 2024-25 for BCA 2nd and 4th Sem",
        "Regarding BALLB IV & VIII and MSC AG IV SEM Exam Form Submission",
        "Ph.D. 2025-26 Entrance Examination — Syllabus MLT and Pharmacy",
        "Academic Calendar 2025-26 for all courses",
        "Regarding 2024-25 BSc (Medical Microbiology) and BBA (Retail) Even Semester Scheme",
        "IMP: In view of CSIR NET Examination, BED MED BPED MPED ODD SEM exam postponed",
        "B.Tech (MEE) 3rd Semester Revised Scheme 2024-25",
        "Admit Card for MCA 2nd Semester Examination 2025-26",
        "Result of M.Sc Mathematics 4th Semester 2024-25",
        "Notice regarding fee deposit for all students of university campus",
    ]

    print("=" * 70)
    print("RULE-BASED TAGGING DEMO")
    print("=" * 70)

    for title in test_notices:
        tags = tag_document(title)
        conf_icon = {"high": "+", "medium": "~", "low": "?"}.get(tags["confidence"], "?")
        print(f"\n[{conf_icon}] {title[:65]}")
        print(f"    trades    : {tags['trades'] or '(any)'}")
        print(f"    semesters : {tags['semesters'] or '(any)'}")
        print(f"    years     : {tags['years'] or '(any)'}")
        print(f"    category  : {tags['category']}")
        print(f"    all       : {tags['applies_all']}")

    print("\n" + "=" * 70)
    print("PROFILE MATCHING DEMO — BCA Year 2, Semester 4")
    print("=" * 70)

    student = {"trade": "BCA", "year": 2, "semester": 4}
    for title in test_notices:
        tags = tag_document(title)
        match, reason = matches_student_profile(tags, student)
        icon = "YES" if match else " NO"
        print(f"[{icon}] {title[:60]}")
        if match:
            print(f"       reason: {reason}")
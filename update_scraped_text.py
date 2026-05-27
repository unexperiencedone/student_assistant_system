import json
import logging
from pathlib import Path
import fitz  # PyMuPDF

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger(__name__)

def update_scraped_items():
    jsonl_path = Path("scraped_data/scraped_items.jsonl")
    pdf_dir = Path("scraped_data/pdfs")
    
    if not jsonl_path.exists():
        log.error("scraped_items.jsonl not found.")
        return
        
    updated_items = []
    processed_count = 0
    extracted_text_count = 0
    total_characters = 0

    log.info("Reading scraped items and extracting text from local PDFs...")
    
    with open(jsonl_path, "r", encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            item = json.loads(line)
            doc_id = item.get("id")
            
            if item.get("is_pdf"):
                pdf_path = pdf_dir / f"{doc_id}.pdf"
                if pdf_path.exists():
                    item["pdf_local_path"] = str(pdf_path)
                    try:
                        doc = fitz.open(str(pdf_path))
                        pages_text = []
                        for page in doc:
                            pages_text.append(page.get_text())
                        doc.close()
                        
                        text = "\n".join(pages_text).strip()
                        if text:
                            item["raw_text"] = text
                            extracted_text_count += 1
                            total_characters += len(text)
                        else:
                            log.warning(f"No text extracted from {pdf_path.name} (might be scanned/empty)")
                    except Exception as e:
                        log.error(f"Error reading {pdf_path.name}: {e}")
                else:
                    log.warning(f"PDF file for id {doc_id} not found at {pdf_path}")
            
            updated_items.append(item)
            processed_count += 1
            if processed_count % 100 == 0:
                log.info(f"Processed {processed_count} items...")
                
    # Overwrite original jsonl file with updated items
    with open(jsonl_path, "w", encoding="utf-8") as f:
        for item in updated_items:
            f.write(json.dumps(item, ensure_ascii=False) + "\n")
            
    log.info("Finished updating scraped_items.jsonl!")
    log.info(f"Total items: {processed_count}")
    log.info(f"Successfully extracted text from {extracted_text_count} PDFs.")
    log.info(f"Total extracted text length: {total_characters} characters.")

if __name__ == "__main__":
    update_scraped_items()

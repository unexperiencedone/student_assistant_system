import os
import json

source = "C:/student_assistant_system/btech"
metadata = []

for root, dirs, files in os.walk(source):
    for file in files:
        if file.lower().endswith(".pdf"):
            file_path = os.path.join(root,file)
            metadata.append({
                "file": file,
                "path": file_path,
            })

with open("metadata.json", "w") as f:
    json.dump(metadata, f, indent=2)

print(f"Created {len(metadata)} metadata entries.")
            

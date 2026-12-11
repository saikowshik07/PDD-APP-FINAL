with open('script.js', 'r', encoding='utf-8') as f:
    js_content = f.read()

import re
matches = []
for idx, line in enumerate(js_content.split('\n')):
    if 'hyderabad' in line.lower():
        matches.append((idx+1, line.strip()))

print(f"Matches in script.js: {len(matches)}")
for line_num, content in matches:
    print(f"Line {line_num}: {content}")

with open('js/script.js', 'r', encoding='utf-8') as f:
    js_content = f.read()

matches2 = []
for idx, line in enumerate(js_content.split('\n')):
    if 'hyderabad' in line.lower():
        matches2.append((idx+1, line.strip()))

print(f"Matches in js/script.js: {len(matches2)}")
for line_num, content in matches2:
    print(f"Line {line_num}: {content}")

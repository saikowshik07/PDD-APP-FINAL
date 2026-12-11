with open('script.js', 'r', encoding='utf-8') as f:
    js_content = f.read()

import re
matches = []
for idx, line in enumerate(js_content.split('\n')):
    if 'geolocation' in line.lower() or 'getcurrentposition' in line.lower() or 'watchposition' in line.lower():
        matches.append((idx+1, line.strip()))

print(f"Matches in script.js: {len(matches)}")
for line_num, content in matches:
    print(f"Line {line_num}: {content}")

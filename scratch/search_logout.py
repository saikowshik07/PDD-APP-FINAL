with open('script.js', 'r', encoding='utf-8') as f:
    js_content = f.read()

import re
matches = []
for idx, line in enumerate(js_content.split('\n')):
    if 'logout' in line.lower() or 'approuter' in line.lower() or 'hash' in line.lower():
        matches.append((idx+1, line.strip()))

print(f"Total matches: {len(matches)}")
# Print the ones related to logout function definition
for line_num, content in matches:
    if 'logout' in content.lower() and ('function' in content.lower() or 'logout(' in content.lower() or 'logout =' in content.lower()):
        print(f"Line {line_num}: {content}")

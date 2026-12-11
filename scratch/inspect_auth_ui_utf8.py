import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('index.html', 'r', encoding='utf-8') as f:
    content = f.read()

import re
start_marker = '<div id="auth-view"'
start_idx = content.find(start_marker)
if start_idx != -1:
    auth_content = content[start_idx:start_idx+15000]
    print("Found auth-view:")
    lines = auth_content.split('\n')
    for idx, line in enumerate(lines[:150]):
        print(f"{idx+1}: {line}")
else:
    print("Could not find auth-view start!")

with open('index.html', 'r', encoding='utf-8') as f:
    content = f.read()

import re
# Find the auth-view block
start_marker = '<div id="auth-view"'
end_marker = '</div>\n\n    <!-- =========================================='

start_idx = content.find(start_marker)
if start_idx != -1:
    auth_content = content[start_idx:start_idx+12000]
    print("Found auth-view:")
    # print first 100 lines
    lines = auth_content.split('\n')
    for idx, line in enumerate(lines[:120]):
        print(f"{idx+1}: {line}")
else:
    print("Could not find auth-view start!")

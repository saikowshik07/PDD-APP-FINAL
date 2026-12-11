import os

keywords = ['Demo Professor', 'Demo User', 'Demo Location', 'Demo Contact', 'faculty@university.edu']
files = ['index.html', 'js/script.js', 'script.js', 'backend/server.js']

for filepath in files:
    if not os.path.exists(filepath):
        continue
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    for kw in keywords:
        if kw in content:
            print(f"Found keyword '{kw}' in file: {filepath}")
            for i, line in enumerate(content.split('\n')):
                if kw in line:
                    print(f"  Line {i+1}: {line.strip()[:120]}")

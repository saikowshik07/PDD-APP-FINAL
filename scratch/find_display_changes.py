with open('script.js', 'r', encoding='utf-8') as f:
    content = f.read()

lines = content.split('\n')
for idx, line in enumerate(lines):
    if 'style.display' in line:
        # Check if it mentions dashboard-view, auth-view, dashboard, auth, or views
        print(f"Line {idx+1}: {line.strip()}")

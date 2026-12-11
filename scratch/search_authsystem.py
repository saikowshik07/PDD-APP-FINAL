with open(r'c:\Users\USER\Desktop\PDD\js\script.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if 'authSystem' in line:
        print(f"L{i+1}: {line.strip()[:120]}")

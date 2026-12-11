with open(r'c:\Users\USER\Desktop\PDD\js\script.js', 'r', encoding='utf-8') as f:
    content = f.read()

# Let's search for makeAPIRequest
for i, line in enumerate(content.split('\n')):
    if 'makeAPIRequest' in line:
        print(f"L{i+1}: {line.strip()[:120]}")

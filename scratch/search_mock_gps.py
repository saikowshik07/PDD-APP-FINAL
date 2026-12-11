with open(r'c:\Users\USER\Desktop\PDD\js\script.js', 'r', encoding='utf-8') as f:
    content = f.read()

keywords = ['mock', 'simulation', 'simulate', 'fallback', 'hyderabad', 'san francisco']
for i, line in enumerate(content.split('\n')):
    for kw in keywords:
        if kw in line.lower() and ('gps' in line.lower() or 'location' in line.lower() or 'coord' in line.lower() or 'lat' in line.lower() or 'lng' in line.lower()):
            print(f"L{i+1}: {line.strip()[:120]} (KW: {kw})")

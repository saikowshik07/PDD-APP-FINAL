import os

keywords = [
    'hyderabad',
    'san francisco',
    '17.385',
    '78.486',
    '37.774',
    '-122.419',
    'fallback coords',
    'demo coords',
    'fake coords',
    'fake coordinates',
    'mock location',
    'mock coords'
]

workspace_dir = r'c:\Users\USER\Desktop\PDD'

for root, dirs, files in os.walk(workspace_dir):
    # Skip assets, images, etc.
    if any(p in root.lower() for p in ['.git', '.tempmedia', 'node_modules', 'assets']):
        continue
    for file in files:
        if file.endswith(('.js', '.html', '.css', '.py', '.json')):
            filepath = os.path.join(root, file)
            try:
                with open(filepath, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                # Check for keywords
                for kw in keywords:
                    if kw in content.lower():
                        print(f"Found keyword '{kw}' in file: {filepath}")
                        # Find line number
                        for i, line in enumerate(content.split('\n')):
                            if kw in line.lower():
                                print(f"  Line {i+1}: {line.strip()[:120]}")
            except Exception as e:
                print(f"Error reading {filepath}: {e}")

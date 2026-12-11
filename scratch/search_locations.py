import os

keywords = ['hyderabad', 'chennai']
workspace_dir = r'c:\Users\USER\Desktop\PDD'

found = False
for root, dirs, files in os.walk(workspace_dir):
    if any(p in root.lower() for p in ['.git', '.tempmedia', 'node_modules', 'assets', 'scratch']):
        continue
    for file in files:
        if file.endswith(('.js', '.html', '.css', '.py', '.json', '.md')):
            # Skip DEPLOYMENT.md and README.md if they just mention them, but let's check
            filepath = os.path.join(root, file)
            try:
                with open(filepath, 'r', encoding='utf-8') as f:
                    content = f.read()
                for kw in keywords:
                    if kw in content.lower():
                        found = True
                        print(f"Found keyword '{kw}' in file: {filepath}")
                        for i, line in enumerate(content.split('\n')):
                            if kw in line.lower():
                                print(f"  L{i+1}: {line.strip()[:100]}")
            except Exception as e:
                pass

if not found:
    print("No matches for 'hyderabad' or 'chennai' found in code paths.")

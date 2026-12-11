with open(r'c:\Users\USER\Desktop\PDD\js\script.js', 'r', encoding='utf-8') as f:
    content = f.read()

# Let's search for some keys
keys = ['translate', 'lang', 'translation', 'dictionary', 'english', 'telugu', 'hindi', 'tamil', 'malayalam', 'kannada']
for key in keys:
    matches = [i for i, line in enumerate(content.split('\n')) if key in line.lower()]
    print(f"Keyword '{key}' found in {len(matches)} lines.")
    if matches:
        print(f"  First few occurrences: {matches[:5]}")

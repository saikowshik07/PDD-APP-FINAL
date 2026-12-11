with open(r'c:\Users\USER\Desktop\PDD\js\script.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if 'draw(' in line and 'avatarRenderer' in lines[i-5:i+5]:
        print(f"avatarRenderer draw found on line {i+1}: {line.strip()}")
    if 'draw:' in line or 'drawCuffAndHand' in line:
        print(f"Line {i+1}: {line.strip()[:100]}")

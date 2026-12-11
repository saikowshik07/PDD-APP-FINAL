import re

def main():
    with open('index.html', 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Search for ids starting with sos
    matches = re.findall(r'id="([^"]*sos[^"]*)"', content)
    print("Found SOS ids in HTML:", matches)
    
    # Print the lines around the close button or cancel buttons inside the distress overlay
    # Let's search for emergency overlay or modal in HTML
    lines = content.splitlines()
    for i, line in enumerate(lines):
        if 'cancel' in line.lower() or 'close' in line.lower() or 'emergency-overlay' in line.lower() or 'sos-overlay' in line.lower() or 'distress' in line.lower():
            if 'button' in line.lower() or 'onclick' in line.lower():
                print(f"{i+1}: {line.strip()}")

if __name__ == '__main__':
    main()

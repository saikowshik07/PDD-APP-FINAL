import re
import json

def main():
    with open('js/script.js', 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Let's search for translation block
    idx = content.find('translations: {')
    if idx == -1:
        print("translations: { not found")
        return
    
    # Find next getTranslation
    end_idx = content.find('getTranslation(', idx)
    if end_idx == -1:
        print("getTranslation( not found")
        return
    
    sub = content[idx:end_idx]
    
    # Find all language blocks like 'en': {, 'te': {, etc.
    langs = re.findall(r"'(\w+)':\s*\{", sub)
    print("Found language blocks in js/script.js:", langs)

if __name__ == '__main__':
    main()

import re
import json

def main():
    with open('js/script.js', 'r', encoding='utf-8') as f:
        content = f.read()
    
    # We find translations: {
    idx = content.find('translations: {')
    if idx == -1:
        print("No translations block")
        return
    
    # We find each language dictionary inside
    # e.g., 'en': { ... }
    # Let's extract the text inside 'en': { ... }
    # To do this safely, let's match braces
    for lang in ['en', 'te', 'hi', 'ta', 'ml', 'kn']:
        lang_idx = content.find(f"'{lang}': {{", idx)
        if lang_idx == -1:
            lang_idx = content.find(f'"{lang}": {{', idx)
        if lang_idx == -1:
            print(f"No dictionary for {lang}")
            continue
            
        brace_count = 0
        end_idx = -1
        for i in range(lang_idx + len(lang) + 4, len(content)):
            if content[i] == '{':
                brace_count += 1
            elif content[i] == '}':
                brace_count -= 1
                if brace_count == -1:
                    end_idx = i
                    break
        
        if end_idx != -1:
            block = content[lang_idx:end_idx+1]
            # Find all keys
            keys = re.findall(r"'([^']+)':", block)
            if not keys:
                keys = re.findall(r'"([^"]+)":', block)
            print(f"Language: {lang}, number of keys: {len(keys)}")
            if len(keys) > 0:
                print(f"  First few keys: {keys[:5]}")
                print(f"  Last few keys: {keys[-5:]}")
        else:
            print(f"Failed to find end of {lang} block")

if __name__ == '__main__':
    main()

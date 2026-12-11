import re

def main():
    with open('js/script.js', 'r', encoding='utf-8') as f:
        content = f.read()
    
    idx = content.find('translations: {')
    if idx == -1:
        print("No translations block")
        return
        
    langs = ['en', 'te', 'hi', 'ta', 'ml', 'kn']
    lang_keys = {}
    for lang in langs:
        lang_idx = content.find(f"'{lang}': {{", idx)
        if lang_idx == -1:
            lang_idx = content.find(f'"{lang}": {{', idx)
        if lang_idx == -1:
            print(f"No block for {lang}")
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
            keys = re.findall(r"'([^']+)':", block)
            if not keys:
                keys = re.findall(r'"([^"]+)":', block)
            lang_keys[lang] = set(keys)
            print(f"{lang}: {len(keys)} keys")
        else:
            print(f"Failed to find end of {lang} block")
            
    # Check missing keys in other languages relative to English
    en_keys = lang_keys.get('en', set())
    for lang in langs[1:]:
        l_keys = lang_keys.get(lang, set())
        missing = en_keys - l_keys
        print(f"Missing in {lang}: {len(missing)} keys")
        if missing:
            print(f"  Sample missing keys in {lang}: {list(missing)[:5]}")

if __name__ == '__main__':
    main()

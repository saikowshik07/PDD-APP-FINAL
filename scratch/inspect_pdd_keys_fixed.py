import re
import sys

def main():
    sys.stdout.reconfigure(encoding='utf-8')
    with open('js/script.js', 'r', encoding='utf-8') as f:
        content = f.read()
    
    idx = content.find('translations: {')
    if idx == -1:
        print("No translations block")
        return
        
    langs = ['en', 'te', 'hi', 'ta', 'ml', 'kn']
    lang_blocks = {}
    for i, lang in enumerate(langs):
        start_pattern = f"'{lang}': {{"
        lang_idx = content.find(start_pattern, idx)
        if lang_idx == -1:
            start_pattern = f'"{lang}": {{'
            lang_idx = content.find(start_pattern, idx)
        if lang_idx == -1:
            print(f"Could not find start for {lang}")
            continue
            
        brace_count = 1
        curr_idx = lang_idx + len(start_pattern)
        while brace_count > 0 and curr_idx < len(content):
            char = content[curr_idx]
            if char == '{':
                brace_count += 1
            elif char == '}':
                brace_count -= 1
            curr_idx += 1
            
        block = content[lang_idx:curr_idx]
        lang_blocks[lang] = block
        
    lang_keys = {}
    for lang in langs:
        block = lang_blocks.get(lang, "")
        if not block:
            continue
        # Use simple key matching pattern without word boundary prefixing the quote
        keys = re.findall(r"'([^']+)'\s*:", block)
        if not keys:
            keys = re.findall(r'"([^"]+)"\s*:', block)
        # Filter out language identifier keys itself
        keys = [k for k in keys if k not in langs]
        lang_keys[lang] = set(keys)
        print(f"Language {lang} has {len(lang_keys[lang])} unique keys")
        
    en_keys = lang_keys.get('en', set())
    print(f"English keys total: {len(en_keys)}")
    for lang in langs[1:]:
        l_keys = lang_keys.get(lang, set())
        missing = en_keys - l_keys
        print(f"Missing in {lang}: {len(missing)} keys")
        if missing:
            print(f"  Sample missing keys in {lang}: {list(missing)[:10]}")

if __name__ == '__main__':
    main()

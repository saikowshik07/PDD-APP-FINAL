with open(r'c:\Users\USER\Desktop\PDD\index.html', 'r', encoding='utf-8') as f:
    content = f.read()

# Let's search in the mobile-view part of index.html for select elements or language
mobile_view_start = content.find('id="mobile-view"')
if mobile_view_start != -1:
    mobile_content = content[mobile_view_start:]
    print("Found mobile-view section!")
    # Find select elements or lang
    for i, line in enumerate(mobile_content.split('\n')[:300]):
        if 'select' in line or 'lang' in line or 'option' in line:
            print(f"L{i+1}: {line.strip()}")
else:
    print("mobile-view not found.")

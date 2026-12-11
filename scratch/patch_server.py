import os

server_path = r'c:\Users\USER\Desktop\PDD\backend\server.js'
with open(server_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Let's insert the translation endpoint right before app.listen
old_anchor = """// Start Server
app.listen(PORT, () => {"""

new_code = """// Translation translation API endpoint
app.post('/api/translations/translate', (req, res) => {
    const { text, targetLang } = req.body;
    if (!text || !targetLang) {
        return res.status(400).json({ error: 'Missing text or targetLang parameters' });
    }
    
    // Simple backend mapping for validation check
    const backendDict = {
        'hi': { 'hello': 'नमस्ते', 'help': 'मदद', 'emergency': 'आपातकाल' },
        'te': { 'hello': 'నమస్కారం', 'help': 'సహాయం', 'emergency': 'అత్యవసర పరిస్థితి' }
    };
    
    const word = text.toLowerCase().trim();
    let translated = text;
    if (backendDict[targetLang] && backendDict[targetLang][word]) {
        translated = backendDict[targetLang][word];
    }
    
    res.json({ translatedText: translated });
});

// Start Server
app.listen(PORT, () => {"""

if old_anchor in content:
    content = content.replace(old_anchor, new_code)
    with open(server_path, 'w', encoding='utf-8') as f:
        f.write(content)
    print("Successfully patched backend/server.js")
else:
    print("Anchor not found in backend/server.js")

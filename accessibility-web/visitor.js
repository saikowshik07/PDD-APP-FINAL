const writer = location.hash.slice(1);
const api = 'https://opnofribctbxxkthaxwt.supabase.co/functions/v1/signvision/api/accessibility/share/';
const byId = id => document.getElementById(id);
const status = byId('status');
const form = byId('form');
const send = byId('send');
const message = byId('message');

async function request(action, text = '') {
    const response = await fetch(api + action, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({writer, message: text})
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'Request failed.');
    return result;
}

if (/^[a-f0-9]{48}$/.test(writer)) {
    request('info').then(data => {
        byId('title').textContent = data.title;
        byId('field').hidden = data.kind !== 'announcements';
        message.required = data.kind === 'announcements';
        send.textContent = data.action;
        status.textContent = '';
        form.hidden = false;
    }).catch(error => { status.textContent = error.message; });
} else {
    status.textContent = 'Open a sharing link or scan a QR code from the Android app.';
}

form.addEventListener('submit', async event => {
    event.preventDefault();
    send.disabled = true;
    status.textContent = 'Sending…';
    try {
        await request('send', message.value);
        status.textContent = 'Sent.';
        message.value = '';
    } catch (error) {
        status.textContent = error.message;
    } finally {
        send.disabled = false;
    }
});

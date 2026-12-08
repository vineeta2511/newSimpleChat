
async function loadMessages() {

    const response = await fetch('/messages');
    const messages = await response.json();

    const messagesDiv = document.getElementById('messages');

    messagesDiv.replaceChildren();

    messages.forEach((msg) => {

        const div = document.createElement('div');
        div.className = 'message';

        const username = document.createElement('strong');
        username.textContent = msg.username;
        const messageText = document.createElement('p');
        messageText.textContent = msg.message;

        const time = document.createElement('small');
        time.textContent = new Date(msg.time).toLocaleTimeString();
        div.appendChild(username);
        div.appendChild(messageText);
        div.appendChild(time);

        messagesDiv.appendChild(div);
    });
}

async function sendMessage() {

    const username = document.getElementById('username').value.trim();
    const message = document.getElementById('message').value.trim();

    if (!username || !message) {
        console.error('Username and message are required');
        alert('Please enter your name and message');
        return;
    }

    const response = await fetch('/messages', {

        method: 'POST',

        headers: {
            'Content-Type': 'application/json'
        },

        body: JSON.stringify({
            username: username,
            message: message
        })
    });

    if (response.ok) {

        document.getElementById('message').value = '';
        await loadMessages();

    } 

    else {
        const result = await response.json();
        console.error('Unable to send message:', result.error);
    };
}

loadMessages();


const express = require('express');
const app = express();
const dotenv = require('dotenv');
dotenv.config();

let messages = [];


app.use(express.json());
app.use(express.static('public'));

app.get('/messages', (req, res) => {
    res.json(messages);
});

app.post('/messages', (req, res) => {
    const { username, message } = req.body;

    if (!username || !message) {
        return res.status(400).json({
            error: 'Username and message are required'
        });
    }

    const newMessage = {
        id: Date.now(),
        username: username,
        message: message,
        time: new Date().toLocaleTimeString()
    };

    messages.push(newMessage);

    res.status(201).json({
        success: true,
        data: newMessage
    });
});

let PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

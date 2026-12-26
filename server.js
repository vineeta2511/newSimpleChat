const fs = require('fs');
const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const Database = require('better-sqlite3');
const dotenv = require('dotenv');
const { error } = require('console');
dotenv.config();


const ROOMS = ['General', 'Study', 'Random'];
const HISTORY_LIMIT = 50;
const MAX_NAME_LENGTH = 20;
const MAX_MESSAGE_LENGTH = 500;
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'chat.db');


let db;
let insertMessage;
let selectRecent;

try {
    fs.mkdirSync(path.dirname(DB_FILE),{recursive: true});
    db = new Database(DB_FILE);
    db.pragma('journal_mode = WAL');

    db.exec(`
        CREATE TABLE IF NOT EXISTS messages (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            room       TEXT NOT NULL,
            name       TEXT NOT NULL,
            text       TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_messages_room_id ON messages (room, id);
    `);

    
    insertMessage = db.prepare(
        'INSERT INTO messages (room, name, text, created_at) VALUES (?, ?, ?, ?)'
    );

    // Last N messages of one room, returned oldest first
    selectRecent = db.prepare(`
        SELECT id, room, name, text, created_at FROM (
            SELECT id, room, name, text, created_at
            FROM messages
            WHERE room = ?
            ORDER BY id DESC
            LIMIT ?
        ) ORDER BY id ASC
    `);

    console.log(`Database ready: ${DB_FILE}`);
} catch (err) {
    console.error('Could not open the database:', err.message);
    process.exit(1);
}

process.on('exit', () => {
    try {
        db.close();
    } catch (err) {
        // already closed
    }
});
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

function saveMessage(room, name, text, createdAt) {
    const info = insertMessage.run(room, name, text, createdAt);
    return Number(info.lastInsertRowid);
}

function getRecentMessages(room) {
    return selectRecent.all(room, HISTORY_LIMIT).map((row) => ({
        id: row.id,
        room: row.room,
        username: row.name,
        message: row.text,
        time: row.created_at
    }));
}

// ---------- Server ----------

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    maxHttpBufferSize: 1e5 // refuse huge payloads (100 KB)
});

app.use(express.static(path.join(__dirname, 'public')));

// ---------- Helpers ----------

function clean(value, maxLength) {
    if (typeof value !== 'string') return '';
    return value.trim().slice(0, maxLength);
}

function isValidRoom(room) {
    return typeof room === 'string' && ROOMS.includes(room);
}

function notice(room, text) {
    return { room, text, time: new Date().toISOString() };
}

// Only the sender gets this
function sendError(socket, text) {
    socket.emit('error message', text);
}

// Checks one incoming chat message; returns { error } or { room, text }
function validateMessage(socket, payload) {
    if (!payload || typeof payload !== 'object') {
        return { error: 'Invalid message.' };
    }

    const { room, text } = payload;

    if (!isValidRoom(room)) {
        return { error: 'That room does not exist.' };
    }
    // if (!socket.rooms.has(room)) {
    //     return { error:'Join that room before sending a message.'};
    // }
    if (typeof text !== 'string') {
        return { error: 'Message must be text.' };
    }

    const trimmed = text.trim();

    if (trimmed.length === 0) {
        return { error: 'Message cannot be empty.' };
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
        return { error: `Message is too long (maximum ${MAX_MESSAGE_LENGTH} characters).` };
    }

    return { room, text: trimmed };
}

function getUsersInRoom(room) {
    const users = [];
    const socketIds = io.sockets.adapter.rooms.get(room);
    if (!socketIds) return users;

    for (const id of socketIds) {
        const s = io.sockets.sockets.get(id);
        if (s && s.data.username) {
            users.push({ id: s.id, username: s.data.username });
        }
    }
    return users;
}

function broadcastUsers(room) {
    io.to(room).emit('users', { room, users: getUsersInRoom(room) });
}

// Sends the last messages of a room to one user only
function sendHistory(socket, room) {
    let messages = [];
    try {
        messages = getRecentMessages(room);
    } catch (err) {
        console.error('history error:', err);
        sendError(socket, 'Could not load earlier messages.');
    }
    socket.emit('history', { room, messages });
}

// ---------- Socket events ----------

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Step 1: the user picks a nickname
    socket.on('join', (nickname) => {
        try {
            const username = clean(nickname, MAX_NAME_LENGTH);
            if (!username) {
                return sendError(socket, 'Please enter a nickname.');
            }

            if (!socket.data.username) {
                socket.data.username = username;
                console.log(`${username} joined (${socket.id})`);
            }
        } catch (err) {
            console.error('join error:', err);
        }
    });

    // Step 2: the user picks a room (and leaves the previous one)
    socket.on('join room', (room) => {
        try {
            const username = socket.data.username;
            if (!username) {
                return sendError(socket, 'Enter a nickname before joining a room.');
            }
            if (!isValidRoom(room)) {
                return sendError(socket, 'That room does not exist.');
            }

            const previous = socket.data.room;

            // Same room again: just send the history again
            if (previous === room) {
                sendHistory(socket, room);
                socket.emit('users', { room, users: getUsersInRoom(room) });
                return;
            }

            if (previous) {
                socket.leave(previous);
                io.to(previous).emit('typing', {
                    room: previous, id: socket.id, username, isTyping: false
                });
                io.to(previous).emit('notice', notice(previous, `${username} left the room`));
                broadcastUsers(previous);
            }

            socket.join(room);
            socket.data.room = room;

            sendHistory(socket, room);
            socket.to(room).emit('notice', notice(room, `${username} joined the room`));
            broadcastUsers(room);
        } catch (err) {
            console.error('join room error:', err);
        }
    });

    // Someone starts or stops typing; only the others in the same room are told
    socket.on('typing', (isTyping) => {
        try {
            const username = socket.data.username;
            const room = socket.data.room;
            if (!username || !room) return;

            socket.to(room).emit('typing', {
                room, id: socket.id, username, isTyping: Boolean(isTyping)
            });
        } catch (err) {
            console.error('typing error:', err);
        }
    });

    // A chat message: { room, text }
    socket.on('chat message', (payload) => {
        try {
            const username = socket.data.username;
            if (!username) {
                return sendError(socket, 'Enter a nickname first.');
            }

            const result = validateMessage(socket, payload);
            if (result.error) {
                return sendError(socket, result.error);
            }

            const { room, text } = result;
            const createdAt = new Date().toISOString();

            let id;
            try {
                id = saveMessage(room, username, text, createdAt);
            } catch (dbError) {
                console.error('database error:', dbError);
                return sendError(socket, 'Could not save your message. Please try again.');
            }

            io.to(room).emit('message', {
                id,
                room,
                senderId: socket.id,
                username,
                message: text,
                time: createdAt
            });

            // Sending a message means the user stopped typing
            socket.to(room).emit('typing', {
                room, id: socket.id, username, isTyping: false
            });
        } catch (err) {
            console.error('message error:', err);
            sendError(socket, 'Something went wrong. Please try again.');
        }
    });

    // Closing a tab only removes that one socket; nothing else is affected
    socket.on('disconnect', () => {
        try {
            const { username, room } = socket.data;
            console.log(`User disconnected: ${socket.id}${username ? ` (${username})` : ''}`);

            if (username && room) {
                io.to(room).emit('typing', { room, id: socket.id, username, isTyping: false });
                io.to(room).emit('notice', notice(room, `${username} left the room`));
                broadcastUsers(room);
            }
        } catch (err) {
            console.error('disconnect error:', err);
        }
    });

    socket.on('error', (err) => {
        console.error('socket error:', err);
    });
});

const PORT = process.env.PORT;
server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
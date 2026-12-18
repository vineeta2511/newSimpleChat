ChatPulses Application

A real-time chat app built with Node.js, Express and Socket.IO. Open it in several tabs or browsers, pick a nickname, and messages appear instantly everywhere without refreshing. Messages are stored in memory, so they reset when the server restarts.

Features
Instant delivery to every open tab using Socket.IO
Nickname shown on every message
Your messages appear on the right, everyone else's on the left
Join and leave notices for other users
Online users list that updates live, with "(you)" next to your own name
New users see earlier messages when they join
Closing a tab never crashes the server
Connection status and automatic reconnect

***Tech Stack***
*Backend*: Node.js, Express, Socket.IO, dotenv
*Frontend*: HTML, CSS, vanilla JavaScript
Project Structure
.
├── server.js          # Express + Socket.IO server
├── package.json
├── .env.example       # Copy to .env to change the port
├── .gitignore
└── public/
    ├── index.html
    ├── script.js
    └── style.css
Getting Started
Clone the repo and install dependencies:
bash

npm install
(Optional) Create a .env file to change the port:
PORT=4000
Start the server:
bash
npm start

For auto-restart while editing, use npm run dev.

Open http://localhost:4000 in two or more tabs, enter different nicknames, and start chatting.


```
Notes
```
The server trims and limits nicknames (20 characters) and messages (1000 characters), and keeps the last 200 messages.
"Your" messages are matched by socket ID, so after a page reload your older messages appear on the left because you are a new connection.


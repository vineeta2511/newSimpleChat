# Simple Chat Application

A minimal chat app built with Node.js and Express. Users enter a name and a message, and all messages are shown in a shared list. Messages are stored in memory, so they reset when the server restarts.

## Features

- Send a message with a username
- View all messages with timestamps
- REST API with `GET` and `POST` on `/messages`
- Input validation on both client and server

## Tech Stack

- **Backend:** Node.js, Express, dotenv
- **Frontend:** HTML, CSS, vanilla JavaScript

## Project Structure

.
├── server.js
├── .env              
├── package.json
└── public/
    ├── index.html
    ├── script.js
    └── style.css

> `express.static('public')` serves the frontend, so `index.html`, `script.js` and `style.css` must be inside the `public` folder.
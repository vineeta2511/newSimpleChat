# ChatPulses

A real-time chat app built with Node.js, Express, Socket.IO and SQLite. Pick a nickname, join one of three rooms, and chat instantly across tabs and browsers. Messages are saved in a SQLite database, so the history is still there after the server restarts.

## Features

- **Rooms:** three fixed rooms (General, Study, Random). Messages, typing indicators and the online list stay inside their own room.
- **Instant messages** with Socket.IO, no page refresh needed.
- **Saved history:** every message is stored in SQLite. Switching to a room shows its last 50 messages.
- **Nicknames:** shown on every message. Your messages appear on the right, everyone else's on the left.
- **Live extras:** join and leave notices, an online users list and a "Ravi is typing..." indicator.
- **Validation:** the server checks every event. A bad message is rejected and only the sender sees the error.
- **Compact layout:** the app fits the window. Room buttons stay at the top and only the message list scrolls.
- **Safe by design:** SQL queries use `?` placeholders, and closing a tab never crashes the server.

## Tech Stack

- **Backend:** Node.js, Express, Socket.IO, better-sqlite3, dotenv
- **Frontend:** HTML, CSS and vanilla JavaScript (no build step)

## Requirements

- Node.js 22 or newer (check with `node -v`)
- npm (comes with Node.js)

## Getting Started

1. Get the code and install the packages:

   ```bash
   git clone <your-repo-url>
   cd <your-repo-folder>
   npm install
   ```

2. (Optional) Create a `.env` file to change the settings:

   ```
   PORT=3000
   DB_PATH=./chat.db
   ```

3. Start the server:

   ```bash
   npm start
   ```

   While editing the code, use `npm run dev` instead. It restarts the server automatically when a file changes.

4. Open <http://localhost:4000> in two or more tabs. Use a different nickname in each tab and try the rooms.

You should see these lines in the terminal when the server starts:

```
Database ready: /path/to/your/project/chat.db
Server running at http://localhost:4000
```

## Settings

| Variable  | Default   | What it does                                                                                       |
| --------- | --------- | -------------------------------------------------------------------------------------------------- |
| `PORT`    | `4000`    | The port the app runs on.                                                                          |
| `DB_PATH` | `chat.db` | Where the database file is stored. A relative path is counted from the project folder. Missing folders in the path are created for you. |

SQLite is a file, not a separate server, so the database has no port, user or password.

## Project Structure

```
.
├── server.js          # Express + Socket.IO server and all SQLite code
├── package.json
├── package-lock.json
├── .npmrc             # Makes npm skip install scripts (see Troubleshooting)
├── .env.example       # Copy to .env to change the port or database path
├── .gitignore         # Ignores node_modules, .env and the .db files
├── chat.db            # Created on the first start (not committed)
└── public/
    ├── index.html
    ├── script.js
    └── style.css
```

## Database

One table, created automatically on the first start:

```sql
CREATE TABLE messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    room       TEXT NOT NULL,
    name       TEXT NOT NULL,
    text       TEXT NOT NULL,
    created_at TEXT NOT NULL
);
```

The database runs in WAL mode, so you will also see `chat.db-wal` and `chat.db-shm` files next to `chat.db`. This is normal. To clear all history, stop the server and delete all three files.

Every query that uses user data goes through `?` placeholders (prepared statements), so message text is never added to an SQL string.

## Validation

The server checks every incoming event. If something is wrong, only the sender receives an `error message` event.

| Rule                                    | Error shown to the sender                     |
| --------------------------------------- | --------------------------------------------- |
| Payload must be `{ room, text }`        | Invalid message.                              |
| Room must be General, Study or Random   | That room does not exist.                     |
| Text must be a string                   | Message must be text.                         |
| Text cannot be empty (after trimming)   | Message cannot be empty.                      |
| Text can be at most 500 characters      | Message is too long (maximum 500 characters). |
| A nickname is required to send          | Enter a nickname first.                       |

Nicknames are trimmed and limited to 20 characters. Database calls are wrapped in `try`/`catch`, so a database problem shows an error to the user instead of crashing the server.

If someone sends a message to the room shown on their screen but the server has not put them in it yet (for example right after a reconnect or a server restart), the server moves them into that room and delivers the message instead of showing an error.

## Socket Events

| Event           | Direction          | Payload                                           | Purpose                                      |
| --------------- | ------------------ | ------------------------------------------------- | -------------------------------------------- |
| `join`          | client → server    | nickname (string)                                 | Set the nickname                             |
| `join room`     | client → server    | room name (string)                                | Join a room and leave the previous one       |
| `history`       | server → client    | `{ room, messages }`                              | Last 50 messages, sent to the joiner only    |
| `chat message`  | client → server    | `{ room, text }`                                  | Send a message                               |
| `message`       | server → room      | `{ id, room, senderId, username, message, time }` | New message for everyone in the room         |
| `notice`        | server → room      | `{ room, text, time }`                            | Join and leave notices                       |
| `users`         | server → room      | `{ room, users: [{ id, username }] }`             | Who is in the room                           |
| `typing`        | client → server    | `true` or `false`                                 | This user started or stopped typing          |
| `typing`        | server → room      | `{ room, id, username, isTyping }`                | Someone else started or stopped typing       |
| `error message` | server → sender    | message (string)                                  | A rejected message or event                  |

## Troubleshooting

| Problem                                                    | Fix                                                                                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `Cannot find module 'better-sqlite3'`                      | Run `npm install` in the project folder.                                                                                  |
| `npm install` tries to compile and fails (`node-gyp`)      | Keep the `.npmrc` file. It tells npm to skip install scripts, because `better-sqlite3` already ships ready-made binaries. |
| The server will not start or `better-sqlite3` will not load | Check that `node -v` is 22 or newer.                                                                                      |
| `Could not open the database (...)`                        | Check `DB_PATH` in `.env`. Remove the line to use the default `chat.db`.                                                  |
| `EADDRINUSE` (port already in use)                         | Stop the other server, or set a different `PORT` in `.env`.                                                               |
| Status shows "Disconnected" or Send is disabled            | Make sure the server is running, then hard refresh the page with `Ctrl + Shift + R`.                                      |
| The page looks old or a new feature is missing             | Hard refresh with `Ctrl + Shift + R` so the browser loads the new `script.js` and `style.css`.                            |

## Notes

- Your own saved messages are matched by nickname, so two people using the same nickname both see those messages on the right after a page reload.
- There are no accounts or passwords. Nicknames are not unique and anyone can use any nickname.
- The three rooms are fixed. To add a room, add its name to `ROOMS` in `server.js` and a button for it in `public/index.html`.
- The typing indicator turns off 1.5 seconds after the last keystroke, when the message is sent, or when the user leaves.
- Do not commit `.env` or `*.db` files. They are already in `.gitignore`.
- If you add a package that needs install scripts, remove the `ignore-scripts=true` line from `.npmrc`.

## Ideas for Next Steps

- Unique nicknames or simple login
- Rooms that users can create
- Message search
- Deploying to a host with a persistent disk (the SQLite file must be kept between restarts)
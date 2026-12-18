const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const dotenv = require("dotenv");

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const MAX_HISTORY = 200;
const MAX_NAME_LENGTH = 20;
const MAX_MESSAGE_LENGTH = 1000;

let messages = [];

//app.use(express.json());
app.use(express.static("public"));

function clean(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function notice(text) {
  return { text, time: new Date().toISOString() };
}

io.on("connection", (socket) => {
  console.log(`User Connected : ${socket.id}`);

  socket.on("join", (nickname) => {
    try {
      const username = clean(nickname, MAX_NAME_LENGTH);
      if (!username) return;

      const firstJoin = !socket.data.username;
      if (firstJoin) {
        socket.data.username = username;
        console.log(`${username} joined (${socket.id})`);
      }
      socket.emit("history", messages);

      if (firstJoin) {
        socket.broadcast.emit("notice", notice(`${username} joined the chat`));
      }
    } catch (error) {
      console.error("join error:", error);
    }
  });

  socket.on("chat message", (text) => {
    try {
      const username = socket.data.username;
      const message = clean(text, MAX_MESSAGE_LENGTH);
      if (!username || !message) return;

      const newMessage = {
        id: Date.now() + "-" + socket.id,
        senderId: socket.id,
        username,
        message,
        time: new Date().toISOString(),
      };
      messages.push(newMessage);
      if (messages.length > MAX_HISTORY) {
        messages.shift();
      }  

      io.emit("message", newMessage);
    } catch (error) {
      console.error("message error:", error);
    }
  });

  socket.on("disconnect", () => {
    try {
      const username = socket.data.username;
      console.log(
        `User disconnected : ${socket.id}${username ? `(${username})` : " "}`,
      );
      if (username) {
        socket.broadcast.emit("notice", notice(`${username} left the chat`));
      }
    } catch (error) {
      console.error("disconnect error:", error);
    }
  });

  socket.on("error", (err) => {
    console.error("socket error:", err);
  });
});

let PORT = process.env.PORT;
server.listen(PORT, () => {
  console.log(`Server  is running at http://localhost:${PORT}`);
});

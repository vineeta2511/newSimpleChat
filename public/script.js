const socket = io();

const joinForm = document.getElementById("join-form");
const usernameInput = document.getElementById("username");
const chat = document.getElementById("chat");
const statusE1 = document.getElementById("status");
const messagesDiv = document.getElementById("messages");
const messageForm = document.getElementById("message-form");
const messageInput = document.getElementById("message");
const roomTabs = document.querySelectorAll(".room-tab");
const usersDiv = document.getElementById("users");
const typingDiv = document.getElementById("typing");
const errorDiv = document.getElementById("error");
const counterDiv = document.getElementById("counter");
const sendButton = document.getElementById("send-button");

const TYPING_TIMEOUT = 1500;
const ERROR_TIMEOUT = 5000;
const MAX_MESSAGE_LENGTH = 500;

let nickname = null;
let currentRoom = "General";
let iAmTyping = false;
let typingTimer = null;
let errorTimer = null;

const typingUsers = new Map();

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function scrollToBottom() {
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

function addMessage(msg) {
  const isMine = msg.senderId
    ? msg.senderId === socket.id
    : msg.username === nickname;

  const row = document.createElement("div");
  row.className = "message-row " + (isMine ? "mine" : "theirs");

  const bubble = document.createElement("div");
  bubble.className = "message";

  const name = document.createElement("strong");
  name.textContent = msg.username;

  const text = document.createElement("p");
  text.textContent = msg.message;

  const time = document.createElement("small");
  time.textContent = formatTime(msg.time);

  bubble.append(name, text, time);
  row.appendChild(bubble);
  messagesDiv.appendChild(row);
  scrollToBottom();
}

function addNotice(notice) {
  const div = document.createElement("div");
  div.className = "notice";
  div.textContent = notice.text + " . " + formatTime(notice.time);
  messagesDiv.appendChild(div);
  scrollToBottom();
}

function setConnected(connected) {
  statusE1.textContent = connected
    ? "Connected"
    : "Disconnected.  Trying to reconnect...";

  statusE1.classList.toggle("offline", !connected);
  sendButton.disabled = !connected;
}

function setActiveRoom(room) {
  roomTabs.forEach((tab) => {
    const active = tab.dataset.room === room;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
}

function showError(text) {
  errorDiv.textContent = text;
  clearTimeout(errorTimer);
  errorTimer = setTimeout(clearError, ERROR_TIMEOUT);
}
function clearError() {
  errorDiv.textContent = "";
  clearTimeout(errorTimer);
}

function updateCounter() {
  const length = messageInput.value.trim().length;
  counterDiv.textContent = length + " / " + MAX_MESSAGE_LENGTH;
  counterDiv.classList.toggle("over", length > MAX_MESSAGE_LENGTH);
}

function renderUsers(users) {
  usersDiv.replaceChildren();

  const label = document.createElement("span");
  label.className = "users-label";
  label.textContent = " In " + currentRoom + " ( " + users.length + "): ";
  usersDiv.appendChild(label);

  users.forEach((user) => {
    const chip = document.createElement("span");
    chip.className = "user-chip" + (user.id === socket.id ? " me " : "");
    chip.textContent = user.username + (user.id === socket.id ? " (you) " : "");

    usersDiv.appendChild(chip);
  });
}

function renderTyping() {
  const names = [...typingUsers.values()];

  if (names.length === 0) {
    typingDiv.textContent = "";
  } else if (names.length === 1) {
    typingDiv.textContent = names[0] + " is typing ...";
  } else if (names.length === 2) {
    typingDiv.textContent = names[0] + " and " + names[1] + "are typing ...";
  } else {
    typingDiv.textContent = "Several people are typing...";
  }
}

function stopTyping() {
  clearTimeout(typingTimer);
  if (iAmTyping) {
    iAmTyping = false;
    socket.emit("typing", false);
  }
}

function enterChat() {
  socket.emit("join", nickname);
  socket.emit("join room", currentRoom);
}

function switchRoom(room) {
  if (room === currentRoom || !socket.connected) return;

  stopTyping();
  currentRoom = room;
  setActiveRoom(room);

  typingUsers.clear();
  renderTyping();
  usersDiv.replaceChildren();
  messagesDiv.replaceChildren();
  clearError();

  socket.emit("join room", room);
  messageInput.focus();
}

joinForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const value = usernameInput.value.trim();
  if (!value) return;
  nickname = value;
  joinForm.hidden = true;
  chat.hidden = false;

  if (socket.connected) {
    socket.emit("join", nickname);
  }
  messageInput.focus();
});

roomTabs.forEach((tab) => {
  tab.addEventListener("click", () => switchRoom(tab.dataset.room));
});

socket.on("connect", () => {
  setConnected(true);
  if (nickname) {
    socket.emit("join", nickname);
  }
});
socket.on("disconnect", () => {
  setConnected(false);
  typingUsers.clear();
  renderTyping();
  iAmTyping = false;
  clearTimeout(typingTimer);
});

socket.on("history", (data) => {
  if (!data || data.room !== currentRoom) return;
  messagesDiv.replaceChildren();
  data.message.forEach(addMessage);
});

socket.on("message", (msg) => {
  if (msg.room !== currentRoom) return;
  addMessage(msg);

  if (msg.senderId === socket.id) {
    messageInput.value = "";
    updateCounter();
    clearError();
  }
});

socket.on("notice", (notice) => {
  if (notice.room !== currentRoom) return;
  addNotice(notice);
});

socket.on("users", (data) => {
  if (data.room !== currentRoom) return;
  renderTyping(data.users);
});

socket.on("typing", (data) => {
  if (data.room !== currentRoom) return;

  if (data.isTyping) {
    typingUsers.set(data.id, data.username);
  } else {
    typingUsers.delete(data.id);
  }
  renderTyping();
});

socket.on("error message", showError);

messageForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!socket.connected) return;

  stopTyping();

  socket.emit("chat message", { room: currentRoom, text: messageInput.value });
});

messageInput.addEventListener("input", () => {
  updateCounter();
  clearError();

  if (!socket.connected) return;

  if (messageInput.value.trim() === "") {
    stopTyping();
    return;
  }

  if (!iAmTyping) {
    iAmTyping = true;
    socket.emit("typing", true);
  }

  clearTimeout(typingTimer);
  typingTimer = setTimeout(stopTyping, TYPING_TIMEOUT);
});

messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    messageForm.requestSubmit();
  }
});

setConnected(socket.connected);

// async function loadMessages() {

//     const response = await fetch('/messages');
//     const messages = await response.json();

//     const messagesDiv = document.getElementById('messages');

//     messagesDiv.replaceChildren();

//     messages.forEach((msg) => {

//         const div = document.createElement('div');
//         div.className = 'message';

//         const username = document.createElement('strong');
//         username.textContent = msg.username;
//         const messageText = document.createElement('p');
//         messageText.textContent = msg.message;

//         const time = document.createElement('small');
//         time.textContent = new Date(msg.time).toLocaleTimeString();
//         div.appendChild(username);
//         div.appendChild(messageText);
//         div.appendChild(time);

//         messagesDiv.appendChild(div);
//     });
// }

// async function sendMessage() {

//     const username = document.getElementById('username').value.trim();
//     const message = document.getElementById('message').value.trim();

//     if (!username || !message) {
//         console.error('Username and message are required');
//         alert('Please enter your name and message');
//         return;
//     }

//     const response = await fetch('/messages', {

//         method: 'POST',

//         headers: {
//             'Content-Type': 'application/json'
//         },

//         body: JSON.stringify({
//             username: username,
//             message: message
//         })
//     });

//     if (response.ok) {

//         document.getElementById('message').value = '';
//         await loadMessages();

//     }

//     else {
//         const result = await response.json();
//         console.error('Unable to send message:', result.error);
//     };
// }

// loadMessages();

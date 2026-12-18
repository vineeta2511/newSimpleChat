const socket = io();

const joinForm = document.getElementById("join-form");
const usernameInput = document.getElementById("username");
const chat = document.getElementById("chat");
const statusE1 = document.getElementById("status");
const messagesDiv = document.getElementById("messages");
const messageForm = document.getElementById("message-form");
const messageInput = document.getElementById("message");
const sendButton = document.getElementById("send-button");

let nickname = null;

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
  const isMine = msg.senderId === socket.id;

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
socket.on("connect", () => {
  setConnected(true);
  if (nickname) {
    socket.emit("join", nickname);
  }
});
socket.on("disconnect", () => {
  setConnected(false);
});

socket.on("history", (message) => {
  messagesDiv.replaceChildren();
  message.forEach(addMessage);
});

socket.on("message", addMessage);

socket.on("notice", addNotice);

messageForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = messageInput.value.trim();
  if (!text || !socket.connected) return;
  socket.emit("chat message", text);
  messageInput.value = "";
  messageInput.focus();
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

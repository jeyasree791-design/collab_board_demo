import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
app.use(cors());

const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3001;

// Lists of cool adjectives and animals to generate a unique username
const ADJECTIVES = ['Alpha', 'Retro', 'Cosmic', 'Sleek', 'Hyper', 'Neon', 'Golden', 'Pixel', 'Quantum', 'Turbo', 'Dynamic', 'Shadow'];
const ANIMALS = ['Dolphin', 'Panther', 'Fox', 'Hawk', 'Koala', 'Panda', 'Tiger', 'Eagle', 'Gecko', 'Owl', 'Lynx', 'Octopus'];
const COLORS = [
  '#FF6B6B', '#4D96FF', '#6BCB77', '#FFD93D', '#9B5DE5', 
  '#F15BB5', '#00F5D4', '#00BBF9', '#EE9B00', '#CA6702'
];

// Initial in-memory mock data
let notes = [
  { id: 'note-1', x: 80, y: 100, text: '💡 Welcome to CoSync! Double-click to edit, drag me around, or change my color below.', color: '#FFB7B2', isLockedBy: null, lockedByName: null },
  { id: 'note-2', x: 420, y: 130, text: '🚀 Tip: Open a second browser tab side-by-side to watch real-time synchronizations, lock states, and cursor paths!', color: '#FFDAC1', isLockedBy: null, lockedByName: null },
  { id: 'note-3', x: 180, y: 350, text: '🔒 Conflict Resolution Note: While a user is actively editing a note, other clients cannot modify it, preventing typing collision conflicts.', color: '#E2F0CB', isLockedBy: null, lockedByName: null }
];

let poll = {
  question: 'What is your preferred real-time communication protocol for local demos?',
  options: [
    { id: 'opt-1', text: 'WebSockets (Socket.IO)', votes: 5 },
    { id: 'opt-2', text: 'Server-Sent Events (SSE)', votes: 3 },
    { id: 'opt-3', text: 'Raw WebSockets (ws)', votes: 1 },
    { id: 'opt-4', text: 'HTTP Long Polling', votes: 0 }
  ]
};

const activeUsers = new Map();

io.on('connection', (socket) => {
  // Generate random user profile
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const anim = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  const username = `${adj} ${anim}`;
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];

  const user = {
    id: socket.id,
    username,
    color,
    cursor: { x: 0, y: 0 }
  };

  activeUsers.set(socket.id, user);

  // Send current state to the newly connected client
  socket.emit('init', {
    currentUser: user,
    users: Array.from(activeUsers.values()),
    notes,
    poll
  });

  // Notify other clients about the new user
  socket.broadcast.emit('user:joined', user);

  // Cursor movements
  socket.on('cursor:move', (cursor) => {
    const u = activeUsers.get(socket.id);
    if (u) {
      u.cursor = cursor;
      socket.broadcast.emit('cursor:update', { id: socket.id, cursor });
    }
  });

  // Note actions
  socket.on('note:create', (newNote) => {
    notes.push(newNote);
    io.emit('note:created', newNote);
  });

  socket.on('note:update-pos', ({ id, x, y }) => {
    const note = notes.find(n => n.id === id);
    if (note) {
      note.x = x;
      note.y = y;
      socket.broadcast.emit('note:updated-pos', { id, x, y });
    }
  });

  socket.on('note:update-color', ({ id, color }) => {
    const note = notes.find(n => n.id === id);
    if (note) {
      note.color = color;
      io.emit('note:updated-color', { id, color });
    }
  });

  socket.on('note:edit-start', (id) => {
    const note = notes.find(n => n.id === id);
    if (note && !note.isLockedBy) {
      note.isLockedBy = socket.id;
      note.lockedByName = user.username;
      io.emit('note:locked', { id, lockedBy: socket.id, lockedByName: user.username });
    }
  });

  socket.on('note:edit-end', ({ id, text }) => {
    const note = notes.find(n => n.id === id);
    if (note && note.isLockedBy === socket.id) {
      note.isLockedBy = null;
      note.lockedByName = null;
      note.text = text;
      io.emit('note:unlocked', { id, text });
    }
  });

  socket.on('note:delete', (id) => {
    notes = notes.filter(n => n.id !== id);
    io.emit('note:deleted', id);
  });

  // Poll actions
  socket.on('poll:vote', (optionId) => {
    const option = poll.options.find(o => o.id === optionId);
    if (option) {
      option.votes += 1;
      io.emit('poll:updated', poll);
    }
  });

  socket.on('poll:add-option', (text) => {
    const id = `opt-${Date.now()}`;
    poll.options.push({ id, text, votes: 0 });
    io.emit('poll:updated', poll);
  });

  socket.on('poll:reset', () => {
    poll.options.forEach(o => o.votes = 0);
    io.emit('poll:updated', poll);
  });

  // Handle client disconnect
  socket.on('disconnect', () => {
    activeUsers.delete(socket.id);
    io.emit('user:left', socket.id);

    // Release any note locks held by this user
    notes.forEach(note => {
      if (note.isLockedBy === socket.id) {
        note.isLockedBy = null;
        note.lockedByName = null;
        io.emit('note:unlocked', { id: note.id, text: note.text });
      }
    });
  });
});

app.get('/health', (req, res) => {
  res.send({ status: 'healthy', clients: activeUsers.size });
});

server.listen(PORT, () => {
  console.log(`\n==================================================`);
  console.log(`⚡ CoSync backend server active on port ${PORT}`);
  console.log(`==================================================\n`);
});

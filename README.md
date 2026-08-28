# CoSync ⚡ Real-Time Collaborative Workspace Demo

CoSync is a high-performance, visually stunning, real-time collaborative workspace demo built for club review submissions. It features an interactive **Sticky Notes Canvas Board** and a **Live Decision Poll** complete with real-time cursor tracking, optimistic UI updates, and conflict resolution mechanisms.

Designed with premium, modern dark-mode aesthetics, glassmorphic panels, and smooth micro-animations, the app is engineered to demonstrate client-server synchronization concepts.

---

## 🚀 Quick Start (Local Run)

Ensure you have **Node.js (v18+)** installed.

### 1. Installation
Run the automated installation script from the root folder. This installs dependencies for the root orchestrator, Express backend, and React frontend:
```bash
npm run setup
```

### 2. Launch App
Start the frontend and backend servers concurrently using a single command:
```bash
npm run dev
```

* **Frontend Dev Server**: [http://localhost:5173](http://localhost:5173)
* **Backend Socket Server**: [http://localhost:3001](http://localhost:3001)

### 3. Verify Collaboration (Single Monitor)
Once the page loads, click the **"Split Screen Demo"** button in the top navbar. 
This splits your browser view in half and loads an independent collaborative instance in a side-by-side iframe. The server will auto-assign both sessions distinct, colorful usernames (e.g., *Sleek Dolphin* and *Cosmic Fox*) allowing you to test:
* Live cursor trails tracking mouse movements between panes.
* Note creation, color edits, and physics-like drag synchronization.
* **Typing locks** preventing simultaneous text modifications.
* Instant poll voting graphs.

Alternatively, you can open two separate browser windows next to each other at [http://localhost:5173](http://localhost:5173).

---

## 🛠️ Architecture & Technology Stack

### Frontend (React + TypeScript + Vite)
* **Design System**: Responsive glassmorphic panels and custom styled scrollbars. Styled completely via **custom-tailored Vanilla CSS Variables** for lightweight performance and precise layout transitions.
* **Icons**: Built using [Lucide React](https://lucide.dev/).
* **Optimistic UI**: Mouse-drag coordinate movements update the React state instantly (optimistic layout) and throttle WebSocket emits to the server at **25 frames per second (~40ms)** to ensure fluid performance.
* **Canvas Coordinates**: Cursors and board layouts track positions as **relative percentages (xRatio / yRatio)** of the workspace bounding box. This guarantees cursor lines align exactly on the screen, even if the clients have different screen sizes or browser aspect ratios (e.g., main window vs. iframe).

### Backend (Node.js + Express + Socket.IO)
* **WebSockets**: Integrated using [Socket.IO](https://socket.io/) to handle packet serializations, reconnection triggers, and CORS validations.
* **State Cache**: Keeps active state elements in-memory (`Map` of users, `Array` of notes, object for `poll`). It serves as the single source of truth, synchronizing new clients on load via the `'init'` event.
* **Automated Cleanup**: Cleans up cursor pointers, active user lists, and releases locks if a user drops connection or closes their window.

---

## 🔒 Conflict Resolution Design

To solve data-collision conflicts when multiple clients attempt to modify the same element simultaneously, CoSync uses a two-pronged strategy:

1. **Visual Note Locking (Collaborative Text Editing)**
   * **Mechanism**: When a client double-clicks a sticky note to edit its text, the frontend emits a `note:edit-start` event.
   * **Lock Reservation**: The server marks this note as locked by the editor's socket ID (`isLockedBy = socket.id`).
   * **Broadcast Blocking**: The server broadcasts this lock to all other clients. The UI renders a dashed warning border and a flashing badge saying `"Lock: [User Name]"` and disables clicking, dragging, or editing.
   * **Unlock**: Once the editing client clicks away, hits `Escape`, or presses `Ctrl+Enter`, the frontend sends `note:edit-end` with the text. The server clears the lock and updates the board.
   * **Deadlock Prevention**: If a client crashes or loses network connection while holding a lock, the server's `disconnect` handler automatically catches the event, releases the note lock, and broadcasts the unlock state to other clients.

2. **Last-Write-Wins (LWW) via Server-Sequence (Color Swapping & Positioning)**
   * **Mechanism**: For moving notes or changing note colors, the application uses **Last-Write-Wins (LWW)**.
   * **Resolution**: The server handles requests sequentially in the order of packet arrival. The last update received and processed by the server overwrites previous states, which is broadcast to all other listeners. Because the dragging client updates its UI optimistically and ignores its own server echos, interaction remains smooth.

---

## 📦 Deployment Guidelines

To deploy this project to hosting providers like Render, Heroku, or railway as a **single, unified service** (avoiding double hosting setups):

1. **Compile the Frontend**: Build the production bundle of the React app:
   ```bash
   npm run build --prefix frontend
   ```
2. **Configure Express to Serve Static Assets**: Update the backend server (`server.js`) to serve the built static bundle by importing path helpers and using:
   ```javascript
   import path from 'path';
   import { fileURLToPath } from 'url';
   
   const __dirname = path.dirname(fileURLToPath(import.meta.url));
   app.use(express.static(path.join(__dirname, '../frontend/dist')));
   
   // SPA Wildcard Route fallback
   app.get('*', (req, res) => {
     res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
   });
   ```
3. **Run Single Command**: Deploy with a single start script running `node backend/server.js` on the host, which will run both the Express backend and WebSocket layers on a single port (e.g. `PORT` environment variable), serving the beautiful React app on load.

---

## 📸 Preview Screenshot

![CoSync Workspace Dashboard Preview](./assets/screenshot.png)

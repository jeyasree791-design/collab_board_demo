import { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { FileText, BarChart3, LayoutGrid, Monitor } from 'lucide-react';
import { BoardTab } from './components/BoardTab';
import { PollTab } from './components/PollTab';
import { CursorOverlay } from './components/CursorOverlay';

interface Cursor {
  xRatio: number;
  yRatio: number;
}

interface User {
  id: string;
  username: string;
  color: string;
  cursor?: Cursor;
}

interface Note {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  isLockedBy: string | null;
  lockedByName: string | null;
}

interface PollOption {
  id: string;
  text: string;
  votes: number;
}

interface Poll {
  question: string;
  options: PollOption[];
}

const SOCKET_URL = import.meta.env.PROD
  ? window.location.origin
  : `${window.location.protocol}//${window.location.hostname}:3001`;

function App() {
  const [connected, setConnected] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [poll, setPoll] = useState<Poll | null>(null);
  
  const [activeTab, setActiveTab] = useState<'board' | 'poll'>('board');
  const [splitScreen, setSplitScreen] = useState(false);
  const [isIframe, setIsIframe] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Check URL query parameters to see if this is loaded inside an iframe demo
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('iframe') === 'true') {
      setIsIframe(true);
    }
  }, []);

  useEffect(() => {
    // Connect to WebSocket Server
    const socket = io(SOCKET_URL, {
      transports: ['websocket'],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });
    
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('init', ({ currentUser: userProfile, users: existingUsers, notes: initialNotes, poll: initialPoll }) => {
      setCurrentUser(userProfile);
      // Filter out ourselves from the collaborators list
      setUsers(existingUsers.filter((u: User) => u.id !== socket.id));
      setNotes(initialNotes);
      setPoll(initialPoll);
    });

    socket.on('user:joined', (newUser: User) => {
      setUsers((prev) => [...prev.filter((u) => u.id !== newUser.id), newUser]);
    });

    socket.on('user:left', (userId: string) => {
      setUsers((prev) => prev.filter((u) => u.id !== userId));
    });

    socket.on('cursor:update', ({ id, cursor }: { id: string; cursor: Cursor }) => {
      setUsers((prev) =>
        prev.map((u) => (u.id === id ? { ...u, cursor: cursor || undefined } : u))
      );
    });

    socket.on('note:created', (newNote: Note) => {
      setNotes((prev) => [...prev.filter((n) => n.id !== newNote.id), newNote]);
    });

    socket.on('note:updated-pos', ({ id, x, y }: { id: string; x: number; y: number }) => {
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, x, y } : n)));
    });

    socket.on('note:updated-color', ({ id, color }: { id: string; color: string }) => {
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, color } : n)));
    });

    socket.on('note:locked', ({ id, lockedBy, lockedByName }: { id: string; lockedBy: string; lockedByName: string }) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isLockedBy: lockedBy, lockedByName } : n))
      );
    });

    socket.on('note:unlocked', ({ id, text }: { id: string; text: string }) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isLockedBy: null, lockedByName: null, text } : n))
      );
    });

    socket.on('note:deleted', (id: string) => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
    });

    socket.on('poll:updated', (updatedPoll: Poll) => {
      setPoll(updatedPoll);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Update note coordinate locally for instant UI update (Optimistic UI)
  const handleUpdateNotePos = (id: string, x: number, y: number) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, x, y } : n)));
  };

  const toggleSplitScreen = () => {
    setSplitScreen((prev) => !prev);
  };

  return (
    <div className="app-container">
      {/* Top Navbar */}
      <nav className="navbar">
        <div className="logo-section">
          <div className="logo-icon">⚡</div>
          <span className="logo-text"><strong>CoSync</strong> // Live workspace</span>
          {connected ? (
            <span className="user-badge" style={{ borderColor: 'var(--success-color)' }}>
              <span className="user-dot" style={{ backgroundColor: 'var(--success-color)' }} />
              Connected
            </span>
          ) : (
            <span className="user-badge" style={{ borderColor: 'var(--danger-color)' }}>
              <span className="user-dot" style={{ backgroundColor: 'var(--danger-color)' }} />
              Disconnected
            </span>
          )}
        </div>

        {/* Middle Tab buttons */}
        <div className="controls-section">
          <div className="tab-buttons">
            <button
              className={`tab-btn ${activeTab === 'board' ? 'active' : ''}`}
              onClick={() => setActiveTab('board')}
            >
              <FileText size={16} /> Canvas Board
            </button>
            <button
              className={`tab-btn ${activeTab === 'poll' ? 'active' : ''}`}
              onClick={() => setActiveTab('poll')}
            >
              <BarChart3 size={16} /> Live Poll
            </button>
          </div>

          {/* Split Screen toggler for Demo Mode (hide inside iframe) */}
          {!isIframe && (
            <button
              className={`btn-glass ${splitScreen ? 'active' : ''}`}
              onClick={toggleSplitScreen}
              title="Demonstrate side-by-side real-time synchronization in a single window"
            >
              <Monitor size={16} /> Split Screen Demo
            </button>
          )}
        </div>

        {/* Collaborators profile circle indicators */}
        <div className="users-list">
          {currentUser && (
            <div
              className="user-avatar current-user"
              style={{ backgroundColor: currentUser.color }}
              title={`${currentUser.username} (You)`}
            >
              U
            </div>
          )}
          {users.map((u) => (
            <div
              key={u.id}
              className="user-avatar"
              style={{ backgroundColor: u.color }}
              title={u.username}
            >
              {u.username.substring(0, 1)}
            </div>
          ))}
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginLeft: '0.25rem' }}>
            {users.length + 1} online
          </span>
        </div>
      </nav>

      {/* Main workspace layout */}
      <main className="main-workspace">
        {/* Left Side Workspace (Our Client) */}
        <div className="workspace-content" ref={containerRef}>
          {activeTab === 'board' ? (
            <BoardTab
              socket={socketRef.current}
              notes={notes}
              currentUser={currentUser}
              onUpdateNotePos={handleUpdateNotePos}
            />
          ) : (
            <PollTab socket={socketRef.current} poll={poll} />
          )}

          {/* Cursors of other users */}
          <CursorOverlay
            socket={socketRef.current}
            users={users}
            containerRef={containerRef}
          />
        </div>

        {/* Right Side Workspace (Iframe Split for visual demo) */}
        {splitScreen && !isIframe && (
          <div className="split-pane">
            <div className="split-pane-header">
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                <LayoutGrid size={14} style={{ color: 'var(--accent-color)' }} />
                Demo Session B (Sync Viewer)
              </span>
              <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Connected via Iframe</span>
            </div>
            <iframe
              src={`${window.location.origin}/?iframe=true`}
              className="split-iframe-container"
              title="Collaborative Sync Session"
            />
          </div>
        )}
      </main>

      {/* Floating profile badge showing current client identity */}
      {currentUser && (
        <div className="user-profile-widget">
          <div
            className="user-dot"
            style={{
              backgroundColor: currentUser.color,
              boxShadow: `0 0 10px ${currentUser.color}`,
              width: '12px',
              height: '12px'
            }}
          />
          <div className="user-profile-details">
            <span className="user-profile-name">{currentUser.username}</span>
            <span className="user-profile-role">
              {isIframe ? 'Demo Session B' : 'Primary Session A'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

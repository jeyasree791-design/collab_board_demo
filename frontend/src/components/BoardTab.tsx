import React, { useState, useEffect, useRef } from 'react';
import { Socket } from 'socket.io-client';
import { Plus, Trash2, Lock, Check, X } from 'lucide-react';
import { NOTE_COLORS } from '../utils/colors';

interface Note {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  isLockedBy: string | null;
  lockedByName: string | null;
}

interface BoardTabProps {
  socket: Socket | null;
  notes: Note[];
  currentUser: { id: string; username: string; color: string } | null;
  onUpdateNotePos: (id: string, x: number, y: number) => void;
}

export const BoardTab: React.FC<BoardTabProps> = ({
  socket,
  notes,
  currentUser,
  onUpdateNotePos,
}) => {
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editText, setEditText] = useState<string>('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Focus textarea when editing starts
  useEffect(() => {
    if (editingNoteId && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [editingNoteId]);

  const handleAddNote = () => {
    if (!socket) return;
    const id = `note-${Date.now()}`;
    // Add note in a slightly random position near the top-center
    const x = 100 + Math.random() * 200;
    const y = 100 + Math.random() * 150;
    const newNote: Note = {
      id,
      x,
      y,
      text: 'Double-click to write something...',
      color: NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)].value,
      isLockedBy: null,
      lockedByName: null,
    };
    socket.emit('note:create', newNote);
  };

  const handleMouseDown = (e: React.MouseEvent, note: Note) => {
    // Prevent dragging if note is locked by someone else or actively being edited
    if (note.isLockedBy && note.isLockedBy !== currentUser?.id) return;
    if (editingNoteId === note.id) return;

    // Ignore drag if clicking interactive buttons or color selectors
    const target = e.target as HTMLElement;
    if (target.closest('.note-action-btn') || target.closest('.color-dot') || target.closest('textarea')) {
      return;
    }

    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const initialX = note.x;
    const initialY = note.y;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      let currentX = initialX + (moveEvent.clientX - startX);
      let currentY = initialY + (moveEvent.clientY - startY);

      // Bound checks inside the canvas board
      if (currentX < 0) currentX = 0;
      if (currentY < 0) currentY = 0;
      if (currentX > 2000) currentX = 2000; // Limit canvas virtual boundary
      if (currentY > 2000) currentY = 2000;

      // Optimistic Local UI update
      onUpdateNotePos(note.id, currentX, currentY);

      // Broadcast position change
      socket?.emit('note:update-pos', { id: note.id, x: currentX, y: currentY });
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const startEditing = (note: Note) => {
    if (note.isLockedBy && note.isLockedBy !== currentUser?.id) return;
    
    setEditingNoteId(note.id);
    setEditText(note.text);
    
    // Acquire typing lock on the server
    socket?.emit('note:edit-start', note.id);
  };

  const saveEdit = (noteId: string) => {
    if (!socket) return;
    // Release lock and upload final text
    socket.emit('note:edit-end', { id: noteId, text: editText.trim() || 'Empty note...' });
    setEditingNoteId(null);
  };

  const cancelEdit = (noteId: string) => {
    if (!socket) return;
    const originalText = notes.find((n) => n.id === noteId)?.text || '';
    // Release lock and revert text
    socket.emit('note:edit-end', { id: noteId, text: originalText });
    setEditingNoteId(null);
  };

  const handleDeleteNote = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const note = notes.find(n => n.id === id);
    if (note?.isLockedBy && note.isLockedBy !== currentUser?.id) return; // Prevent deleting notes locked by others
    socket?.emit('note:delete', id);
  };

  const handleColorChange = (id: string, color: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const note = notes.find(n => n.id === id);
    if (note?.isLockedBy && note.isLockedBy !== currentUser?.id) return;
    socket?.emit('note:update-color', { id, color });
  };

  return (
    <div className="canvas-board">
      <div className="board-toolbar">
        <button className="btn-primary" onClick={handleAddNote}>
          <Plus size={16} /> Add Sticky Note
        </button>
      </div>

      <div className="board-instructions">
        Double-click note to edit • Drag notes to organize • Syncs in real time
      </div>

      {notes.map((note) => {
        const isLockedByOther = note.isLockedBy !== null && note.isLockedBy !== currentUser?.id;
        const isEditing = editingNoteId === note.id;

        return (
          <div
            key={note.id}
            className={`sticky-note ${isLockedByOther ? 'locked locked-by-other' : ''} ${isEditing ? 'editing' : ''}`}
            style={{
              left: `${note.x}px`,
              top: `${note.y}px`,
              backgroundColor: note.color,
            }}
            onMouseDown={(e) => handleMouseDown(e, note)}
            onDoubleClick={() => !isLockedByOther && startEditing(note)}
          >
            {/* Lock Indicator */}
            {isLockedByOther && (
              <div className="lock-indicator">
                <Lock size={10} /> Lock: {note.lockedByName}
              </div>
            )}

            {/* Note Header Toolbar */}
            <div className="sticky-note-header">
              {isEditing ? (
                <>
                  <button
                    className="note-action-btn"
                    onClick={() => saveEdit(note.id)}
                    title="Save (Ctrl+Enter)"
                  >
                    <Check size={14} />
                  </button>
                  <button
                    className="note-action-btn"
                    onClick={() => cancelEdit(note.id)}
                    title="Cancel"
                  >
                    <X size={14} />
                  </button>
                </>
              ) : (
                !isLockedByOther && (
                  <button
                    className="note-action-btn"
                    onClick={(e) => handleDeleteNote(note.id, e)}
                    title="Delete Note"
                  >
                    <Trash2 size={14} />
                  </button>
                )
              )}
            </div>

            {/* Note Content body */}
            <div className="sticky-note-body">
              {isEditing ? (
                <textarea
                  ref={textareaRef}
                  className="sticky-note-textarea"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.ctrlKey) {
                      saveEdit(note.id);
                    }
                    if (e.key === 'Escape') {
                      cancelEdit(note.id);
                    }
                  }}
                  onBlur={() => saveEdit(note.id)}
                />
              ) : (
                note.text
              )}
            </div>

            {/* Note Footer with Color Picker */}
            {!isLockedByOther && !isEditing && (
              <div className="sticky-note-footer">
                <div className="color-picker">
                  {NOTE_COLORS.map((c) => (
                    <div
                      key={c.value}
                      className="color-dot"
                      style={{ backgroundColor: c.value }}
                      onClick={(e) => handleColorChange(note.id, c.value, e)}
                      title={c.name}
                    />
                  ))}
                </div>
                <span>CoSync</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

import React, { useEffect, useState, useRef } from 'react';
import { Socket } from 'socket.io-client';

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

interface CursorOverlayProps {
  socket: Socket | null;
  users: User[];
  containerRef: React.RefObject<HTMLDivElement>;
}

export const CursorOverlay: React.FC<CursorOverlayProps> = ({ socket, users, containerRef }) => {
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const lastSent = useRef<number>(0);

  // Track container resize to map ratios accurately
  useEffect(() => {
    if (!containerRef.current) return;

    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };

    updateDimensions();

    const resizeObserver = new ResizeObserver(() => {
      updateDimensions();
    });
    
    resizeObserver.observe(containerRef.current);
    window.addEventListener('resize', updateDimensions);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateDimensions);
    };
  }, [containerRef]);

  // Track mouse movement inside container and emit ratios
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !socket) return;

    const handleMouseMove = (e: MouseEvent) => {
      const now = Date.now();
      // Throttle emits to every 40ms (~25fps) to save bandwidth
      if (now - lastSent.current < 40) return;
      lastSent.current = now;

      const rect = container.getBoundingClientRect();
      const xRatio = (e.clientX - rect.left) / rect.width;
      const yRatio = (e.clientY - rect.top) / rect.height;

      // Ensure coordinates are within [0, 1] boundaries
      if (xRatio >= 0 && xRatio <= 1 && yRatio >= 0 && yRatio <= 1) {
        socket.emit('cursor:move', { xRatio, yRatio });
      }
    };

    const handleMouseLeave = () => {
      // Clear cursor position when mouse leaves the collaborative workspace
      socket.emit('cursor:move', null);
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [containerRef, socket]);

  return (
    <div className="cursor-wrapper">
      {users.map((user) => {
        if (!user.cursor || user.cursor.xRatio === undefined || user.cursor.yRatio === undefined) return null;
        
        // Calculate coordinate in pixels based on relative ratios
        const x = user.cursor.xRatio * dimensions.width;
        const y = user.cursor.yRatio * dimensions.height;

        return (
          <div
            key={user.id}
            className="collaborator-cursor"
            style={{
              left: `${x}px`,
              top: `${y}px`,
            }}
          >
            <div className="cursor-pointer-shape" style={{ borderLeftColor: user.color }} />
            <span
              className="cursor-label"
              style={{ backgroundColor: user.color }}
            >
              {user.username}
            </span>
          </div>
        );
      })}
    </div>
  );
};

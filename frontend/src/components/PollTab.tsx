import React, { useState } from 'react';
import { Socket } from 'socket.io-client';
import { Plus, RotateCcw, Award } from 'lucide-react';

interface PollOption {
  id: string;
  text: string;
  votes: number;
}

interface Poll {
  question: string;
  options: PollOption[];
}

interface PollTabProps {
  socket: Socket | null;
  poll: Poll | null;
}

export const PollTab: React.FC<PollTabProps> = ({ socket, poll }) => {
  const [newOptionText, setNewOptionText] = useState('');

  if (!poll) {
    return (
      <div className="poll-container" style={{ textAlign: 'center' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Connecting to live poll server...</p>
      </div>
    );
  }

  const totalVotes = poll.options.reduce((sum, opt) => sum + opt.votes, 0);

  // Find max votes to highlight the winning option
  const maxVotes = Math.max(...poll.options.map((o) => o.votes));
  const hasVotes = totalVotes > 0;

  const handleVote = (optionId: string) => {
    socket?.emit('poll:vote', optionId);
  };

  const handleAddOption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOptionText.trim()) return;
    socket?.emit('poll:add-option', newOptionText.trim());
    setNewOptionText('');
  };

  const handleResetPoll = () => {
    if (window.confirm('Are you sure you want to reset all vote counts in the poll?')) {
      socket?.emit('poll:reset');
    }
  };

  return (
    <div className="poll-container">
      <div className="poll-header">
        <span className="poll-tag">Live Club Poll</span>
        <h2 className="poll-question">{poll.question}</h2>
      </div>

      <div className="instructions-alert">
        🚀 Click any card to cast your vote! Watch the bars expand in real time on all connected sessions.
      </div>

      <div className="poll-options-list">
        {poll.options.map((option) => {
          const votePercentage = totalVotes > 0 ? Math.round((option.votes / totalVotes) * 100) : 0;
          const isWinner = hasVotes && option.votes === maxVotes;

          return (
            <div
              key={option.id}
              className={`poll-option-item ${isWinner ? 'winning-option' : ''}`}
              onClick={() => handleVote(option.id)}
            >
              {/* Animated Progress Bar */}
              <div
                className="poll-progress-bar"
                style={{ width: `${votePercentage}%` }}
              />

              <div className="poll-option-text">
                {isWinner && <Award size={16} style={{ color: 'var(--success-color)' }} />}
                <span>{option.text}</span>
              </div>

              <div className="poll-option-percentage">
                {option.votes} {option.votes === 1 ? 'vote' : 'votes'} ({votePercentage}%)
              </div>
            </div>
          );
        })}
      </div>

      <div className="poll-actions">
        <form className="add-option-form" onSubmit={handleAddOption}>
          <input
            type="text"
            className="poll-input"
            placeholder="Suggest another option..."
            value={newOptionText}
            onChange={(e) => setNewOptionText(e.target.value)}
          />
          <button type="submit" className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <Plus size={16} /> Add Option
          </button>
        </form>

        <button className="btn-glass" onClick={handleResetPoll} title="Reset Votes">
          <RotateCcw size={16} /> Reset
        </button>
      </div>
    </div>
  );
};

'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useClassroom, formatInitials } from '@/context/ClassroomContext';
import { X, Send, HelpCircle, MessageSquare, Lock, Unlock } from 'lucide-react';

export const ChatSidebar: React.FC = () => {
  const {
    isChatOpen,
    setIsChatOpen,
    userRole,
    session,
    currentUserId,
    chatMessages,
    sendChatMessage,
    toggleStudentChatLock,
  } = useClassroom();

  const [inputText, setInputText] = useState('');
  const [filter, setFilter] = useState<'all' | 'questions'>('all');
  const [isQuestionMode, setIsQuestionMode] = useState(false);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isChatOpen) {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages.length, isChatOpen]);

  if (!isChatOpen) return null;

  const canStudentChat = userRole === 'teacher' || session.permissions.allowStudentChat;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !canStudentChat) return;
    sendChatMessage(inputText, isQuestionMode);
    setInputText('');
    setIsQuestionMode(false);
  };

  const filteredMessages = chatMessages.filter((m) => {
    if (filter === 'questions') {
      return m.text.includes('?') || m.text.startsWith('[Q]') || m.text.startsWith('[QUESTION]');
    }
    return true;
  });

  return (
    <aside
      className="w-80 md:w-96 border-l border-white/[0.08] bg-[#0B0C0E] flex flex-col h-full z-20 select-none shrink-0"
      aria-label="In-call messages"
    >
      {/* Clean Header */}
      <div className="h-12 border-b border-white/[0.08] px-4 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <MessageSquare className="w-4 h-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-white">In-call messages</h3>
        </div>
        <div className="flex items-center space-x-1">
          {userRole === 'teacher' && (
            <button
              type="button"
              onClick={toggleStudentChatLock}
              className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${
                session.permissions.allowStudentChat
                  ? 'border-white/[0.08] text-zinc-400 hover:text-white'
                  : 'border-red-500/35 bg-red-500/10 text-red-300'
              }`}
              title={session.permissions.allowStudentChat ? 'Restrict student chat' : 'Allow student chat'}
            >
              {session.permissions.allowStudentChat ? (
                <>
                  <Unlock className="w-3 h-3" />
                  <span>Open</span>
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3" />
                  <span>Muted</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsChatOpen(false)}
            className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
            aria-label="Close Chat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center space-x-1.5 border-b border-white/[0.06] px-4 py-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
            filter === 'all'
              ? 'bg-white/[0.12] text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          All ({chatMessages.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('questions')}
          className={`inline-flex items-center space-x-1 px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
            filter === 'questions'
              ? 'bg-white/[0.12] text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <HelpCircle className="w-3 h-3" />
          <span>Questions</span>
        </button>
      </div>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 select-text">
        {filteredMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-500">
            <MessageSquare className="w-7 h-7 text-zinc-700 mb-2" />
            <p className="text-xs font-medium text-zinc-300">No messages yet</p>
            <p className="text-[11px] mt-1">
              Messages sent here appear live for everyone in this call.
            </p>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const isSelf = msg.senderId === currentUserId;
            const isTeacher = msg.senderRole === 'teacher';
            const isQuestion = msg.text.startsWith('[Q]') || msg.text.startsWith('[QUESTION]') || msg.text.includes('?');
            const cleanText = msg.text.replace(/^\[(Q|QUESTION)\]\s*/i, '');

            return (
              <div key={msg.id} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-white/[0.08] text-zinc-200 font-semibold text-[9px] flex items-center justify-center shrink-0">
                      {formatInitials(msg.senderName)}
                    </span>
                    <span className={`font-medium truncate ${isTeacher ? 'text-amber-300' : 'text-zinc-200'}`}>
                      {msg.senderName}
                      {isSelf ? ' (You)' : ''}
                    </span>
                    {isQuestion && (
                      <span className="px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 text-[10px]">
                        Question
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-zinc-500 tabular-nums shrink-0 ml-2">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed break-words pl-6.5 bg-white/[0.03] rounded-xl px-3 py-2 border border-white/[0.05]">
                  {cleanText}
                </p>
              </div>
            );
          })
        )}
        <div ref={feedEndRef} />
      </div>

      {/* Composer */}
      <form onSubmit={handleSend} className="p-3 border-t border-white/[0.08] space-y-2">
        {!canStudentChat ? (
          <p className="text-[11px] text-zinc-500 text-center py-2">
            Messaging has been turned off by the instructor.
          </p>
        ) : (
          <>
            <div className="flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() => setIsQuestionMode(!isQuestionMode)}
                className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full transition cursor-pointer ${
                  isQuestionMode
                    ? 'bg-sky-500/15 text-sky-300 border border-sky-400/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <HelpCircle className="w-3 h-3" />
                <span>Mark as question</span>
              </button>
              <span className="text-[10px] text-zinc-500">Enter to send</span>
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={isQuestionMode ? 'Ask a question...' : 'Send a message'}
                className="flex-1 bg-[#141519] border border-white/[0.1] rounded-full px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/60"
              />
              <button
                type="submit"
                disabled={!inputText.trim()}
                className="p-2 rounded-full bg-amber-400 text-black hover:bg-amber-300 disabled:opacity-40 disabled:hover:bg-amber-400 transition cursor-pointer"
                title="Send message"
                aria-label="Send message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}
      </form>
    </aside>
  );
};

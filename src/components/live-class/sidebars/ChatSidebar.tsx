'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useClassroom, formatInitials } from '@/context/ClassroomContext';
import { X, Send, HelpCircle, MessageSquare, Lock, Unlock, BarChart2, ThumbsUp, Check, Download, Search } from 'lucide-react';

export const ChatSidebar: React.FC = () => {
  const {
    isChatOpen,
    setIsChatOpen,
    userRole,
    session,
    currentUserId,
    chatMessages,
    sendChatMessage,
    upvoteQuestion,
    activePoll,
    startPoll,
    votePoll,
    closePoll,
    dismissPoll,
    toggleStudentChatLock,
  } = useClassroom();

  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'questions'>('all');
  const [isQuestionMode, setIsQuestionMode] = useState(false);
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptionsText, setPollOptionsText] = useState('Got it!\nNeed one more example\nStuck - please review');
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const exportUrlTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const normalizedChatSearch = searchQuery.trim().toLowerCase();

  useEffect(() => {
    return () => {
      if (exportUrlTimerRef.current) {
        clearTimeout(exportUrlTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isChatOpen) {
      setShowPollCreator(false);
      return;
    }
    if (filter === 'all' && !normalizedChatSearch) {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages.length, isChatOpen, filter, normalizedChatSearch]);

  useEffect(() => {
    if (!isChatOpen || !showPollCreator) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPollCreator(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isChatOpen, showPollCreator]);

  if (!isChatOpen) return null;

  const canStudentChat = userRole === 'teacher' || session.permissions.allowStudentChat;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !canStudentChat) return;
    sendChatMessage(inputText, isQuestionMode);
    setInputText('');
    setIsQuestionMode(false);
  };

  const filteredMessages = chatMessages
    .filter((m) => {
      if (filter === 'questions') {
        const isQ = m.text.includes('?') || /^\[(Q|QUESTION)\]/i.test(m.text);
        if (!isQ) return false;
      }
      if (normalizedChatSearch) {
        return (
          m.text.toLowerCase().includes(normalizedChatSearch) ||
          m.senderName.toLowerCase().includes(normalizedChatSearch)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (filter === 'questions') {
        const diff = (b.upvoterIds?.length ?? 0) - (a.upvoterIds?.length ?? 0);
        if (diff !== 0) return diff;
      }
      return a.timestamp - b.timestamp;
    });

  const handleExportChatTranscript = () => {
    if (chatMessages.length === 0) return;
    const lines = chatMessages.map((m) => {
      const time = new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const roleTag = m.senderRole === 'teacher' ? '[Instructor]' : '[Student]';
      return `[${time}] ${m.senderName} ${roleTag}: ${m.text}`;
    });
    const header = `# ${session.courseCode || session.id || 'Live Class'} Chat Transcript\n# Exported: ${new Date().toISOString()}\n\n`;
    const blob = new Blob([header + lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat_${(session.courseCode || session.id || 'class').replace(/[^a-zA-Z0-9_-]/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (exportUrlTimerRef.current) clearTimeout(exportUrlTimerRef.current);
    exportUrlTimerRef.current = setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const pollOptionsParsed = pollOptionsText.split('\n').map((s) => s.trim()).filter(Boolean);
  const handleLaunchPoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pollQuestion.trim() || pollOptionsParsed.length < 2) return;
    startPoll(pollQuestion, pollOptionsParsed);
    setShowPollCreator(false);
    setPollQuestion('');
  };

  const totalPollVotes = activePoll
    ? activePoll.options.reduce((acc, o) => acc + o.voterIds.length, 0)
    : 0;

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
          {chatMessages.length > 0 && (
            <button
              type="button"
              onClick={handleExportChatTranscript}
              className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
              title="Download chat transcript (.txt)"
              aria-label="Download chat transcript"
            >
              <Download className="w-4 h-4" />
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

      {chatMessages.length >= 6 && (
        <div className="px-4 pt-2.5 pb-1">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search messages or sender..."
              className="w-full h-8 pl-8 pr-7 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-0.5 rounded-full text-zinc-500 hover:text-zinc-200 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label="Clear message search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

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
        {userRole === 'teacher' && (
          <button
            type="button"
            onClick={() => setShowPollCreator((v) => !v)}
            className={`ml-auto inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              showPollCreator
                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
                : 'text-zinc-400 hover:text-amber-300 hover:bg-white/[0.06]'
            }`}
            title="Launch live concept poll"
          >
            <BarChart2 className="w-3 h-3" />
            <span>Poll</span>
          </button>
        )}
      </div>

      {/* Instructor Quick Poll Creator */}
      {userRole === 'teacher' && showPollCreator && (
        <form onSubmit={handleLaunchPoll} className="p-3 border-b border-white/[0.08] bg-[#141519] space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-amber-300">Launch Live Concept Poll</span>
            <button
              type="button"
              onClick={() => {
                startPoll('How well do you follow the current concept?', [
                  'Got it!',
                  'Need one more example',
                  'Stuck - please review',
                ]);
                setShowPollCreator(false);
              }}
              className="text-[10px] px-2 py-0.5 rounded bg-amber-400/15 text-amber-300 hover:bg-amber-400/25 transition cursor-pointer"
            >
              1-Click Pulse
            </button>
          </div>
          <input
            type="text"
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder="Ask a quick question..."
            className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/60"
          />
          <textarea
            rows={3}
            value={pollOptionsText}
            onChange={(e) => setPollOptionsText(e.target.value)}
            placeholder="One option per line (up to 6)..."
            className="w-full bg-[#0B0C0E] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/60 resize-none"
          />
          {pollOptionsParsed.length > 6 && (
            <p className="text-[10px] text-amber-300">Only the first 6 options will be included.</p>
          )}
          <div className="flex justify-end space-x-2">
            <button
              type="button"
              onClick={() => setShowPollCreator(false)}
              className="px-2.5 py-1 text-[11px] text-zinc-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!pollQuestion.trim() || pollOptionsParsed.length < 2}
              className="px-3 py-1 rounded-full bg-amber-400 text-black font-semibold text-[11px] hover:bg-amber-300 disabled:opacity-40 cursor-pointer"
            >
              Launch Poll
            </button>
          </div>
        </form>
      )}

      {/* Active Live Poll Card */}
      {activePoll && (
        <div className="p-3 border-b border-white/[0.08] bg-[#121318] space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center space-x-1.5 text-[11px]">
              <BarChart2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-semibold text-white">{activePoll.question}</span>
            </div>
            {userRole === 'teacher' && activePoll.isOpen ? (
              <button
                type="button"
                onClick={() => closePoll(activePoll.id)}
                className="text-[10px] px-2 py-0.5 rounded bg-red-500/15 text-red-300 hover:bg-red-500/25 shrink-0 cursor-pointer"
              >
                End
              </button>
            ) : !activePoll.isOpen ? (
              <button
                type="button"
                onClick={dismissPoll}
                className="text-[10px] px-2 py-0.5 rounded bg-white/[0.06] text-zinc-300 hover:text-white shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            ) : null}
          </div>
          <div className="space-y-1.5">
            {activePoll.options.map((opt) => {
              const count = opt.voterIds.length;
              const pct = totalPollVotes > 0 ? Math.round((count / totalPollVotes) * 100) : 0;
              const votedByMe = opt.voterIds.includes(currentUserId);
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!activePoll.isOpen}
                  onClick={() => votePoll(activePoll.id, opt.id)}
                  className={`relative w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] overflow-hidden transition cursor-pointer disabled:cursor-default ${
                    votedByMe
                      ? 'border-amber-400/50 bg-amber-400/10 text-white'
                      : 'border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/[0.2]'
                  }`}
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-amber-400/15 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                  <div className="relative flex items-center justify-between">
                    <span className="flex items-center space-x-1.5">
                      {votedByMe && <Check className="w-3 h-3 text-amber-400" />}
                      <span>{opt.label}</span>
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">
                      {count} ({pct}%)
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10px] text-zinc-500">
            <span>{totalPollVotes} response{totalPollVotes === 1 ? '' : 's'}</span>
            <span>{activePoll.isOpen ? 'Live now' : 'Poll closed'}</span>
          </div>
        </div>
      )}

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 select-text">
        {filteredMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-500">
            <MessageSquare className="w-7 h-7 text-zinc-700 mb-2" />
            <p className="text-xs font-medium text-zinc-300">
              {normalizedChatSearch
                ? 'No matching messages'
                : filter === 'questions'
                  ? 'No questions yet'
                  : 'No messages yet'}
            </p>
            <p className="text-[11px] mt-1">
              {normalizedChatSearch
                ? 'Try clearing or adjusting your search query.'
                : filter === 'questions'
                  ? 'Messages marked as questions or ending in ? appear here sorted by upvotes.'
                  : 'Messages sent here appear live for everyone in this call.'}
            </p>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const isSelf = msg.senderId === currentUserId;
            const isTeacher = msg.senderRole === 'teacher';
            const isQuestion = /^\[(Q|QUESTION)\]/i.test(msg.text) || msg.text.includes('?');
            const cleanText = msg.text.replace(/^\[(Q|QUESTION)\]\s*/i, '') || msg.text;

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
                <div className="text-xs text-zinc-200 leading-relaxed break-words bg-white/[0.03] rounded-xl px-3 py-2 border border-white/[0.05] flex items-start justify-between gap-2">
                  <p className="flex-1 min-w-0">{cleanText}</p>
                  {isQuestion && (
                    <button
                      type="button"
                      disabled={!canStudentChat}
                      onClick={() => upvoteQuestion(msg.id)}
                      className={`shrink-0 inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-full text-[10px] border transition disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed ${
                        msg.upvoterIds?.includes(currentUserId)
                          ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                          : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white'
                      }`}
                      title={canStudentChat ? 'Upvote question' : 'Q&A is disabled while chat is turned off'}
                    >
                      <ThumbsUp className="w-2.5 h-2.5" />
                      <span>{msg.upvoterIds?.length || 0}</span>
                    </button>
                  )}
                </div>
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
                maxLength={2000}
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

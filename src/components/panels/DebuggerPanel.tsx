'use client';

import React, { useState } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  ArrowRight, 
  ArrowDown, 
  ArrowUp, 
  Plus, 
  Trash2, 
  CircleDot,
  Layers,
  Variable,
  Eye
} from 'lucide-react';

interface DebuggerPanelProps {
  isDebugging: boolean;
  onStartDebug: () => void;
  onStopDebug: () => void;
  onStepOver: () => void;
  onStepInto: () => void;
  onStepOut: () => void;
  onResume: () => void;
  breakpoints: number[];
  onToggleBreakpoint: (line: number) => void;
  activeLine?: number;
  variables?: Record<string, any>;
  callStack?: Array<{ name: string; file: string; line: number }>;
  isDarkMode?: boolean;
}

export const DebuggerPanel: React.FC<DebuggerPanelProps> = ({
  isDebugging,
  onStartDebug,
  onStopDebug,
  onStepOver,
  onStepInto,
  onStepOut,
  onResume,
  breakpoints,
  onToggleBreakpoint,
  activeLine,
  variables = {},
  callStack = [],
  isDarkMode = true,
}) => {
  const [watchExpressions, setWatchExpressions] = useState<string[]>([]);
  const [newWatch, setNewWatch] = useState('');

  const handleAddWatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWatch.trim()) return;
    setWatchExpressions((prev) => [...prev, newWatch.trim()]);
    setNewWatch('');
  };

  const handleRemoveWatch = (expr: string) => {
    setWatchExpressions((prev) => prev.filter((w) => w !== expr));
  };

  return (
    <div className={`h-full flex flex-col text-xs ${isDarkMode ? 'bg-[#0C0C0E] text-[#F5F5F5]' : 'bg-[#FFFFFF] text-zinc-900'} font-mono select-text overflow-hidden transition-colors duration-200`}>
      {/* Debugger Control Bar */}
      <div className={`px-3.5 py-2 border-b flex items-center justify-between transition-colors duration-200 ${isDarkMode ? 'bg-[#0F0F12] border-[#20222A]' : 'bg-[#F8F8FA] border-black/[0.08]'}`}>
        <div className="flex items-center space-x-1.5">
          {!isDebugging ? (
            <button
              onClick={onStartDebug}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-[#FF9100] hover:bg-[#E68200] text-[#0B0C0E] rounded font-heading font-bold text-xs transition shadow-sm"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Debugger</span>
            </button>
          ) : (
            <>
              <button
                onClick={onResume}
                className="p-1.5 bg-[#10B981] hover:bg-emerald-500 text-white rounded shadow-sm"
                title="Continue (F5)"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
              </button>
              <button
                onClick={onStepOver}
                className={`p-1.5 rounded transition ${isDarkMode ? 'bg-[#181920] hover:bg-[#22242D] text-[#F5F5F5] border border-[#282A36]' : 'bg-[#F4F4F6] hover:bg-zinc-200 text-zinc-800 border border-black/[0.08]'}`}
                title="Step Over (F10)"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onStepInto}
                className={`p-1.5 rounded transition ${isDarkMode ? 'bg-[#181920] hover:bg-[#22242D] text-[#F5F5F5] border border-[#282A36]' : 'bg-[#F4F4F6] hover:bg-zinc-200 text-zinc-800 border border-black/[0.08]'}`}
                title="Step Into (F11)"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onStepOut}
                className={`p-1.5 rounded transition ${isDarkMode ? 'bg-[#181920] hover:bg-[#22242D] text-[#F5F5F5] border border-[#282A36]' : 'bg-[#F4F4F6] hover:bg-zinc-200 text-zinc-800 border border-black/[0.08]'}`}
                title="Step Out (Shift+F11)"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onStopDebug}
                className="p-1.5 bg-[#F43F5E] hover:bg-rose-600 text-white rounded shadow-sm"
                title="Stop Debugging"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        <div className={`text-xs font-sans ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-500'}`}>
          {isDebugging && activeLine && (
            <span className="text-[#F59E0B] font-heading font-bold">Paused on line {activeLine}</span>
          )}
        </div>
      </div>

      {/* Main Debugger Views (Call Stack, Variables, Breakpoints) */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Variables Inspector */}
        <div>
          <div className={`flex items-center space-x-1.5 font-heading font-bold mb-1.5 text-xs ${isDarkMode ? 'text-[#F5F5F5]' : 'text-zinc-900'}`}>
            <Variable className="w-3.5 h-3.5 text-[#FF9100]" />
            <span>Variables</span>
          </div>
          <div className={`rounded p-2.5 space-y-1.5 border ${isDarkMode ? 'bg-[#111216] border-[#20222A] divide-[#20222A]' : 'bg-[#F8F8FA] border-black/[0.08] divide-black/[0.06]'}`}>
            {Object.entries(variables).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between text-xs">
                <span className={`font-sans font-semibold ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-700'}`}>{k}:</span>
                <span className={`font-mono ${isDarkMode ? 'text-[#F59E0B]' : 'text-amber-700'}`}>{String(v)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Watch Expressions */}
        <div>
          <div className={`flex items-center justify-between font-heading font-bold mb-1.5 text-xs ${isDarkMode ? 'text-[#F5F5F5]' : 'text-zinc-900'}`}>
            <div className="flex items-center space-x-1.5">
              <Eye className="w-3.5 h-3.5 text-[#FF9100]" />
              <span>Watch Expressions</span>
            </div>
          </div>
          <div className={`rounded p-2.5 space-y-2 border ${isDarkMode ? 'bg-[#111216] border-[#20222A] divide-[#20222A]' : 'bg-[#F8F8FA] border-black/[0.08] divide-black/[0.06]'}`}>
            {(watchExpressions?.length ?? 0) === 0 && (
              <p className={`text-xs font-sans italic ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>No expressions being watched. Add one below.</p>
            )}
            {(watchExpressions || []).map((expr) => (
              <div key={expr} className="flex items-center justify-between text-xs">
                <span className={`font-sans ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-700'}`}>{expr}:</span>
                <div className="flex items-center space-x-2">
                  <span className={`font-mono ${isDarkMode ? 'text-[#10B981]' : 'text-emerald-700'}`}>
                    {String(variables[expr.trim()] ?? variables[expr] ?? 'undefined')}
                  </span>
                  <button onClick={() => handleRemoveWatch(expr)} className={`${isDarkMode ? 'text-[#71717A] hover:text-[#F43F5E]' : 'text-zinc-400 hover:text-rose-600'}`}>
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
            <form onSubmit={handleAddWatch} className={`flex items-center space-x-1 pt-1.5 border-t ${isDarkMode ? 'border-[#20222A]' : 'border-black/[0.08]'}`}>
              <input
                type="text"
                value={newWatch}
                onChange={(e) => setNewWatch(e.target.value)}
                placeholder="+ Expression to watch..."
                className={`w-full px-2.5 py-1 rounded text-xs font-mono border focus:outline-none focus:border-[#FF9100] ${isDarkMode ? 'bg-[#0B0C0E] text-[#F5F5F5] border-[#282A36] placeholder:text-[#71717A]' : 'bg-white text-zinc-900 border-black/[0.1] placeholder:text-zinc-400'}`}
              />
            </form>
          </div>
        </div>

        {/* Call Stack */}
        <div>
          <div className={`flex items-center space-x-1.5 font-heading font-bold mb-1.5 text-xs ${isDarkMode ? 'text-[#F5F5F5]' : 'text-zinc-900'}`}>
            <Layers className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Call Stack</span>
          </div>
          <div className={`rounded divide-y border ${isDarkMode ? 'bg-[#111216] border-[#20222A] divide-[#20222A]' : 'bg-[#F8F8FA] border-black/[0.08] divide-black/[0.06]'}`}>
            {(callStack || []).map((frame, idx) => (
              <div key={idx} className={`p-2.5 flex items-center justify-between text-xs transition ${isDarkMode ? 'hover:bg-[#181920]' : 'hover:bg-black/[0.04]'}`}>
                <span className={`font-sans font-semibold ${isDarkMode ? 'text-[#F5F5F5]' : 'text-zinc-900'}`}>{frame.name}</span>
                <span className={`font-mono ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-500'}`}>{frame.file}:{frame.line}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Breakpoints List */}
        <div>
          <div className={`flex items-center space-x-1.5 font-heading font-bold mb-1.5 text-xs ${isDarkMode ? 'text-[#F5F5F5]' : 'text-zinc-900'}`}>
            <CircleDot className="w-3.5 h-3.5 text-[#F43F5E]" />
            <span>Breakpoints ({(breakpoints?.length ?? 0)})</span>
          </div>
          {(breakpoints?.length ?? 0) === 0 ? (
            <p className={`text-xs font-sans ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
              No breakpoints set. Click the editor gutter to toggle.
            </p>
          ) : (
            <div className={`rounded divide-y border ${isDarkMode ? 'bg-[#111216] border-[#20222A] divide-[#20222A]' : 'bg-[#F8F8FA] border-black/[0.08] divide-black/[0.06]'}`}>
              {(breakpoints || []).map((line) => (
                <div key={line} className="p-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-[#F43F5E] inline-block" />
                    <span className={`font-sans ${isDarkMode ? 'text-[#F5F5F5]' : 'text-zinc-800'}`}>Line {line}</span>
                  </div>
                  <button
                    onClick={() => onToggleBreakpoint(line)}
                    className={`${isDarkMode ? 'text-[#71717A] hover:text-[#F43F5E]' : 'text-zinc-400 hover:text-rose-600'}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

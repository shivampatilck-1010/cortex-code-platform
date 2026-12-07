'use client';

import React from 'react';
import { CallStackFrame } from '@/lib/visualization/types';
import { Layers } from 'lucide-react';

interface CallStackInspectorProps {
  callStack: CallStackFrame[];
  isDarkMode?: boolean;
}

export const CallStackInspector: React.FC<CallStackInspectorProps> = ({
  callStack,
  isDarkMode = true,
}) => {
  if (!callStack || callStack.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center py-6 text-center ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
        <Layers className="w-7 h-7 mb-1.5 opacity-30" />
        <p className="text-xs font-mono">Module scope (root level execution)</p>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {callStack.map((frame, idx) => {
        const isTop = idx === callStack.length - 1;
        return (
          <div
            key={idx}
            className={`flex items-center justify-between px-3 py-1.5 rounded font-mono text-xs border ${
              isTop
                ? isDarkMode
                  ? 'bg-[#FF9100]/10 border-[#FF9100]/40 text-white font-semibold'
                  : 'bg-orange-50 border-orange-300 text-zinc-900 font-semibold'
                : isDarkMode
                ? 'bg-[#15161C] border-[#22242D] text-[#71717A]'
                : 'bg-white border-zinc-200 text-zinc-600'
            }`}
          >
            <div className="flex items-center space-x-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  isTop ? 'bg-[#FF9100] animate-pulse' : isDarkMode ? 'bg-[#71717A]/40' : 'bg-zinc-300'
                }`}
              />
              <span className={isTop ? (isDarkMode ? 'text-white' : 'text-zinc-900') : isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-700'}>
                {frame.name}()
              </span>
            </div>
            <span className={`text-[10px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
              {frame.file}:{frame.line}
            </span>
          </div>
        );
      })}
    </div>
  );
};

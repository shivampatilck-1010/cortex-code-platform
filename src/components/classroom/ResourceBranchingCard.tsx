import React, { useState } from 'react';
import { Eye, Download, Trash2, ChevronDown } from 'lucide-react';
import type { ClassroomResource } from '@/lib/classroom/models';

interface Props {
  resource: ClassroomResource;
  role: 'teacher' | 'student' | 'viewer' | 'admin';
  onDelete: (id: string) => void;
}

export function ResourceBranchingCard({ resource, role, onDelete }: Props) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="rounded-xl bg-[#101114] border border-white/[0.08] hover:border-white/[0.15] transition-colors">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full text-left p-4 cursor-pointer flex items-start justify-between gap-4"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-zinc-300">
              {resource.type || 'FILE'}
            </span>
            {resource.unit && (
              <span className="text-xs text-zinc-500">{resource.unit}</span>
            )}
          </div>
          <h4 className="text-sm font-semibold text-white truncate">{resource.name}</h4>
          <p className="text-xs text-zinc-400 mt-1">
            {resource.description || 'Click to view resource actions'}
          </p>
        </div>

        <ChevronDown
          className={`w-4 h-4 text-zinc-500 shrink-0 mt-1 transition-transform ${
            isOpen ? 'rotate-180 text-zinc-300' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="px-4 pb-3.5 pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.open(resource.url, '_blank', 'noopener,noreferrer')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] text-xs font-semibold transition"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Open</span>
          </button>
          <button
            type="button"
            onClick={() => window.open(resource.url, '_blank', 'noopener,noreferrer')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-zinc-200 text-xs font-medium transition"
          >
            <Download className="w-3.5 h-3.5 text-zinc-400" />
            <span>Download</span>
          </button>
          {role === 'teacher' && (
            <button
              type="button"
              onClick={() => {
                onDelete(resource.id);
                setIsOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-400 text-xs font-medium transition ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

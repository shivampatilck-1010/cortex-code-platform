'use client';

import React, { useState } from 'react';
import { X, Check, Palette } from 'lucide-react';
import { ThemePresetId } from '@/lib/classroom/models';
import { THEME_PRESETS, ThemePresetDefinition } from './theme-presets';

interface ThemeStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  classroomId: string;
  teamId: string;
  teamName: string;
  projectTitle: string;
  currentPresetId: ThemePresetId;
  onPresetApplied: (presetId: ThemePresetId) => void;
  getAuthHeaders: () => Record<string, string>;
  showToast: (msg: string) => void;
}

export function ThemeStudioModal({
  isOpen,
  onClose,
  classroomId,
  teamId,
  teamName,
  projectTitle,
  currentPresetId,
  onPresetApplied,
  getAuthHeaders,
  showToast,
}: ThemeStudioModalProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<ThemePresetId>(currentPresetId || 'cortex_signature');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const activePreset: ThemePresetDefinition = THEME_PRESETS[selectedPresetId] || THEME_PRESETS.cortex_signature;

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch(`/api/v1/classrooms/${classroomId}/teams/${teamId}/theme`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ theme_preset_id: selectedPresetId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Theme preset '${activePreset.name}' applied successfully`);
        onPresetApplied(selectedPresetId);
        onClose();
      } else {
        showToast(data.error || 'Failed to update theme');
      }
    } catch {
      showToast('Error applying theme preset');
    } finally {
      setIsSaving(false);
    }
  };

  const presetList = Object.values(THEME_PRESETS);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#0e0f12] border border-white/[0.1] rounded-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <Palette className="w-4 h-4 text-zinc-400" />
              <span>Team Appearance</span>
              <span className="text-xs font-normal text-zinc-500">· {teamName}</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Choose an accent style for {projectTitle || 'this project'}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Cover Banner Preview */}
          <div className="relative rounded-xl border border-white/[0.08] overflow-hidden bg-[#141519] h-36">
            <img
              src={activePreset.imageUrl}
              alt={activePreset.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0e0f12] via-[#0e0f12]/35 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-zinc-100">
                  {projectTitle || 'Untitled Project'}
                </div>
                <div className="text-xs text-zinc-400">
                  {teamName} · {activePreset.name}
                </div>
              </div>
              <span className="text-[11px] text-zinc-300">{activePreset.description}</span>
            </div>
          </div>

          {/* Image Preset Selector Grid */}
          <div>
            <div className="text-xs font-medium text-zinc-400 mb-2.5">
              Cover images ({presetList.length})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {presetList.map((preset) => {
                const isSelected = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedPresetId(preset.id)}
                    className={`group text-left rounded-lg border overflow-hidden transition-colors bg-[#141519] ${
                      isSelected
                        ? 'border-[#FF9100]'
                        : 'border-white/[0.08] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0e0f12]">
                      <img
                        src={preset.imageUrl}
                        alt={preset.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      {isSelected && (
                        <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#FF9100] text-black flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[2.5]" />
                        </div>
                      )}
                    </div>
                    <div className="px-2.5 py-2 flex items-center justify-between gap-1">
                      <span className="text-xs font-medium text-zinc-100 truncate">{preset.name}</span>
                      {preset.id === currentPresetId && (
                        <span className="text-[10px] text-zinc-400 shrink-0">Current</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="h-8 px-3.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="h-8 px-4 rounded-lg text-xs font-medium bg-[#FF9100] hover:bg-[#FF9100]/90 text-black transition-colors disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Apply style'}
          </button>
        </div>
      </div>
    </div>
  );
}

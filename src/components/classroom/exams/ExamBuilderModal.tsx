'use client';

import React, { useState, useEffect } from 'react';
import { X, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { Exam, ExamSecurityLevel, ExamStatus, AssessmentThemePreset } from '@/lib/classroom/models';
import { THEME_PRESETS, validateHexColor, hashQuitPassword } from '@/lib/classroom/seb-client';

interface ExamBuilderModalProps {
  classroomId: string;
  existingExam: Exam | null;
  onClose: () => void;
  onSaved: () => void;
}

export function ExamBuilderModal({ classroomId, existingExam, onClose, onSaved }: ExamBuilderModalProps) {
  const isEditing = !!existingExam;

  const [title, setTitle] = useState(existingExam?.title || '');
  const [description, setDescription] = useState(existingExam?.description || '');
  const [durationMinutes, setDurationMinutes] = useState(existingExam?.durationMinutes || 60);

  // Default to today and tomorrow
  const toLocalIso = (ts: number) => {
    const d = new Date(ts);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  const [startTimeStr, setStartTimeStr] = useState(
    existingExam?.startTime ? toLocalIso(existingExam.startTime) : toLocalIso(Date.now())
  );
  const [endTimeStr, setEndTimeStr] = useState(
    existingExam?.endTime ? toLocalIso(existingExam.endTime) : toLocalIso(Date.now() + 86400000 * 2)
  );

  const [totalMarks, setTotalMarks] = useState(existingExam?.totalMarks || 100);
  const [passingMarks, setPassingMarks] = useState(existingExam?.passingMarks || 40);
  const [attemptsAllowed, setAttemptsAllowed] = useState(existingExam?.attemptsAllowed || 1);
  const [securityLevel, setSecurityLevel] = useState<ExamSecurityLevel>(existingExam?.securityLevel || 'standard');
  const [sebQuitPassword, setSebQuitPassword] = useState(existingExam?.sebQuitPassword || '');
  const [sebAllowReload, setSebAllowReload] = useState(existingExam?.sebAllowReload || false);
  const [sebShowReloadWarning, setSebShowReloadWarning] = useState(existingExam?.sebShowReloadWarning !== false);
  const [status, setStatus] = useState<ExamStatus>(existingExam?.status || 'draft');
  const [shuffleQuestions, setShuffleQuestions] = useState(existingExam?.shuffleQuestions || false);
  const [shuffleOptions, setShuffleOptions] = useState(existingExam?.shuffleOptions || false);
  const [showResultsImmediately, setShowResultsImmediately] = useState(existingExam?.showResultsImmediately || false);

  // Safe Branding Theme State
  const initialBranding = existingExam?.brandingTheme;
  const [themePreset, setThemePreset] = useState<AssessmentThemePreset>(initialBranding?.themePreset || 'cortex-dark');
  const [accentColor, setAccentColor] = useState<string>(initialBranding?.accentColor || '#FF9100');
  const [institutionName, setInstitutionName] = useState<string>(initialBranding?.institutionName || '');
  const [institutionLogoUrl, setInstitutionLogoUrl] = useState<string>(initialBranding?.institutionLogoUrl || '');
  const [accentColorError, setAccentColorError] = useState<string | null>(null);
  const [showBrandingOptions, setShowBrandingOptions] = useState<boolean>(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const startTs = new Date(startTimeStr).getTime();
    const endTs = new Date(endTimeStr).getTime();

    if (isNaN(startTs) || isNaN(endTs)) {
      setError('Please provide valid start and end dates');
      return;
    }

    if (endTs <= startTs) {
      setError('End date and time must be after the start date and time');
      return;
    }

    const parsedDuration = parseInt(String(durationMinutes), 10);
    const parsedTotalMarks = parseFloat(String(totalMarks));
    const parsedPassingMarks = parseFloat(String(passingMarks));
    const parsedAttempts = parseInt(String(attemptsAllowed), 10);

    if (!Number.isFinite(parsedDuration) || parsedDuration <= 0 || parsedDuration > 1440) {
      setError('Duration must be between 1 and 1440 minutes');
      return;
    }

    if (!Number.isFinite(parsedTotalMarks) || parsedTotalMarks <= 0) {
      setError('Total marks must be a positive number');
      return;
    }

    if (!Number.isFinite(parsedPassingMarks) || parsedPassingMarks < 0) {
      setError('Passing marks must be zero or positive');
      return;
    }

    if (parsedPassingMarks > parsedTotalMarks) {
      setError('Passing marks cannot exceed total marks');
      return;
    }

    if (!Number.isFinite(parsedAttempts) || parsedAttempts < 1 || parsedAttempts > 100) {
      setError('Attempts allowed must be between 1 and 100');
      return;
    }

    const trimmedLogoUrl = institutionLogoUrl.trim();
    if (
      trimmedLogoUrl &&
      !/^https?:\/\//i.test(trimmedLogoUrl) &&
      !(trimmedLogoUrl.startsWith('/') && !trimmedLogoUrl.startsWith('//'))
    ) {
      setError('Institution logo URL must start with https://, http://, or /');
      return;
    }

    setIsSubmitting(true);

    try {
      const quitPw = sebQuitPassword.trim();
      let quitPwHash: string | undefined = undefined;
      if (quitPw) {
        try {
          quitPwHash = await hashQuitPassword(quitPw);
        } catch (_) {}
      }

      const payload = {
        title: title.trim(),
        description: description.trim(),
        durationMinutes: parsedDuration,
        startTime: startTs,
        endTime: endTs,
        totalMarks: parsedTotalMarks,
        passingMarks: parsedPassingMarks,
        attemptsAllowed: parsedAttempts,
        securityLevel,
        sebQuitPassword: quitPw || undefined,
        sebQuitPasswordHash: quitPwHash || undefined,
        sebAllowReload,
        sebShowReloadWarning,
        brandingTheme: {
          themePreset,
          accentColor: validateHexColor(accentColor) ? accentColor : undefined,
          institutionName: institutionName.trim() || undefined,
          institutionLogoUrl: trimmedLogoUrl || undefined,
        },
        status,
        shuffleQuestions,
        shuffleOptions,
        showResultsImmediately,
      };

      const encodedRoom = encodeURIComponent(classroomId);
      const url = isEditing
        ? `/api/v1/classrooms/${encodedRoom}/exams/${encodeURIComponent(existingExam.id)}`
        : `/api/v1/classrooms/${encodedRoom}/exams`;

      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to save examination');
      }

      onSaved();
    } catch (err: any) {
      setError(err?.message || 'Error saving examination');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 cortex-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#0b0c0e] border border-white/[0.1] rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden cortex-modal-surface">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              {isEditing ? 'Edit Exam Settings' : 'New Examination'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Set the schedule, passing score, and browser requirements.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-white/[0.06] text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 bg-rose-950/30 border border-rose-500/30 text-rose-200 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Title <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Midterm Exam: Data Structures"
              className="w-full px-3 py-2 bg-[#121317] border border-white/[0.08] rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Instructions</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional instructions or rules shown to students before starting..."
              className="w-full px-3 py-2 bg-[#121317] border border-white/[0.08] rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.2] resize-none"
            />
          </div>

          {/* Timing Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Duration (min)</label>
              <input
                type="number"
                min={5}
                max={600}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(parseInt(e.target.value, 10))}
                className="w-full px-3 py-2 bg-[#121317] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Opens At</label>
              <input
                type="datetime-local"
                required
                value={startTimeStr}
                onChange={(e) => setStartTimeStr(e.target.value)}
                className="w-full px-3 py-2 bg-[#121317] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Closes At</label>
              <input
                type="datetime-local"
                required
                value={endTimeStr}
                onChange={(e) => setEndTimeStr(e.target.value)}
                className="w-full px-3 py-2 bg-[#121317] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              />
            </div>
          </div>

          {/* Marks and Attempts Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Total Marks</label>
              <input
                type="number"
                min={1}
                required
                value={totalMarks}
                onChange={(e) => setTotalMarks(parseFloat(e.target.value))}
                className="w-full px-3 py-2 bg-[#121317] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Passing Marks</label>
              <input
                type="number"
                min={0}
                required
                value={passingMarks}
                onChange={(e) => setPassingMarks(parseFloat(e.target.value))}
                className="w-full px-3 py-2 bg-[#121317] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Attempts</label>
              <input
                type="number"
                min={1}
                max={10}
                required
                value={attemptsAllowed}
                onChange={(e) => setAttemptsAllowed(parseInt(e.target.value, 10))}
                className="w-full px-3 py-2 bg-[#121317] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              />
            </div>
          </div>

          {/* Security and Initial Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Browser Security</label>
              <select
                value={securityLevel}
                onChange={(e) => setSecurityLevel(e.target.value as ExamSecurityLevel)}
                className="w-full px-3 py-2 bg-[#121317] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              >
                <option value="standard">Standard Browser (Tab focus tracking)</option>
                <option value="restricted">Cortex Lockdown (Desktop Kiosk App)</option>
                <option value="seb">Safe Exam Browser (SEB)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ExamStatus)}
                className="w-full px-3 py-2 bg-[#121317] border border-white/[0.08] rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
              >
                <option value="draft">Draft (Hidden from students)</option>
                <option value="scheduled">Scheduled (Opens automatically)</option>
                <option value="published">Published (Open to students)</option>
                <option value="active">Active (In progress)</option>
                {isEditing && <option value="ended">Closed</option>}
                {isEditing && <option value="results_published">Graded (Results released)</option>}
              </select>
            </div>
          </div>

          {/* Cortex Lockdown Note */}
          {securityLevel === 'restricted' && (
            <div className="px-3.5 py-2.5 bg-white/[0.03] border border-white/[0.08] rounded-lg flex items-center justify-between gap-3 text-xs text-zinc-300">
              <span>Requires the Windows Cortex Lockdown client to launch.</span>
              <a
                href="/lockdown"
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-300 hover:text-amber-200 font-medium shrink-0"
              >
                Download info
              </a>
            </div>
          )}

          {/* Safe Exam Browser Configuration Box */}
          {securityLevel === 'seb' && (
            <div className="p-3.5 bg-white/[0.03] border border-white/[0.08] rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-200">Safe Exam Browser Options</span>
                {isEditing && existingExam && (
                  <a
                    href={`/api/v1/classrooms/${classroomId}/exams/${existingExam.id}/seb-config`}
                    download
                    className="text-xs text-amber-300 hover:text-amber-200 font-medium"
                  >
                    Download .seb
                  </a>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Quit Password (Optional)</label>
                  <input
                    type="password"
                    value={sebQuitPassword}
                    onChange={(e) => setSebQuitPassword(e.target.value)}
                    placeholder={existingExam?.hasQuitPassword ? 'Leave blank to keep existing' : 'Optional exit password'}
                    className="w-full px-2.5 py-1.5 bg-[#121317] border border-white/[0.08] rounded text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                  />
                </div>
                <div className="space-y-1.5 pt-4">
                  <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sebAllowReload}
                      onChange={(e) => setSebAllowReload(e.target.checked)}
                      className="rounded border-white/20 bg-[#121317] text-amber-400 focus:ring-0"
                    />
                    <span>Allow page reload</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sebShowReloadWarning}
                      onChange={(e) => setSebShowReloadWarning(e.target.checked)}
                      className="rounded border-white/20 bg-[#121317] text-amber-400 focus:ring-0"
                    />
                    <span>Warn before reload</span>
                  </label>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowBrandingOptions((p) => !p)}
                className="text-[11px] text-zinc-400 hover:text-zinc-200 flex items-center gap-1 pt-1"
              >
                {showBrandingOptions ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>Customize exam header &amp; colors (optional)</span>
              </button>

              {showBrandingOptions && (
                <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {THEME_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setThemePreset(preset.id as AssessmentThemePreset);
                          setAccentColor(preset.accent);
                          setAccentColorError(null);
                        }}
                        className={`p-2 rounded-lg border text-left transition flex items-center justify-between ${
                          themePreset === preset.id
                            ? 'border-amber-400 bg-amber-400/10 text-zinc-100'
                            : 'border-white/[0.08] bg-[#121317] text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <span className="text-[11px] font-medium truncate">{preset.name}</span>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: preset.accent }}
                        />
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Accent Hex</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={
                            validateHexColor(accentColor)
                              ? accentColor.length === 4
                                ? `#${accentColor[1]}${accentColor[1]}${accentColor[2]}${accentColor[2]}${accentColor[3]}${accentColor[3]}`
                                : accentColor
                              : '#FF9100'
                          }
                          onChange={(e) => {
                            setAccentColor(e.target.value);
                            setAccentColorError(null);
                          }}
                          className="w-7 h-7 rounded border border-white/[0.1] bg-transparent cursor-pointer p-0"
                        />
                        <input
                          type="text"
                          value={accentColor}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAccentColor(val);
                            if (val && !validateHexColor(val)) {
                              setAccentColorError('Must be valid hex (#RGB or #RRGGBB)');
                            } else {
                              setAccentColorError(null);
                            }
                          }}
                          placeholder="#FF9100"
                          maxLength={7}
                          className="flex-1 px-2.5 py-1.5 bg-[#121317] border border-white/[0.08] rounded text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2] font-mono"
                        />
                      </div>
                      {accentColorError && (
                        <span className="text-[10px] text-rose-400 mt-1 block">{accentColorError}</span>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Department / Institution</label>
                      <input
                        type="text"
                        value={institutionName}
                        onChange={(e) => setInstitutionName(e.target.value)}
                        placeholder="e.g. Computer Science Dept"
                        className="w-full px-2.5 py-1.5 bg-[#121317] border border-white/[0.08] rounded text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Logo URL (HTTPS)</label>
                    <input
                      type="url"
                      value={institutionLogoUrl}
                      onChange={(e) => setInstitutionLogoUrl(e.target.value)}
                      placeholder="https://example.edu/logo.png"
                      className="w-full px-2.5 py-1.5 bg-[#121317] border border-white/[0.08] rounded text-xs text-zinc-100 focus:outline-none focus:border-white/[0.2]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Simple Options */}
          <div className="space-y-2 border-t border-white/[0.08] pt-3">
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
                className="rounded border-white/20 bg-[#121317] text-amber-400 focus:ring-0"
              />
              <span>Shuffle question order</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
                className="rounded border-white/20 bg-[#121317] text-amber-400 focus:ring-0"
              />
              <span>Shuffle multiple-choice options</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showResultsImmediately}
                onChange={(e) => setShowResultsImmediately(e.target.checked)}
                className="rounded border-white/20 bg-[#121317] text-amber-400 focus:ring-0"
              />
              <span>Release scores immediately after submission</span>
            </label>
          </div>

          {/* Submit Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 text-xs font-medium border border-white/[0.08] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-8 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Exam'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

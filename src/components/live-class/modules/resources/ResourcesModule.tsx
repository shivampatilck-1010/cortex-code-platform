import React, { useState, useEffect, useRef } from 'react';
import { useClassroom } from '@/context/ClassroomContext';
import type { ClassroomResource } from '@/lib/classroom/models';
import { useParams } from 'next/navigation';
import {
  BookOpen,
  FileText,
  Download,
  ExternalLink,
  FolderArchive,
  Code2,
  Search,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

interface ResourceItem {
  id: string;
  title: string;
  category: 'Notes' | 'Slides' | 'Code' | 'Cheatsheet';
  size: string;
  updatedAt: string;
  description: string;
  url: string;
}

const DEFAULT_RESOURCES: ResourceItem[] = [];

function mapTypeToCategory(type: string, unit?: string): 'Notes' | 'Slides' | 'Code' | 'Cheatsheet' {
  const normUnit = (unit || '').toLowerCase();
  if (normUnit.includes('slide') || normUnit.includes('lecture')) return 'Slides';
  if (normUnit.includes('code') || normUnit.includes('lab')) return 'Code';
  if (normUnit.includes('cheat') || normUnit.includes('matrix')) return 'Cheatsheet';
  if (normUnit.includes('note') || normUnit.includes('syllabus')) return 'Notes';

  switch (type?.toLowerCase()) {
    case 'pdf':
      return 'Slides';
    case 'code':
      return 'Code';
    case 'notes':
      return 'Notes';
    case 'dataset':
    case 'link':
    default:
      return 'Cheatsheet';
  }
}

function formatResourceDate(timestamp: number): string {
  if (!timestamp) return 'Recent';
  try {
    const d = new Date(timestamp);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) {
      return `Today ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    }
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return 'Recent';
  }
}

export const ResourcesModule: React.FC<{ classroomId?: string }> = ({ classroomId: propClassroomId }) => {
  const { showToast, session, classroomId: contextClassroomId, liveSessionToken, userRole, signalingClient } = useClassroom();
  const params = useParams();
  const routeRoomId = typeof params?.roomId === 'string' ? params.roomId : undefined;
  const roomId = propClassroomId || contextClassroomId || session?.id || routeRoomId || '';

  const [resources, setResources] = useState<ResourceItem[]>(DEFAULT_RESOURCES);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCategory, setNewCategory] = useState<'Slides' | 'Code' | 'Cheatsheet' | 'Notes'>('Slides');
  const [newDescription, setNewDescription] = useState('');
  const [isSavingResource, setIsSavingResource] = useState(false);
  const revokeTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const timers = revokeTimersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (!showAddForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setShowAddForm(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddForm]);

  const categories = ['All', 'Slides', 'Code', 'Cheatsheet', 'Notes'];

  useEffect(() => {
    if (!roomId) {
      setIsLoading(false);
      return;
    }
    let isMounted = true;
    setIsLoading(true);

    const headers: Record<string, string> = {};
    if (liveSessionToken) {
      headers['Authorization'] = `Bearer ${liveSessionToken}`;
    }

    fetch(`/api/v1/classrooms/${encodeURIComponent(roomId)}/resources`, { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted) return;
        if (!data?.resources || !Array.isArray(data.resources)) {
          setResources([]);
          return;
        }
        if (data.resources.length > 0) {
          const mapped: ResourceItem[] = data.resources.map((r: ClassroomResource) => ({
            id: r.id,
            title: r.name,
            category: mapTypeToCategory(r.type, r.unit),
            size: (r.type || 'file').toUpperCase(),
            updatedAt: formatResourceDate(r.createdAt),
            description: r.description || 'Classroom course material.',
            url: r.url,
          }));
          setResources(mapped);
        } else {
          setResources([]);
        }
      })
      .catch((err) => {
        console.warn('[ResourcesModule] Failed to fetch server resources:', err);
        if (isMounted) setResources([]);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [roomId, liveSessionToken]);

  useEffect(() => {
    if (!signalingClient) return;
    const unsub = signalingClient.onMessage((envelope) => {
      if (envelope?.type !== 'CLASSROOM_EVENT') return;
      const evt = envelope.payload?.eventName;
      const d = envelope.payload?.data;
      if (evt === 'RESOURCE_ADDED' && d?.resource) {
        setResources((prev) => (prev.some((r) => r.id === d.resource.id) ? prev : [d.resource, ...prev]));
      } else if (evt === 'RESOURCE_DELETED' && d?.resourceId) {
        setResources((prev) => prev.filter((r) => r.id !== d.resourceId));
      }
    });
    return () => { unsub(); };
  }, [signalingClient]);

  const handleAddResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId || !newTitle.trim() || !newUrl.trim() || isSavingResource) return;
    setIsSavingResource(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (liveSessionToken) {
        headers['Authorization'] = `Bearer ${liveSessionToken}`;
      }
      const res = await fetch(`/api/v1/classrooms/${encodeURIComponent(roomId)}/resources`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: newTitle.trim(),
          url: newUrl.trim(),
          type: newCategory === 'Code' ? 'code' : newCategory === 'Notes' ? 'notes' : 'pdf',
          unit: newCategory,
          description: newDescription.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.resource) {
        showToast(data?.error || `Failed to publish resource (${res.status})`);
        return;
      }
      const r: ClassroomResource = data.resource;
      const mapped: ResourceItem = {
        id: r.id,
        title: r.name,
        category: mapTypeToCategory(r.type, r.unit),
        size: (r.type || 'file').toUpperCase(),
        updatedAt: formatResourceDate(r.createdAt),
        description: r.description || 'Classroom course material.',
        url: r.url,
      };
      setResources((prev) => [mapped, ...prev]);
      signalingClient?.emitClassroomEvent('RESOURCE_ADDED', { resource: mapped }, { requiresTeacher: true });
      setNewTitle('');
      setNewUrl('');
      setNewDescription('');
      setShowAddForm(false);
      showToast(`Published resource: ${mapped.title}`);
    } catch {
      showToast('Network error while publishing resource');
    } finally {
      setIsSavingResource(false);
    }
  };

  const handleDeleteResource = async (resourceId: string) => {
    if (!roomId || userRole !== 'teacher') return;
    const previousResources = resources;
    setResources((prev) => prev.filter((r) => r.id !== resourceId));
    const headers: Record<string, string> = {};
    if (liveSessionToken) {
      headers['Authorization'] = `Bearer ${liveSessionToken}`;
    }
    try {
      const res = await fetch(
        `/api/v1/classrooms/${encodeURIComponent(roomId)}/resources/${encodeURIComponent(resourceId)}`,
        {
          method: 'DELETE',
          headers,
        }
      );
      if (res.ok) {
        signalingClient?.emitClassroomEvent('RESOURCE_DELETED', { resourceId }, { requiresTeacher: true });
        showToast('Resource removed');
      } else {
        setResources(previousResources);
        showToast('Failed to remove resource');
      }
    } catch {
      setResources(previousResources);
      showToast('Network error removing resource');
    }
  };

  const filteredResources = resources.filter((res) => {
    const matchesCategory = categoryFilter === 'All' || res.category === categoryFilter;
    const matchesQuery =
      res.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      res.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  const handleDownload = async (res: ResourceItem) => {
    const rawUrl = (res.url || '').trim();
    const isSafeUrl = Boolean(rawUrl) && (/^https?:\/\//i.test(rawUrl) || (rawUrl.startsWith('/') && !rawUrl.startsWith('//')));
    if (!isSafeUrl) {
      showToast(`No valid download link available for: ${res.title}`);
      return;
    }
    showToast(`Downloading resource: ${res.title}`);

    try {
      if (rawUrl.startsWith('/') || (typeof window !== 'undefined' && rawUrl.startsWith(window.location.origin))) {
        const dlHeaders: Record<string, string> = {};
        if (liveSessionToken) {
          dlHeaders['Authorization'] = `Bearer ${liveSessionToken}`;
        }
        const response = await fetch(rawUrl, { headers: dlHeaders });
        if (!response.ok) {
          throw new Error(`Server returned ${response.status}`);
        }
        const blob = await response.blob();
        const objectUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = res.title.replace(/[/\\?%*:|"<>]/g, '_');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        const timerId = setTimeout(() => {
          window.URL.revokeObjectURL(objectUrl);
          revokeTimersRef.current.delete(timerId);
        }, 1000);
        revokeTimersRef.current.add(timerId);
      } else {
        const link = document.createElement('a');
        link.href = rawUrl;
        link.download = res.title.replace(/[/\\?%*:|"<>]/g, '_');
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err: any) {
      console.warn('[ResourcesModule] Direct download failed, falling back to window.open:', err);
      if (typeof window !== 'undefined') {
        window.open(rawUrl, '_blank', 'noopener,noreferrer');
      }
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0B0C0E] overflow-hidden select-none">
      {/* Header */}
      <div className="h-11 border-b border-[#282A36] bg-[#111216] px-4 flex items-center justify-between">
        <div className="flex items-center space-x-2 text-xs text-[#A1A1AA]">
          <BookOpen className="w-3.5 h-3.5 text-[#A855F7]" />
          <span className="font-semibold text-white">Classroom Resources & Documents</span>
        </div>
        <span className="text-[11px] text-[#71717A] font-mono">
          Course Library ({session?.courseCode || roomId || 'Classroom'})
        </span>
      </div>

      {/* Main List */}
      <div className="flex-1 p-6 overflow-y-auto max-w-5xl mx-auto w-full space-y-4">
        {/* Search & Category Filter Controls */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search lectures, code, and cheatsheets..."
              className="w-full bg-[#15161C] border border-[#282A36] rounded-lg pl-8 pr-7 py-1.5 text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-[#A855F7]"
              aria-label="Search resources"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-0.5 rounded-full text-[#71717A] hover:text-white absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label="Clear resource search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[#A855F7]/20 border border-[#A855F7] text-[#A855F7]'
                    : 'bg-[#15161C] border border-[#282A36] text-[#A1A1AA] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[#282A36] bg-[#111216] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Course Repository</h3>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Supplementary papers, algorithmic proofs, and starter repositories.
            </p>
          </div>
          <div className="flex items-center space-x-2">
            {userRole === 'teacher' && (
              <button
                onClick={() => setShowAddForm((v) => !v)}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#A855F7] hover:bg-[#9333EA] text-xs font-semibold text-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Resource</span>
              </button>
            )}
            <button
              onClick={() => {
                const repoResource = resources.find((r) => {
                  try {
                    const parsed = new URL(r.url);
                    return /^(https?:)$/i.test(parsed.protocol) && /(^|\.)(github\.com|gitlab\.com|bitbucket\.org)$/i.test(parsed.hostname);
                  } catch {
                    return false;
                  }
                });
                if (repoResource?.url) {
                  window.open(repoResource.url, '_blank', 'noopener,noreferrer');
                  return;
                }
                if (roomId) {
                  window.open(`/classroom?classroomId=${encodeURIComponent(roomId)}`, '_blank', 'noopener,noreferrer');
                  return;
                }
                showToast(
                  userRole === 'teacher'
                    ? 'Add a repository link resource using Add Resource to share it here.'
                    : 'No course repository link has been published by the instructor yet.'
                );
              }}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-[#282A36] bg-[#15161C] hover:bg-[#1D1F27] text-xs text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#06B6D4]" />
              <span>Course Repository</span>
            </button>
          </div>
        </div>

        {userRole === 'teacher' && showAddForm && (
          <form onSubmit={handleAddResource} className="p-4 rounded-xl border border-[#A855F7]/40 bg-[#111216] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Resource title (e.g. Week 4 Slides)"
                className="bg-[#15161C] border border-[#282A36] rounded-lg px-3 py-1.5 text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-[#A855F7]"
              />
              <input
                type="text"
                required
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://github.com/... or https://..."
                className="bg-[#15161C] border border-[#282A36] rounded-lg px-3 py-1.5 text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-[#A855F7]"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as any)}
                className="bg-[#15161C] border border-[#282A36] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#A855F7]"
              >
                <option value="Slides">Slides</option>
                <option value="Code">Code</option>
                <option value="Cheatsheet">Cheatsheet</option>
                <option value="Notes">Notes</option>
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Short description (optional)"
                className="flex-1 bg-[#15161C] border border-[#282A36] rounded-lg px-3 py-1.5 text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-[#A855F7]"
              />
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-1.5 rounded-lg border border-[#282A36] text-xs text-[#A1A1AA] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingResource}
                  className="px-3 py-1.5 rounded-lg bg-[#A855F7] hover:bg-[#9333EA] text-xs font-semibold text-white disabled:opacity-50"
                >
                  {isSavingResource ? 'Publishing...' : 'Publish Live'}
                </button>
              </div>
            </div>
          </form>
        )}

        {isLoading ? (
          <div className="p-8 text-center text-[#71717A] text-xs font-mono flex items-center justify-center space-x-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#A855F7]" />
            <span>Loading classroom resources...</span>
          </div>
        ) : filteredResources.length === 0 ? (
          <div className="p-8 text-center bg-[#111216] border border-[#282A36] rounded-xl text-[#71717A] text-xs font-mono">
            No classroom resources found.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredResources.map((res) => (
              <div
                key={res.id}
                className="p-4 rounded-xl border border-[#282A36] bg-[#111216] hover:border-[#3E4251] transition-all flex items-center justify-between"
              >
                <div className="flex items-start space-x-3.5">
                  <div className="w-10 h-10 rounded-lg bg-[#15161C] border border-[#282A36] flex items-center justify-center text-[#FF9100]">
                    {res.category === 'Code' ? (
                      <Code2 className="w-5 h-5 text-[#06B6D4]" />
                    ) : res.category === 'Slides' ? (
                      <FolderArchive className="w-5 h-5 text-[#FF9100]" />
                    ) : (
                      <FileText className="w-5 h-5 text-[#A855F7]" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h4 className="text-xs font-semibold text-white">{res.title}</h4>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#282A36] text-[#A1A1AA] font-mono">
                        {res.category}
                      </span>
                    </div>
                    <p className="text-xs text-[#A1A1AA] mt-1">{res.description}</p>
                    <div className="flex items-center space-x-3 text-[10px] text-[#71717A] font-mono mt-2">
                      <span>Size: {res.size}</span>
                      <span>|</span>
                      <span>Updated: {res.updatedAt}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    onClick={() => handleDownload(res)}
                    className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#15161C] hover:bg-[#1D1F27] border border-[#282A36] text-xs font-medium text-white transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span className="hidden sm:inline">Download</span>
                  </button>
                  {userRole === 'teacher' && (
                    <button
                      onClick={() => handleDeleteResource(res.id)}
                      className="p-1.5 rounded-lg border border-[#282A36] bg-[#15161C] hover:bg-[#7F1D1D]/30 text-[#EF4444] transition-colors"
                      title="Delete resource"
                      aria-label="Delete resource"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

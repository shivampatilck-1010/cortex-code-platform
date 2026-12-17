'use client';

import React, { useState, useMemo, useRef } from 'react';
import { 
  Folder, 
  FolderOpen,
  FolderPlus, 
  FilePlus, 
  FileCode, 
  Trash2, 
  Edit2, 
  Download, 
  Upload,
  Search,
  ChevronDown,
  ChevronRight,
  MessageSquarePlus,
  AlertCircle
} from 'lucide-react';
import { ProjectFile } from '@/lib/execution/types';
import { LanguageIcon } from '@/components/common/LanguageIcon';
import { LanguageConfig } from '@/config/languages';
import { detectLanguageFromFilename } from '@/lib/editor/language-detector';

interface FileExplorerProps {
  files: ProjectFile[];
  activeFileId: string;
  onSelectFile: (id: string) => void;
  onCreateFile: (name: string, isFolder?: boolean, parentFolderId?: string) => void;
  onDeleteFile: (id: string) => void;
  onRenameFile: (id: string, newName: string) => void;
  onExportProject: () => void;
  onImportProject?: (file: File) => void;
  onUploadFiles?: (files: FileList | File[]) => void;
  onDownloadFile?: (file: ProjectFile) => void;
  isDarkMode?: boolean;
  width?: number;
  currentLanguage?: LanguageConfig;
  onOpenFeedback?: () => void;
  hasActiveError?: boolean;
}

function normalizeWorkspacePath(p: string): string {
  return (p || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
}

export function resolveCreatedFileName(rawInput: string): string {
  return rawInput.trim();
}

export function buildFileTree(files: ProjectFile[]): {
  rootFiles: ProjectFile[];
  childrenByParent: Record<string, ProjectFile[]>;
  allFoldersMap: Record<string, ProjectFile>;
} {
  const root: ProjectFile[] = [];
  const childrenMap: Record<string, ProjectFile[]> = {};
  const foldersMap: Record<string, ProjectFile> = {};
  const folderByPath: Record<string, ProjectFile> = {};

  for (const f of files) {
    if (f.isFolder) {
      foldersMap[f.id] = f;
      const normFolder = normalizeWorkspacePath(f.path || f.name);
      if (normFolder) {
        folderByPath[normFolder] = f;
      }
    }
  }

  for (const f of files) {
    let pId = f.parentId && f.parentId !== f.id && foldersMap[f.parentId] ? f.parentId : undefined;
    if (!pId && f.path) {
      const norm = normalizeWorkspacePath(f.path);
      const lastSlash = norm.lastIndexOf('/');
      if (lastSlash > 0) {
        const candidate = folderByPath[norm.slice(0, lastSlash)];
        if (candidate && candidate.id !== f.id) {
          pId = candidate.id;
        }
      }
    }

    if (!pId) {
      root.push(f);
    } else {
      if (!childrenMap[pId]) childrenMap[pId] = [];
      childrenMap[pId].push(f);
    }
  }

  const sortFn = (a: ProjectFile, b: ProjectFile) => {
    if (a.isFolder && !b.isFolder) return -1;
    if (!a.isFolder && b.isFolder) return 1;
    return a.name.localeCompare(b.name);
  };

  root.sort(sortFn);
  Object.keys(childrenMap).forEach((key) => {
    childrenMap[key].sort(sortFn);
  });

  return { rootFiles: root, childrenByParent: childrenMap, allFoldersMap: foldersMap };
}

export const FileExplorer: React.FC<FileExplorerProps> = ({
  files,
  activeFileId,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  onRenameFile,
  onExportProject,
  onImportProject,
  onUploadFiles,
  onDownloadFile,
  isDarkMode = true,
  width,
  currentLanguage,
  onOpenFeedback,
  hasActiveError = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [isCreating, setIsCreating] = useState<{
    type: 'file' | 'folder';
    parentFolderId?: string;
  } | null>(null);
  const [createInput, setCreateInput] = useState('');
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const isFinishingCreateRef = useRef(false);

  // Group files by parentId or path fallback
  const { rootFiles, childrenByParent, allFoldersMap } = useMemo(() => buildFileTree(files), [files]);

  const toggleFolder = (folderId: string) => {
    setExpandedFolders((prev) => ({
      ...prev,
      [folderId]: !prev[folderId],
    }));
    setSelectedFolderId(folderId);
  };

  const handleStartCreate = (type: 'file' | 'folder', parentFolderId?: string) => {
    const validParentId = parentFolderId && allFoldersMap[parentFolderId] ? parentFolderId : undefined;
    if (validParentId) {
      setExpandedFolders((prev) => ({ ...prev, [validParentId]: true }));
      setSelectedFolderId(validParentId);
    } else if (parentFolderId || (selectedFolderId && !allFoldersMap[selectedFolderId])) {
      setSelectedFolderId(null);
    }
    isFinishingCreateRef.current = false;
    setIsCreating({ type, parentFolderId: validParentId });
    if (type === 'folder') {
      setCreateInput('new_folder');
    } else {
      setCreateInput('');
    }
  };

  const handleCancelCreate = () => {
    isFinishingCreateRef.current = true;
    setIsCreating(null);
    setCreateInput('');
  };

  const handleFinishCreate = () => {
    if (isFinishingCreateRef.current || !isCreating) return;
    isFinishingCreateRef.current = true;

    const finalName = resolveCreatedFileName(createInput);
    if (finalName) {
      onCreateFile(finalName, isCreating.type === 'folder', isCreating.parentFolderId);
      if (isCreating.parentFolderId) {
        setExpandedFolders((prev) => ({
          ...prev,
          [isCreating.parentFolderId!]: true,
        }));
      }
    }
    setIsCreating(null);
    setCreateInput('');
  };

  const handleStartRename = (file: ProjectFile) => {
    setEditingId(file.id);
    setNewName(file.name);
  };

  const handleFinishRename = (id: string) => {
    if (newName.trim()) {
      onRenameFile(id, newName.trim());
    }
    setEditingId(null);
  };

  const renderFileIcon = (fileName: string, isActive: boolean) => {
    const detected = detectLanguageFromFilename(fileName);
    if (detected) {
      return <LanguageIcon languageId={detected} size={14} className="flex-shrink-0" />;
    }
    return <FileCode className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-[#FF9100]' : 'text-[#A1A1AA]'}`} />;
  };

  // Recursive Item Renderer
  const renderItem = (file: ProjectFile, depth = 0, visited: Set<string> = new Set()): React.ReactNode => {
    if (visited.has(file.id)) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(file.id);

    const isActive = file.id === activeFileId;
    const isFolder = !!file.isFolder;
    const isExpanded = isFolder ? !!expandedFolders[file.id] : false;
    const isEditing = editingId === file.id;
    const isCreatingInside = isCreating && isCreating.parentFolderId === file.id;
    const children = childrenByParent[file.id] || [];

    // Filter by search term if provided
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchesSelf = file.name.toLowerCase().includes(term);
      const seen = new Set<string>([file.id]);
      const matchesChild = isFolder && (function checkChildren(pid: string): boolean {
        const sub = childrenByParent[pid] || [];
        return sub.some((c) => {
          if (seen.has(c.id)) return false;
          seen.add(c.id);
          return c.name.toLowerCase().includes(term) || (c.isFolder && checkChildren(c.id));
        });
      })(file.id);

      if (!matchesSelf && !matchesChild) return null;
    }

    const paddingLeft = depth * 14 + 10;

    return (
      <div key={file.id} className="flex flex-col">
        {/* Row Element */}
        <div
          onClick={() => {
            if (isFolder) {
              toggleFolder(file.id);
            } else {
              onSelectFile(file.id);
            }
          }}
          style={{ paddingLeft: `${paddingLeft}px` }}
          className={`group flex items-center justify-between pr-2 py-1.5 rounded cursor-pointer transition select-none ${
            isActive && !isFolder
              ? isDarkMode
                ? 'bg-[#181920] text-[#FF9100] font-medium border-l-2 border-[#FF9100]'
                : 'bg-[#ffffff] text-[#0f172a] font-medium border-l-2 border-[#FF9100]'
              : selectedFolderId === file.id && isFolder
                ? isDarkMode
                  ? 'bg-[#15161C] text-[#F5F5F5]'
                  : 'bg-zinc-200/70 text-zinc-900'
                : isDarkMode
                  ? 'text-[#A1A1AA] hover:bg-[#15161C] hover:text-[#F5F5F5]'
                  : 'text-gray-700 hover:bg-[#f1f5f9] hover:text-gray-900'
          }`}
        >
          <div className="flex items-center space-x-1.5 truncate flex-1 min-w-0 mr-1">
            {isFolder ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFolder(file.id);
                  }}
                  className={`p-0.5 rounded ${
                    isDarkMode
                      ? 'hover:bg-[#22242D] text-[#A1A1AA] hover:text-[#F5F5F5]'
                      : 'hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 flex-shrink-0 text-[#A1A1AA]" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 flex-shrink-0 text-[#A1A1AA]" />
                  )}
                </button>
                {isExpanded ? (
                  <FolderOpen className="w-3.5 h-3.5 text-[#F59E0B] flex-shrink-0" />
                ) : (
                  <Folder className="w-3.5 h-3.5 text-[#F59E0B] flex-shrink-0" />
                )}
              </>
            ) : (
              <span className="ml-4 flex-shrink-0">
                {renderFileIcon(file.name, isActive)}
              </span>
            )}

            {isEditing ? (
              <input
                type="text"
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleFinishRename(file.id);
                  if (e.key === 'Escape') setEditingId(null);
                }}
                onBlur={() => handleFinishRename(file.id)}
                onClick={(e) => e.stopPropagation()}
                className={`px-1.5 py-0.5 rounded text-xs border border-[#FF9100] focus:outline-none font-mono w-full ${
                  isDarkMode ? 'bg-[#0B0C0E] text-[#F5F5F5]' : 'bg-white text-zinc-900'
                }`}
              />
            ) : (
              <span className="truncate text-xs font-mono">{file.name}</span>
            )}
          </div>

          {/* Action Buttons on Hover / Focus */}
          <div className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 flex items-center space-x-0.5 flex-shrink-0">
            {isFolder && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStartCreate('file', file.id);
                  }}
                  className={`p-1 rounded transition ${
                    isDarkMode ? 'hover:bg-[#22242D] text-[#A1A1AA] hover:text-[#FF9100]' : 'hover:bg-zinc-200 text-zinc-500 hover:text-amber-600'
                  }`}
                  title={`New file inside ${file.name}`}
                >
                  <FilePlus className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStartCreate('folder', file.id);
                  }}
                  className={`p-1 rounded transition ${
                    isDarkMode ? 'hover:bg-[#22242D] text-[#A1A1AA] hover:text-[#F59E0B]' : 'hover:bg-zinc-200 text-zinc-500 hover:text-amber-600'
                  }`}
                  title={`New subfolder inside ${file.name}`}
                >
                  <FolderPlus className="w-3 h-3" />
                </button>
              </>
            )}
            {!isFolder && onDownloadFile && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDownloadFile(file);
                }}
                className={`p-1 rounded transition ${
                  isDarkMode ? 'hover:bg-[#22242D] text-[#A1A1AA] hover:text-[#10B981]' : 'hover:bg-zinc-200 text-zinc-500 hover:text-emerald-600'
                }`}
                title={`Download ${file.name}`}
              >
                <Download className="w-3 h-3" />
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleStartRename(file);
              }}
              className={`p-1 rounded transition ${
                isDarkMode ? 'hover:bg-[#22242D] text-[#A1A1AA] hover:text-[#F5F5F5]' : 'hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900'
              }`}
              title="Rename"
            >
              <Edit2 className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDeleteFile(file.id);
              }}
              className={`p-1 rounded transition ${
                isDarkMode ? 'hover:bg-rose-900/40 text-[#A1A1AA] hover:text-[#F43F5E]' : 'hover:bg-rose-100 text-zinc-500 hover:text-rose-600'
              }`}
              title={isFolder ? 'Delete folder and contents' : 'Delete file'}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Children & Inner Creation Container */}
        {isFolder && isExpanded && (
          <div className="flex flex-col">
            {/* Inline creation input inside this folder */}
            {isCreatingInside && (
              <div 
                style={{ paddingLeft: `${(depth + 1) * 14 + 24}px` }}
                className={`flex items-center space-x-1.5 pr-2 py-1 my-0.5 rounded border border-[#FF9100]/60 ${
                  isDarkMode ? 'bg-[#181920]' : 'bg-[#ffffff]'
                }`}
              >
                {isCreating.type === 'folder' ? (
                  <Folder className="w-3.5 h-3.5 text-[#F59E0B] flex-shrink-0" />
                ) : (
                  <FileCode className="w-3.5 h-3.5 text-[#FF9100] flex-shrink-0" />
                )}
                <input
                  type="text"
                  autoFocus
                  placeholder={isCreating.type === 'folder' ? 'folder_name' : 'filename.ext'}
                  value={createInput}
                  onChange={(e) => setCreateInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleFinishCreate();
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      handleCancelCreate();
                    }
                  }}
                  onBlur={handleFinishCreate}
                  className={`w-full px-1.5 py-0.5 rounded text-xs border border-[#FF9100] focus:outline-none font-mono ${
                    isDarkMode ? 'bg-[#0B0C0E] text-[#F5F5F5]' : 'bg-[#ffffff] text-black'
                  }`}
                />
              </div>
            )}

            {/* Child items */}
            {children.map((child) => renderItem(child, depth + 1, nextVisited))}

            {/* Empty Folder Placeholder / Quick Create Button */}
            {children.length === 0 && !isCreatingInside && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  handleStartCreate('file', file.id);
                }}
                style={{ paddingLeft: `${(depth + 1) * 14 + 24}px` }}
                className="py-1 pr-2 text-[11px] text-gray-500 hover:text-[#ff9100] cursor-pointer flex items-center space-x-1.5 transition select-none group/empty"
                title={`Click to create a new file inside ${file.name}`}
              >
                <FilePlus className="w-3 h-3 text-gray-500 group-hover/empty:text-[#ff9100]" />
                <span className="italic">+ New file</span>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const selectedFolderName = selectedFolderId ? allFoldersMap[selectedFolderId]?.name : null;

  return (
    <div 
      style={width ? { width: `${width}px`, minWidth: `${width}px` } : undefined}
      className={`w-full flex flex-col h-full text-xs select-none transition-colors overflow-hidden ${
        isDarkMode 
          ? 'bg-[#0F0F12] text-zinc-200' 
          : 'bg-[#F8F8FA] text-zinc-800'
      }`}
      onClick={() => {
        // Clicking outside any specific row doesn't reset activeFile, but lets user deselect folder
      }}
    >
      {/* Sidebar Header */}
      <div className={`h-[34px] px-3 border-b flex items-center justify-between shrink-0 transition-colors ${
        isDarkMode ? 'bg-[#0F0F12] border-white/[0.07]' : 'bg-[#F8F8FA] border-black/[0.08]'
      }`}>
        <div className="flex items-center space-x-1.5 truncate">
          <span className={`font-heading font-semibold uppercase tracking-wider text-[11px] ${
            isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'
          }`}>
            Explorer
          </span>
          {selectedFolderName && (
            <span 
              onClick={() => setSelectedFolderId(null)}
              className="text-[10px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 cursor-pointer font-mono truncate max-w-[70px]"
              title={`Selected folder: ${selectedFolderName}. Click to select root.`}
            >
              in /{selectedFolderName}
            </span>
          )}
        </div>

        <div className="flex items-center space-x-0.5">
          <button
            onClick={() => handleStartCreate('file', selectedFolderId || undefined)}
            className={`p-1 rounded transition ${
              isDarkMode ? 'hover:bg-white/[0.06] text-zinc-400 hover:text-zinc-100' : 'hover:bg-black/[0.05] text-zinc-500 hover:text-zinc-900'
            }`}
            title={selectedFolderName ? `New File in ${selectedFolderName}` : 'New File (root)'}
          >
            <FilePlus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleStartCreate('folder', selectedFolderId || undefined)}
            className={`p-1 rounded transition ${
              isDarkMode ? 'hover:bg-white/[0.06] text-zinc-400 hover:text-zinc-100' : 'hover:bg-black/[0.05] text-zinc-500 hover:text-zinc-900'
            }`}
            title={selectedFolderName ? `New Subfolder in ${selectedFolderName}` : 'New Folder (root)'}
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <label
            className={`p-1 rounded transition cursor-pointer ${
              isDarkMode ? 'hover:bg-white/[0.06] text-zinc-400 hover:text-zinc-100' : 'hover:bg-black/[0.05] text-zinc-500 hover:text-zinc-900'
            }`}
            title="Upload Files or ZIP"
          >
            <Upload className="w-3.5 h-3.5" />
            <input 
              type="file" 
              multiple
              className="hidden" 
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  if (onUploadFiles) {
                    onUploadFiles(e.target.files);
                  } else if (onImportProject && e.target.files[0].name.endsWith('.zip')) {
                    onImportProject(e.target.files[0]);
                  }
                }
                e.target.value = ''; // Reset
              }} 
            />
          </label>
          <button
            onClick={onExportProject}
            className={`p-1 rounded transition ${
              isDarkMode ? 'hover:bg-white/[0.06] text-zinc-400 hover:text-zinc-100' : 'hover:bg-black/[0.05] text-zinc-500 hover:text-zinc-900'
            }`}
            title="Export Project (ZIP)"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Search Input */}
      <div className={`px-2.5 py-2 border-b ${
        isDarkMode ? 'border-white/[0.06] bg-[#0F0F12]' : 'border-black/[0.06] bg-[#F8F8FA]'
      }`}>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2 top-1.5" />
          <input
            type="text"
            placeholder="Filter files..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full h-7 pl-7 pr-2 rounded-md text-xs border focus:outline-none focus:border-[#FF9100]/70 transition font-mono ${
              isDarkMode 
                ? 'bg-[#0B0C0E] text-[#F5F5F5] border-[#282A36] placeholder-[#71717A]' 
                : 'bg-white text-zinc-900 border-black/[0.08] placeholder-zinc-400'
            }`}
          />
        </div>
      </div>

      {/* File Tree List */}
      <div 
        className={`flex-1 overflow-y-auto p-1.5 space-y-0.5 scrollbar-thin scrollbar-thumb-[#252830] scrollbar-track-transparent relative transition-colors ${
          isDraggingOver ? (isDarkMode ? 'bg-[#181920] ring-2 ring-inset ring-[#ff9100]/60' : 'bg-amber-50/50 ring-2 ring-inset ring-[#ff9100]/60') : ''
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(true);
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
          setIsDraggingOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDraggingOver(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            if (onUploadFiles) {
              onUploadFiles(e.dataTransfer.files);
            } else if (onImportProject && e.dataTransfer.files[0].name.endsWith('.zip')) {
              onImportProject(e.dataTransfer.files[0]);
            }
          }
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedFolderId(null);
          }
        }}
      >
        {isDraggingOver && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/75 backdrop-blur-[2px] pointer-events-none p-4 text-center">
            <Upload className="w-6 h-6 text-[#ff9100] animate-bounce mb-2" />
            <span className="text-xs font-semibold text-white font-mono">Drop files or ZIP to upload</span>
            <span className="text-[10px] text-gray-400 mt-1">Preserves directory structure</span>
          </div>
        )}
        {/* Creating new file at root level */}
        {isCreating && !isCreating.parentFolderId && (
          <div className={`flex items-center space-x-1.5 px-2 py-1.5 rounded border border-[#FF9100]/60 ${
            isDarkMode ? 'bg-[#181920]' : 'bg-[#ffffff]'
          }`}>
            {isCreating.type === 'folder' ? (
              <Folder className="w-3.5 h-3.5 text-[#F59E0B] flex-shrink-0" />
            ) : (
              <FileCode className="w-3.5 h-3.5 text-[#FF9100] flex-shrink-0" />
            )}
            <input
              type="text"
              autoFocus
              placeholder={isCreating.type === 'folder' ? 'folder_name' : 'filename.ext'}
              value={createInput}
              onChange={(e) => setCreateInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleFinishCreate();
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  handleCancelCreate();
                }
              }}
              onBlur={handleFinishCreate}
              className={`w-full px-1.5 py-0.5 rounded text-xs border border-[#FF9100] focus:outline-none font-mono ${
                isDarkMode ? 'bg-[#0B0C0E] text-[#F5F5F5]' : 'bg-[#ffffff] text-black'
              }`}
            />
          </div>
        )}

        {/* Empty Workspace State */}
        {files.length === 0 && !isCreating && (
          <div
            data-testid="explorer-empty-state"
            className="px-4 py-10 flex flex-col items-center text-center gap-3"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                isDarkMode
                  ? 'bg-[#181920] border-[#20222A] text-[#FF9100]'
                  : 'bg-amber-50 border-amber-200 text-amber-600'
              }`}
            >
              <FolderPlus className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p
                className={`text-[13px] font-heading font-semibold ${
                  isDarkMode ? 'text-[#F5F5F5]' : 'text-zinc-900'
                }`}
              >
                Let&apos;s create your first project
              </p>
              <p
                className={`text-[11.5px] font-sans leading-relaxed ${
                  isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-500'
                }`}
              >
                Create a file or folder to start coding in Cortex.
              </p>
            </div>
            <div className="flex flex-col w-full gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => handleStartCreate('file')}
                data-testid="explorer-empty-create-file"
                className="w-full h-8 px-3 rounded-md font-sans bg-[#FF9100] hover:bg-[#E68200] text-[#0B0C0E] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <FilePlus className="w-3.5 h-3.5" />
                <span>Create First File</span>
              </button>
              <button
                type="button"
                onClick={() => handleStartCreate('folder')}
                data-testid="explorer-empty-create-folder"
                className={`w-full h-8 px-3 rounded-md font-sans text-[12px] font-medium inline-flex items-center justify-center gap-1.5 border transition-colors ${
                  isDarkMode
                    ? 'bg-[#181920] hover:bg-[#22242D] text-[#F5F5F5] border-[#282A36]'
                    : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-black/[0.08]'
                }`}
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>New Folder</span>
              </button>
            </div>
          </div>
        )}

        {/* Root level items & nested children */}
        {rootFiles.map((file) => renderItem(file, 0))}
      </div>
    </div>
  );
};

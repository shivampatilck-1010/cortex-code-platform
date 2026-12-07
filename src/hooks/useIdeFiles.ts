'use client';

import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { ProjectFile } from '@/lib/execution/types';
import { LanguageConfig, SUPPORTED_LANGUAGES, getLanguageConfig } from '@/config/languages';
import { detectLanguage, detectLanguageFromFilename } from '@/lib/editor/language-detector';
import { zipSync, strToU8 } from 'fflate';
import { SaveStatus } from '@/types/ide';

function toValidTypeIdentifier(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, '_').replace(/^[^a-zA-Z_]+/, '');
  return cleaned || fallback;
}

const KNOWN_EXTENSION_STARTERS: Record<string, (baseName: string, filename: string) => string> = {
  java: (base) =>
    `public class ${toValidTypeIdentifier(base, 'Main')} {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n`,
  cs: (base) =>
    `using System;\n\nnamespace CortexApp {\n    class ${toValidTypeIdentifier(base, 'Program')} {\n        static void Main(string[] args) {\n            Console.WriteLine("Hello, World!");\n        }\n    }\n}\n`,
  cpp: () =>
    `#include <iostream>\n\nint main() {\n    std::cout << "Hello, World!\\n";\n    return 0;\n}\n`,
  cc: () =>
    `#include <iostream>\n\nint main() {\n    std::cout << "Hello, World!\\n";\n    return 0;\n}\n`,
  cxx: () =>
    `#include <iostream>\n\nint main() {\n    std::cout << "Hello, World!\\n";\n    return 0;\n}\n`,
  'c++': () =>
    `#include <iostream>\n\nint main() {\n    std::cout << "Hello, World!\\n";\n    return 0;\n}\n`,
  hpp: (base) => `#pragma once\n\n// ${base} C++ header declarations\n`,
  c: () => `#include <stdio.h>\n\nint main(void) {\n    printf("Hello, World!\\n");\n    return 0;\n}\n`,
  h: (base) => {
    const guard = `${toValidTypeIdentifier(base, 'HEADER').toUpperCase()}_H`;
    return `#ifndef ${guard}\n#define ${guard}\n\n#endif\n`;
  },
  py: () => `# Python 3.14 Script\nprint("Hello, World!")\n`,
  pyw: () => `# Python Script\nprint("Hello, World!")\n`,
  js: () => `// JavaScript (Node.js 22 LTS)\nconsole.log("Hello, World!");\n`,
  mjs: () => `// JavaScript ES Module\nconsole.log("Hello, World!");\n`,
  cjs: () => `// JavaScript CommonJS\nconsole.log("Hello, World!");\n`,
  jsx: () => `// JSX Component\nexport default function App() {\n  return <h1>Hello, World!</h1>;\n}\n`,
  ts: () => `// TypeScript 5.6+ Module\nconst greeting: string = "Hello, World!";\nconsole.log(greeting);\n`,
  mts: () => `// TypeScript ES Module\nconst greeting: string = "Hello, World!";\nconsole.log(greeting);\n`,
  tsx: () => `// TypeScript React Component\nexport default function App() {\n  return <h1>Hello, World!</h1>;\n}\n`,
  rs: () => `fn main() {\n    println!("Hello, World!");\n}\n`,
  go: () => `package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, World!")\n}\n`,
  kt: () => `fun main() {\n    println("Hello, World!")\n}\n`,
  kts: () => `println("Hello, World!")\n`,
  swift: () => `import Foundation\n\nprint("Hello, World!")\n`,
  php: () => `<?php\necho "Hello, World!\\n";\n`,
  rb: () => `# Ruby Script\nputs "Hello, World!"\n`,
  dart: () => `void main() {\n  print('Hello, World!');\n}\n`,
  scala: () => `@main def run(): Unit =\n  println("Hello, World!")\n`,
  sc: () => `println("Hello, World!")\n`,
  hs: () => `main :: IO ()\nmain = putStrLn "Hello, World!"\n`,
  exs: () => `IO.puts("Hello, World!")\n`,
  ex: () => `defmodule Main do\n  def run, do: IO.puts("Hello, World!")\nend\n`,
  fs: () => `[<EntryPoint>]\nlet main _ =\n    printfn "Hello, World!"\n    0\n`,
  fsx: () => `printfn "Hello, World!"\n`,
  r: () => `cat("Hello, World!\\n")\n`,
  sh: () => `#!/bin/bash\necho "Hello, World!"\n`,
  bash: () => `#!/bin/bash\necho "Hello, World!"\n`,
  lua: () => `print("Hello, World!")\n`,
  pl: () => `#!/usr/bin/perl\nuse strict;\nuse warnings;\nprint "Hello, World!\\n";\n`,
  pm: (base) => `package ${toValidTypeIdentifier(base, 'Module')};\nuse strict;\nuse warnings;\n1;\n`,
  html: () => `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Preview</title>\n</head>\n<body>\n  <h1>Hello, World!</h1>\n</body>\n</html>\n`,
  htm: () => `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Preview</title>\n</head>\n<body>\n  <h1>Hello, World!</h1>\n</body>\n</html>\n`,
  css: () => `/* Styles */\nbody {\n  margin: 0;\n  font-family: system-ui, sans-serif;\n}\n`,
  scss: () => `/* SCSS Styles */\nbody {\n  margin: 0;\n}\n`,
  sql: () => `-- SQL Query\nSELECT 1 AS status;\n`,
  json: () => `{\n  "name": "cortex-project",\n  "version": "1.0.0"\n}\n`,
  yaml: () => `# YAML Configuration\nname: cortex-project\nversion: 1.0.0\n`,
  yml: () => `# YAML Configuration\nname: cortex-project\nversion: 1.0.0\n`,
  toml: () => `# TOML Configuration\nname = "cortex-project"\nversion = "1.0.0"\n`,
  ini: () => `[cortex]\nversion = 1.0.0\n`,
  xml: () => `<?xml version="1.0" encoding="UTF-8"?>\n<root />\n`,
  svg: () => `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"></svg>\n`,
  md: (base) => `# ${base}\n\n`,
  markdown: (base) => `# ${base}\n\n`,
  txt: () => ``,
  log: () => ``,
};

export function getStarterContentForFile(filename: string, langConfig?: LanguageConfig): string {
  const dotIdx = filename.lastIndexOf('.');
  const ext = dotIdx !== -1 ? filename.substring(dotIdx + 1).toLowerCase() : '';
  const baseName = dotIdx > 0 ? filename.substring(0, dotIdx) : filename || 'main';

  if (ext && KNOWN_EXTENSION_STARTERS[ext]) {
    return KNOWN_EXTENSION_STARTERS[ext](baseName, filename);
  }

  const extLangId = detectLanguageFromFilename(filename);
  if (extLangId) {
    return getLanguageConfig(extLangId).starterCode || '';
  }

  if (!ext && !extLangId) {
    return '';
  }

  if (dotIdx !== -1 && !langConfig) {
    return '';
  }

  return langConfig?.starterCode || '';
}

/**
 * Returns true if the current buffer is empty or still equals an unmodified
 * starter/boilerplate template (so renaming a file extension or switching
 * languages can cleanly refresh the template without discarding user code).
 */
export function isUntouchedStarterCode(content: string, currentFilename?: string): boolean {
  const normalized = content.replace(/\r\n/g, '\n').trim();
  if (!normalized) return true;

  for (const lang of SUPPORTED_LANGUAGES) {
    if (lang.starterCode.replace(/\r\n/g, '\n').trim() === normalized) {
      return true;
    }
    const fromDefault = getStarterContentForFile(lang.defaultFileName, lang).replace(/\r\n/g, '\n').trim();
    if (fromDefault && fromDefault === normalized) {
      return true;
    }
  }

  if (currentFilename) {
    const extId = detectLanguageFromFilename(currentFilename);
    const cfg = extId ? getLanguageConfig(extId) : undefined;
    const forFile = getStarterContentForFile(currentFilename, cfg).replace(/\r\n/g, '\n').trim();
    if (forFile && forFile === normalized) {
      return true;
    }
  }

  for (const builder of Object.values(KNOWN_EXTENSION_STARTERS)) {
    const sample = builder('main', 'main.tmp').replace(/\r\n/g, '\n').trim();
    if (sample && sample === normalized) {
      return true;
    }
  }

  // Also catch legacy hardcoded Python 3.12+ default boilerplate across workspaces
  if (
    normalized.startsWith('# Universal Online Platform - ') &&
    normalized.split('\n').length <= 24
  ) {
    return true;
  }
  if (normalized === '# Python Script\nprint("Hello, World!")') {
    return true;
  }

  return false;
}

export interface UseIdeFilesOptions {
  projectId: string | null;
  initialFiles?: ProjectFile[];
  initialLanguage?: LanguageConfig;
}

export function useIdeFiles({ projectId, initialFiles, initialLanguage }: UseIdeFilesOptions) {
  const defaultLang = initialLanguage || getLanguageConfig('cpp');
  const [currentLang, setCurrentLang] = useState<LanguageConfig>(defaultLang);

  const defaultFiles: ProjectFile[] = initialFiles || [
    {
      id: 'main',
      name: defaultLang.defaultFileName,
      path: `/${defaultLang.defaultFileName}`,
      content: defaultLang.starterCode,
      isOpen: true,
    },
    {
      id: 'readme',
      name: 'README.md',
      path: '/README.md',
      content: '# Cortex Project\n\nWelcome to Cortex Cloud IDE.\n',
      isOpen: false,
    },
  ];

  const [files, setFiles] = useState<ProjectFile[]>(defaultFiles);
  const [activeFileId, setActiveFileId] = useState<string>(defaultFiles[0].id);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');

  const [fileLanguageOverrides, setFileLanguageOverrides] = useState<Record<string, string>>({});
  const lastFetchTimestampRef = useRef<Record<string, number>>({});
  const saveDebounceTimeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    return () => {
      saveDebounceTimeoutsRef.current.forEach((timer) => clearTimeout(timer));
      saveDebounceTimeoutsRef.current.clear();
    };
  }, []);

  const activeFile = useMemo(() => {
    return files.find((f) => f.id === activeFileId) || files.find((f) => !f.isFolder) || null;
  }, [files, activeFileId]);

  const handleSelectFile = useCallback((fileId: string) => {
    const file = files.find((f) => f.id === fileId);
    if (!file || file.isFolder) return;

    setActiveFileId(fileId);
    const override = fileLanguageOverrides[fileId];
    const detectedLangId = override || detectLanguage(file.name, file.content, undefined, currentLang.id);
    const newLang = getLanguageConfig(detectedLangId);
    if (newLang) {
      setCurrentLang(newLang);
    }
  }, [files, fileLanguageOverrides, currentLang.id]);

  const handleContentChange = useCallback((newContent: string) => {
    const targetFileId = activeFileId;
    setFiles((prev) =>
      prev.map((f) => (f.id === targetFileId ? { ...f, content: newContent } : f))
    );
    setSaveStatus('saving');

    const existingTimeout = saveDebounceTimeoutsRef.current.get(targetFileId);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }

    const timeoutId = setTimeout(async () => {
      saveDebounceTimeoutsRef.current.delete(targetFileId);
      if (projectId && targetFileId) {
        try {
          const res = await fetch(`/api/v1/projects/${projectId}/files/${targetFileId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              content: newContent,
              expectedUpdatedAt: lastFetchTimestampRef.current[targetFileId],
            }),
          });
          if (res.status === 409) {
            setSaveStatus('conflict');
            return;
          }
          if (!res.ok) {
            setSaveStatus('error');
            return;
          }
          const data = await res.json().catch(() => null);
          if (typeof data?.file?.updatedAt === 'number') {
            lastFetchTimestampRef.current[targetFileId] = data.file.updatedAt;
          }
        } catch {
          setSaveStatus('error');
          return;
        }
      }
      setSaveStatus('saved');
    }, 800);

    saveDebounceTimeoutsRef.current.set(targetFileId, timeoutId);
  }, [activeFileId, projectId]);

  const handleForceSave = useCallback(async () => {
    if (activeFileId) {
      const existingTimeout = saveDebounceTimeoutsRef.current.get(activeFileId);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
        saveDebounceTimeoutsRef.current.delete(activeFileId);
      }
    }
    setSaveStatus('saving');
    if (projectId && activeFileId && activeFile) {
      try {
        const res = await fetch(`/api/v1/projects/${projectId}/files/${activeFileId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: activeFile.content,
            expectedUpdatedAt: lastFetchTimestampRef.current[activeFileId],
          }),
        });
        if (res.status === 409) {
          setSaveStatus('conflict');
          return;
        }
        if (!res.ok) {
          setSaveStatus('error');
          return;
        }
        const data = await res.json().catch(() => null);
        if (typeof data?.file?.updatedAt === 'number') {
          lastFetchTimestampRef.current[activeFileId] = data.file.updatedAt;
        }
      } catch {
        setSaveStatus('error');
        return;
      }
    }
    setSaveStatus('saved');
  }, [projectId, activeFileId, activeFile]);

  const handleCreateFile = useCallback(
    async (name: string, isFolder?: boolean, parentFolderId?: string) => {
      const parent = parentFolderId ? files.find((f) => f.id === parentFolderId) : null;
      const parentPath = parent ? parent.path.replace(/\/$/, '') : '';
      const extLangId = detectLanguageFromFilename(name);
      const detectedLangId = extLangId || 'plaintext';
      const detectedLang = getLanguageConfig(detectedLangId);
      const starter = extLangId ? getStarterContentForFile(name, detectedLang) : getStarterContentForFile(name);
      const initialContent = isFolder ? '' : starter;
      const path = parent ? `${parentPath}/${name}` : `/${name}`;

      if (projectId) {
        try {
          const res = await fetch(`/api/v1/projects/${projectId}/files`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name,
              path,
              content: initialContent,
              isFolder,
              parentId: parentFolderId,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            const newF = data.file;
            setFiles((prev) => [...prev, newF]);
            if (newF.updatedAt) lastFetchTimestampRef.current[newF.id] = newF.updatedAt;
            if (!isFolder) {
              setActiveFileId(newF.id);
              if (extLangId) {
                setCurrentLang(detectedLang);
              }
            }
            return;
          }
        } catch (e) {
          console.error(e);
        }
      }

      const newF: ProjectFile = {
        id: `f_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name,
        path,
        content: initialContent,
        isFolder,
        parentId: parentFolderId,
      };
      setFiles((prev) => [...prev, newF]);
      if (!isFolder) {
        setActiveFileId(newF.id);
        if (extLangId) {
          setCurrentLang(detectedLang);
        }
      }
    },
    [files, projectId]
  );

  const handleDeleteFile = useCallback(
    async (id: string) => {
      const targetFile = files.find((f) => f.id === id);
      const targetPrefix =
        targetFile?.isFolder && targetFile.path
          ? `${targetFile.path.replace(/\/$/, '')}/`
          : null;

      const toDeleteSet = new Set<string>([id]);
      let added = true;
      while (added) {
        added = false;
        for (const f of files) {
          if (toDeleteSet.has(f.id)) continue;
          if (
            (f.parentId && toDeleteSet.has(f.parentId)) ||
            (targetPrefix && f.path && f.path.startsWith(targetPrefix))
          ) {
            toDeleteSet.add(f.id);
            added = true;
          }
        }
      }
      const toDelete = Array.from(toDeleteSet);

      for (const delId of toDeleteSet) {
        const pendingTimer = saveDebounceTimeoutsRef.current.get(delId);
        if (pendingTimer) {
          clearTimeout(pendingTimer);
          saveDebounceTimeoutsRef.current.delete(delId);
        }
        delete lastFetchTimestampRef.current[delId];
      }

      if (projectId) {
        await Promise.allSettled(
          toDelete.map((delId) =>
            fetch(`/api/v1/projects/${projectId}/files/${delId}`, { method: 'DELETE' }).catch((e) => {
              console.error(e);
            })
          )
        );
      }

      setFiles((prev) => prev.filter((f) => !toDeleteSet.has(f.id)));
      if (toDeleteSet.has(activeFileId)) {
        const remaining = files.filter((f) => !toDeleteSet.has(f.id) && !f.isFolder);
        if (remaining[0]) handleSelectFile(remaining[0].id);
        else setActiveFileId('');
      }
    },
    [files, projectId, activeFileId, handleSelectFile]
  );

  const handleRenameFile = useCallback(
    async (id: string, newName: string) => {
      const pendingTimer = saveDebounceTimeoutsRef.current.get(id);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        saveDebounceTimeoutsRef.current.delete(id);
      }

      const f = files.find((x) => x.id === id);
      const cleanPath = f ? f.path.replace(/\/+$/, '') : '';
      const parentPath = cleanPath ? cleanPath.substring(0, cleanPath.lastIndexOf('/')) : '';
      const newPath = parentPath === '' ? `/${newName}` : `${parentPath}/${newName}`;

      const oldPrefix = f?.isFolder && f.path ? `${f.path.replace(/\/$/, '')}/` : null;
      const newPrefix = f?.isFolder ? `${newPath.replace(/\/$/, '')}/` : null;

      const updatedDescendants: Array<{ id: string; path: string }> = [];
      if (oldPrefix && newPrefix) {
        for (const file of files) {
          if (file.id !== id && file.path && file.path.startsWith(oldPrefix)) {
            updatedDescendants.push({
              id: file.id,
              path: `${newPrefix}${file.path.slice(oldPrefix.length)}`,
            });
          }
        }
      }

      if (projectId) {
        try {
          const renameRes = await fetch(`/api/v1/projects/${projectId}/files/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newName, path: newPath }),
          });
          if (renameRes.ok) {
            const renameData = await renameRes.json().catch(() => null);
            if (typeof renameData?.file?.updatedAt === 'number') {
              lastFetchTimestampRef.current[id] = renameData.file.updatedAt;
            }
          }
          if (updatedDescendants.length > 0) {
            await Promise.allSettled(
              updatedDescendants.map((desc) =>
                fetch(`/api/v1/projects/${projectId}/files/${desc.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ path: desc.path }),
                }).then(async (res) => {
                  if (res.ok) {
                    const descData = await res.json().catch(() => null);
                    if (typeof descData?.file?.updatedAt === 'number') {
                      lastFetchTimestampRef.current[desc.id] = descData.file.updatedAt;
                    }
                  }
                })
              )
            );
          }
        } catch (e) {
          console.error(e);
        }
      }

      if (id === activeFileId && f && !f.isFolder) {
        const detected = detectLanguage(newName, f.content, undefined, currentLang.id);
        const conf = getLanguageConfig(detected);
        if (conf) {
          setCurrentLang(conf);
        }
      }

      const descendantPathMap = new Map(updatedDescendants.map((d) => [d.id, d.path]));
      setFiles((prev) =>
        prev.map((file) => {
          if (file.id === id) {
            return { ...file, name: newName, path: newPath };
          }
          const nextDescPath = descendantPathMap.get(file.id);
          if (nextDescPath) {
            return { ...file, path: nextDescPath };
          }
          return file;
        })
      );
    },
    [files, projectId, activeFileId, currentLang.id]
  );

  const handleDownloadFile = useCallback((file: ProjectFile) => {
    if (file.isFolder) return;
    const content = file.id === activeFileId && activeFile ? activeFile.content : (file.content || '');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [activeFileId, activeFile]);

  const handleExportProject = useCallback(() => {
    const zipData: Record<string, Uint8Array> = {};
    files.forEach((f) => {
      if (!f.isFolder) {
        const cleanPath = f.path.replace(/^\/+/, '') || f.name;
        const content = f.id === activeFileId && activeFile ? activeFile.content : (f.content || '');
        zipData[cleanPath] = strToU8(content);
      }
    });
    const zipped = zipSync(zipData);
    const blob = new Blob([zipped as any], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const dl = document.createElement('a');
    dl.href = url;
    dl.download = `${projectId || 'cortex-project'}.zip`;
    document.body.appendChild(dl);
    dl.click();
    document.body.removeChild(dl);
    URL.revokeObjectURL(url);
  }, [files, activeFileId, activeFile, projectId]);

  return {
    files,
    setFiles,
    activeFileId,
    setActiveFileId,
    activeFile,
    currentLang,
    setCurrentLang,
    saveStatus,
    setSaveStatus,
    handleSelectFile,
    handleContentChange,
    handleForceSave,
    handleCreateFile,
    handleDeleteFile,
    handleRenameFile,
    handleDownloadFile,
    handleExportProject,
    lastFetchTimestampRef,
  };
}

'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  Globe, 
  RotateCw, 
  ExternalLink, 
  Smartphone, 
  Tablet, 
  Monitor, 
  ShieldCheck,
  Terminal
} from 'lucide-react';
import { ProjectFile } from '@/lib/execution/types';

interface WebPreviewPanelProps {
  files: ProjectFile[];
  isDarkMode?: boolean;
}

export const WebPreviewPanel: React.FC<WebPreviewPanelProps> = ({ files, isDarkMode = true }) => {
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [reloadKey, setReloadKey] = useState(0);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Find HTML, CSS, JS files
  const htmlFile = files.find((f) => f.name.endsWith('.html')) || files.find((f) => f.name === 'index.html');
  const cssFile = files.find((f) => f.name.endsWith('.css'));
  const jsFile = files.find((f) => f.name.endsWith('.js') || f.name.endsWith('.ts'));

  const safeCss = (cssFile ? cssFile.content : "body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; padding: 1.5rem; background: #fafafa; color: #111; }")
    .replace(/<\/style/gi, '<\\/style');
  const safeJs = (jsFile ? jsFile.content : `
            document.getElementById('btn')?.addEventListener('click', () => {
              console.log('Test button clicked at ' + new Date().toLocaleTimeString());
            });
          `).replace(/<\/script/gi, '<\\/script');

  const bundledDoc = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          ${safeCss}
        </style>
      </head>
      <body>
        ${htmlFile ? htmlFile.content : `
          <div style="text-align: center; margin-top: 50px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; color: #71717A;">
            <h3 style="color: #0B0C0E; font-family: 'Outfit', 'Inter', sans-serif; margin-bottom: 8px;">Web Preview</h3>
            <p style="font-size: 14px; margin-bottom: 20px;">Add an <code>index.html</code> file to your workspace to preview custom HTML, CSS, and JavaScript.</p>
            <button id="btn" style="padding: 8px 16px; background: #FF9100; color: #0B0C0E; font-weight: 600; border: none; border-radius: 6px; cursor: pointer;">
              Test Click
            </button>
          </div>
        `}
        <script>
          (function() {
            const oldLog = console.log;
            console.log = function(...args) {
              window.parent.postMessage({ type: 'PREVIEW_CONSOLE', log: args.join(' ') }, '*');
              oldLog.apply(console, args);
            };
          })();
          ${safeJs}
        </script>
      </body>
    </html>
  `;

  useEffect(() => {
    const handleMsg = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      if (e.data?.type === 'PREVIEW_CONSOLE') {
        setConsoleLogs((prev) => [...prev.slice(-20), `[Browser Console]: ${String(e.data.log ?? '')}`]);
      }
    };
    window.addEventListener('message', handleMsg);
    return () => window.removeEventListener('message', handleMsg);
  }, []);

  const handleOpenInNewTab = () => {
    if (typeof window === 'undefined') return;
    const escapedSrcDoc = bundledDoc
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const wrapperHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Cortex Sandboxed Preview</title><style>html,body,iframe{margin:0;padding:0;width:100%;height:100%;border:0;}</style></head><body><iframe sandbox="allow-scripts allow-modals" srcdoc="${escapedSrcDoc}"></iframe></body></html>`;
    const blob = new Blob([wrapperHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  return (
    <div className={`h-full flex flex-col font-sans select-none overflow-hidden transition-colors duration-200 ${
      isDarkMode ? 'bg-[#0C0C0E]' : 'bg-[#F4F4F6]'
    }`}>
      {/* Browser Bar */}
      <div className={`px-3 py-1.5 border-b flex items-center justify-between text-xs font-mono transition-colors duration-200 ${
        isDarkMode ? 'bg-[#0F0F12] border-[#20222A]' : 'bg-[#FFFFFF] border-black/[0.08]'
      }`}>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className={`p-1 rounded transition ${isDarkMode ? 'text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#181920]' : 'text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05]'}`}
            title="Reload Preview"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <div className={`flex items-center space-x-1.5 px-2 py-0.5 rounded text-[11px] w-64 truncate border ${
            isDarkMode ? 'bg-[#0B0C0E] border-[#282A36] text-[#A1A1AA]' : 'bg-[#F8F8FA] border-black/[0.08] text-zinc-700'
          }`}>
            <ShieldCheck className="w-3.5 h-3.5 text-[#10B981] flex-shrink-0" />
            <span className="truncate">http://localhost:3000/preview</span>
          </div>
        </div>

        {/* Viewport Width Controls */}
        <div className="flex items-center space-x-1">
          <button
            onClick={() => setDevice('desktop')}
            className={`p-1 rounded transition ${
              device === 'desktop'
                ? isDarkMode ? 'bg-[#181920] text-[#FF9100]' : 'bg-black/[0.06] text-[#FF9100]'
                : isDarkMode ? 'text-[#71717A] hover:text-[#A1A1AA]' : 'text-zinc-500 hover:text-zinc-900'
            }`}
            title="Desktop View (100%)"
          >
            <Monitor className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setDevice('tablet')}
            className={`p-1 rounded transition ${
              device === 'tablet'
                ? isDarkMode ? 'bg-[#181920] text-[#FF9100]' : 'bg-black/[0.06] text-[#FF9100]'
                : isDarkMode ? 'text-[#71717A] hover:text-[#A1A1AA]' : 'text-zinc-500 hover:text-zinc-900'
            }`}
            title="Tablet View (768px)"
          >
            <Tablet className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setDevice('mobile')}
            className={`p-1 rounded transition ${
              device === 'mobile'
                ? isDarkMode ? 'bg-[#181920] text-[#FF9100]' : 'bg-black/[0.06] text-[#FF9100]'
                : isDarkMode ? 'text-[#71717A] hover:text-[#A1A1AA]' : 'text-zinc-500 hover:text-zinc-900'
            }`}
            title="Mobile View (375px)"
          >
            <Smartphone className="w-3.5 h-3.5" />
          </button>
          <div className={`h-3.5 w-[1px] mx-1 ${isDarkMode ? 'bg-[#20222A]' : 'bg-black/[0.08]'}`} />
          <button
            onClick={handleOpenInNewTab}
            className={`p-1 rounded transition ${isDarkMode ? 'text-[#A1A1AA] hover:text-[#F5F5F5] hover:bg-[#181920]' : 'text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05]'}`}
            title="Open Live Preview in New Window"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Frame Container */}
      <div className={`flex-1 flex justify-center items-center overflow-auto p-2 transition-colors duration-200 ${
        isDarkMode ? 'bg-[#0B0C0E]' : 'bg-[#F4F4F6]'
      }`}>
        <div
          className={`h-full bg-white transition-all shadow-xl rounded overflow-hidden ${
            device === 'desktop' ? 'w-full' : device === 'tablet' ? 'w-[768px]' : 'w-[375px]'
          }`}
        >
          <iframe
            ref={iframeRef}
            key={reloadKey}
            title="Live Web Application Sandbox"
            srcDoc={bundledDoc}
            sandbox="allow-scripts allow-modals"
            className="w-full h-full border-0"
          />
        </div>
      </div>

      {/* Console Drawer */}
      {consoleLogs.length > 0 && (
        <div className={`h-20 border-t p-2 text-[11px] font-mono overflow-y-auto transition-colors duration-200 ${
          isDarkMode ? 'bg-[#0F0F12] border-[#20222A] text-[#A1A1AA]' : 'bg-[#FFFFFF] border-black/[0.08] text-zinc-700'
        }`}>
          {consoleLogs.map((log, i) => (
            <div key={i} className="leading-tight">{log}</div>
          ))}
        </div>
      )}
    </div>
  );
};

'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Play, 
  Layers, 
  Variable, 
  Terminal, 
  AlertCircle, 
  Database, 
  Cpu, 
  RefreshCw, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw,
  Target,
  CheckCircle2,
  HelpCircle,
  X,
  ArrowRight
} from 'lucide-react';
import { TraceSession, ExecutionStateSnapshot, StructureHint, TraceEvent, VariableRecord } from '@/lib/visualization/types';
import { reconstructState } from '@/lib/visualization/state-engine';
import { hasTracingSupport, LANGUAGE_SUPPORT_MATRIX } from '@/lib/visualization/registry';
import '@/lib/visualization/adapters';
import { VariableInspector } from './VariableInspector';
import { CallStackInspector } from './CallStackInspector';
import { StructureRenderer, SelectedElementInfo } from './StructureRenderer';
import { TimelineControls } from './TimelineControls';

const EMPTY_EVENTS: TraceEvent[] = [];

interface CodeVisualizationWorkspaceProps {
  traceSession: TraceSession | null;
  isLoading: boolean;
  language: string;
  sourceCode: string;
  onRunTrace: () => void;
  onStepChange?: (line: number) => void;
  showSourcePane?: boolean;
  activeFileName?: string;
  isDarkMode?: boolean;
}

export const CodeVisualizationWorkspace: React.FC<CodeVisualizationWorkspaceProps> = ({
  traceSession,
  isLoading,
  language,
  sourceCode,
  onRunTrace,
  onStepChange,
  showSourcePane = false,
  activeFileName,
  isDarkMode = true,
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'canvas' | 'state' | 'callstack' | 'output'>('canvas');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [selectedElement, setSelectedElement] = useState<SelectedElementInfo | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  
  // Optional Restrained Gamification: Prediction Challenge Mode
  const [isPredictionMode, setIsPredictionMode] = useState<boolean>(false);
  const [predictionAnswered, setPredictionAnswered] = useState<boolean>(false);
  const [isPredictionCorrect, setIsPredictionCorrect] = useState<boolean | null>(null);
  const [predictionRevealed, setPredictionRevealed] = useState<boolean>(false);

  const events = traceSession?.events ?? EMPTY_EVENTS;
  const totalSteps = events.length;

  // Reset step index, playback, and selection when a new trace session or active file arrives
  useEffect(() => {
    setCurrentStepIndex(0);
    setIsPlaying(false);
    setSelectedElement(null);
    setPredictionAnswered(false);
    setIsPredictionCorrect(null);
    setPredictionRevealed(false);
  }, [traceSession?.sessionId, traceSession, activeFileName]);

  // Reconstruct deterministic execution state at currentStepIndex + merge event structureHints & enhanced Python/JS/TS extractors
  const snapshot: ExecutionStateSnapshot = useMemo(() => {
    const base = reconstructState(events, currentStepIndex);
    if (!events || events.length === 0) return base;

    const slicedEvents = events.slice(0, currentStepIndex + 1);

    // 1. Collect latest structureHint emitted directly on TraceEvents (e.g. cpp-tracer, sql-visualizer)
    const eventHintsByKey = new Map<string, StructureHint>();
    for (const ev of slicedEvents) {
      if (ev.structureHint) {
        const nameKey =
          ev.structureHint.data?.name ||
          ev.structureHint.data?.functionName ||
          ev.structureHint.category;
        const key = `${ev.structureHint.category}:${nameKey}`;
        eventHintsByKey.set(key, ev.structureHint);
      }
    }

    // 2. Build interactive recursion call-tree from function_call / function_return events (Python/JS/TS/C++)
    const hasEventRecursionNodes = Array.from(eventHintsByKey.values()).some(
      (h) => h.category === 'recursion' && Array.isArray(h.data?.nodes) && h.data.nodes.length > 0
    );

    let extractedRecursionHint: StructureHint | null = null;
    if (!hasEventRecursionNodes) {
      const recNodes: Array<{
        id: string;
        label: string;
        functionName: string;
        args: Record<string, any>;
        returnValue?: any;
        depth: number;
        parentId?: string;
        status: 'active' | 'returned';
        line: number;
      }> = [];
      const activeStack: Array<{ id: string; functionName: string }> = [];
      const nestedCounts: Record<string, number> = {};
      const totalCounts: Record<string, number> = {};

      for (let i = 0; i < slicedEvents.length; i++) {
        const ev = slicedEvents[i];
        if (ev.type === 'function_call' && ev.call) {
          const fn = ev.call.functionName;
          totalCounts[fn] = (totalCounts[fn] || 0) + 1;
          if (activeStack.some((s) => s.functionName === fn)) {
            nestedCounts[fn] = (nestedCounts[fn] || 0) + 1;
          }
          const id = `call_${i}_${fn}`;
          const parentId = activeStack.length > 0 ? activeStack[activeStack.length - 1].id : undefined;
          const args = ev.call.arguments || {};
          const argsStr = Object.entries(args)
            .map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
            .join(', ');
          recNodes.push({
            id,
            label: `${fn}(${argsStr})`,
            functionName: fn,
            args,
            depth: activeStack.length,
            parentId,
            status: 'active',
            line: ev.call.line || ev.line || 1,
          });
          activeStack.push({ id, functionName: fn });
        } else if (ev.type === 'function_return' && ev.return) {
          const fn = ev.return.functionName;
          for (let s = activeStack.length - 1; s >= 0; s--) {
            if (activeStack[s].functionName === fn) {
              const popped = activeStack.splice(s, 1)[0];
              const node = recNodes.find((n) => n.id === popped.id);
              if (node) {
                node.status = 'returned';
                node.returnValue = ev.return.returnValue;
              }
              break;
            }
          }
        }
      }

      const recursiveEntry =
        Object.entries(nestedCounts).find(([, c]) => c >= 1) ||
        Object.entries(totalCounts).find(([, c]) => c >= 2);
      if (recursiveEntry) {
        const targetFn = recursiveEntry[0];
        const fnNodes = recNodes.filter((n) => n.functionName === targetFn);
        if (fnNodes.length >= 2) {
          const activeNode = [...fnNodes].reverse().find((n) => n.status === 'active');
          extractedRecursionHint = {
            category: 'recursion',
            label: `Recursion Call Tree: ${targetFn} (${fnNodes.length} calls)`,
            data: {
              functionName: targetFn,
              nodes: fnNodes,
              activeNodeId: activeNode?.id,
            },
          };
        }
      }
    }

    // 3. Merge base structures + event hints + enhanced Python/JS/TS tree & graph extraction
    const merged: StructureHint[] = [];
    const seenKeys = new Set<string>();

    // Prefer event-emitted hints first (cpp-tracer, sql-visualizer)
    for (const [k, h] of eventHintsByKey.entries()) {
      merged.push(h);
      seenKeys.add(k);
    }

    // Add interactive recursion tree if built
    if (extractedRecursionHint) {
      merged.push(extractedRecursionHint);
      seenKeys.add(`recursion:${extractedRecursionHint.data.functionName}`);
    }

    // Add base structures from state-engine.ts (skipping basic frames-only recursion if we built a richer tree)
    for (const h of base.structureVisualizations || []) {
      if (h.category === 'recursion' && (extractedRecursionHint || hasEventRecursionNodes)) {
        continue;
      }
      const nameKey = h.data?.name || h.data?.functionName || h.category;
      const key = `${h.category}:${nameKey}`;
      if (!seenKeys.has(key)) {
        merged.push(h);
        seenKeys.add(key);
      }
    }

    // 4. Enhanced Tree & Graph extraction from variables (for Python/JS/TS objects missed by name heuristics)
    for (const [varName, varRec] of Object.entries(base.variables || {})) {
      const val = varRec?.value;
      if (!val || typeof val !== 'object') continue;

      // Enhanced N-ary or key/item binary tree detection
      if (!Array.isArray(val) && !seenKeys.has(`tree:${varName}`)) {
        const hasTreeVal = 'val' in val || 'value' in val || 'data' in val || 'key' in val || 'item' in val;
        const hasLeftRight = 'left' in val || 'right' in val;
        const hasChildren = Array.isArray((val as any).children);

        if (hasTreeVal && (hasLeftRight || hasChildren)) {
          const treeNodes: any[] = [];
          const treeLinks: any[] = [];
          const visited = new Set<any>();

          const layoutTree = (
            node: any,
            depth: number,
            xMin: number,
            xMax: number,
            pathStr: string,
            parentId?: string,
            linkLabel?: string
          ): string | undefined => {
            if (!node || typeof node !== 'object' || depth > 6 || visited.has(node)) return undefined;
            visited.add(node);
            const nodeId = `ext_tree_${pathStr || 'root'}`;
            const x = (xMin + xMax) / 2;
            const y = 30 + depth * 45;
            const nodeVal = node.val ?? node.value ?? node.data ?? node.key ?? node.item ?? '?';
            let leftId: string | undefined;
            let rightId: string | undefined;

            if (Array.isArray(node.children) && node.children.length > 0) {
              const span = (xMax - xMin) / node.children.length;
              node.children.forEach((child: any, cIdx: number) => {
                layoutTree(
                  child,
                  depth + 1,
                  xMin + cIdx * span,
                  xMin + (cIdx + 1) * span,
                  pathStr ? `${pathStr}.${cIdx}` : `${cIdx}`,
                  nodeId,
                  String(cIdx)
                );
              });
            } else {
              if (node.left) {
                leftId = layoutTree(node.left, depth + 1, xMin, x, pathStr ? `${pathStr}.L` : 'L', nodeId, 'L');
              }
              if (node.right) {
                rightId = layoutTree(node.right, depth + 1, x, xMax, pathStr ? `${pathStr}.R` : 'R', nodeId, 'R');
              }
            }

            treeNodes.push({
              id: nodeId,
              value: nodeVal,
              leftId,
              rightId,
              depth,
              x,
              y,
              path: pathStr || 'root',
            });
            if (parentId && linkLabel) {
              treeLinks.push({ from: parentId, to: nodeId, label: linkLabel });
            }
            return nodeId;
          };

          layoutTree(val, 0, 10, 90, '');
          if (treeNodes.length > 0) {
            merged.push({
              category: 'tree',
              label: `Tree: ${varName}`,
              data: {
                name: varName,
                nodes: treeNodes,
                links: treeLinks,
                totalNodes: treeNodes.length,
              },
            });
            seenKeys.add(`tree:${varName}`);
          }
        }
      }

      // Enhanced Graph detection (adjacency dict regardless of varName, or edge list [[u, v], ...])
      if (!seenKeys.has(`graph:${varName}`)) {
        if (!Array.isArray(val)) {
          const entries = Object.entries(val).filter(([k]) => !k.startsWith('_'));
          if (
            entries.length >= 2 &&
            entries.every(([, neighbors]) => Array.isArray(neighbors) && neighbors.every((n) => typeof n === 'string' || typeof n === 'number')) &&
            entries.some(([, neighbors]) => (neighbors as any[]).length > 0)
          ) {
            const vertSet = new Set<string>(entries.map(([k]) => String(k)));
            const edges: Array<{ from: string; to: string }> = [];
            for (const [u, neighbors] of entries) {
              for (const v of neighbors as any[]) {
                const sv = String(v);
                vertSet.add(sv);
                edges.push({ from: String(u), to: sv });
              }
            }
            merged.push({
              category: 'graph',
              label: `Graph: ${varName} (${vertSet.size} vertices)`,
              data: {
                name: varName,
                vertices: Array.from(vertSet),
                edges,
                visited: [],
              },
            });
            seenKeys.add(`graph:${varName}`);
          }
        } else if (
          val.length >= 2 &&
          val.every((item) => Array.isArray(item) && (item.length === 2 || item.length === 3)) &&
          (varName.toLowerCase().includes('edge') || varName.toLowerCase().includes('graph'))
        ) {
          const vertSet = new Set<string>();
          const edges: Array<{ from: string; to: string; weight?: number }> = [];
          for (const item of val) {
            const u = String(item[0]);
            const v = String(item[1]);
            vertSet.add(u);
            vertSet.add(v);
            edges.push(item.length === 3 ? { from: u, to: v, weight: Number(item[2]) } : { from: u, to: v });
          }
          merged.push({
            category: 'graph',
            label: `Graph: ${varName} (${vertSet.size} vertices)`,
            data: {
              name: varName,
              vertices: Array.from(vertSet),
              edges,
              visited: [],
            },
          });
          seenKeys.add(`graph:${varName}`);
        }
      }
    }

    // 5. Synthesize Stack/Heap Memory diagram for Python/JS/TS when no pointer_memory hint was emitted
    const hasPointerMemory = merged.some((h) => h.category === 'pointer_memory');
    const varEntries = Object.entries(base.variables || {});
    if (!hasPointerMemory && varEntries.length > 0) {
      const topFrame =
        base.callStack && base.callStack.length > 0
          ? base.callStack[base.callStack.length - 1]
          : { name: 'main', scopeId: 'global' };
      const stackSlots: Array<{
        name: string;
        type: string;
        address: string;
        value: any;
        isPointer: boolean;
        isReference: boolean;
        pointsTo?: string | null;
        pointerState?: 'valid' | 'null' | 'uninitialized' | 'dangling';
      }> = [];
      const heapBlocks: Array<{
        address: string;
        type: string;
        size: number;
        value: any;
        freed: boolean;
        allocatedAtLine: number;
      }> = [];
      const edges: Array<{
        fromName: string;
        fromAddress: string;
        toAddress: string | null;
        kind: 'pointer' | 'reference' | 'field_pointer';
        state: 'valid' | 'null' | 'uninitialized' | 'dangling';
      }> = [];

      let stackAddr = 0x1000;
      let heapAddr = 0x2000;

      for (const [vName, vRec] of varEntries) {
        const sAddr = `0x${stackAddr.toString(16)}`;
        stackAddr += 4;
        const val = vRec?.value;
        const isObjRef = typeof val === 'object' && val !== null;

        if (isObjRef) {
          const hAddr = `0x${heapAddr.toString(16)}`;
          heapAddr += 16;
          const size = Array.isArray(val) ? Math.max(8, val.length * 8) : Math.max(16, Object.keys(val).length * 16);
          heapBlocks.push({
            address: hAddr,
            type: vRec?.type || (Array.isArray(val) ? 'list/array' : 'object'),
            size,
            value: val,
            freed: false,
            allocatedAtLine: base.currentLine || 1,
          });
          stackSlots.push({
            name: vName,
            type: vRec?.type || 'ref',
            address: sAddr,
            value: hAddr,
            isPointer: true,
            isReference: true,
            pointsTo: hAddr,
            pointerState: 'valid',
          });
          edges.push({
            fromName: vName,
            fromAddress: sAddr,
            toAddress: hAddr,
            kind: 'reference',
            state: 'valid',
          });
        } else {
          stackSlots.push({
            name: vName,
            type: vRec?.type || typeof val,
            address: sAddr,
            value: val,
            isPointer: false,
            isReference: false,
          });
        }
      }

      merged.unshift({
        category: 'pointer_memory',
        label: 'Stack & Heap Memory',
        data: {
          stackFrames: [
            {
              frameName: topFrame.name || 'main',
              scopeId: topFrame.scopeId || 'global',
              slots: stackSlots,
            },
          ],
          heapBlocks,
          edges,
          warnings: [],
        },
      });
    }

    return {
      ...base,
      structureVisualizations: merged,
    };
  }, [events, currentStepIndex]);

  // Next step state for prediction challenge
  const nextSnapshot = useMemo(() => {
    if (currentStepIndex < totalSteps - 1) {
      return reconstructState(events, currentStepIndex + 1);
    }
    return null;
  }, [events, currentStepIndex, totalSteps]);

  const isTraceSupported = hasTracingSupport(language);
  const matrixInfo = LANGUAGE_SUPPORT_MATRIX.find((m) => m.language === language.toLowerCase());

  // Notify parent on step change for editor line synchronization (decoupled from prediction reset)
  useEffect(() => {
    if (
      traceSession &&
      traceSession.events.length > 0 &&
      isTraceSupported &&
      snapshot.currentLine &&
      onStepChange
    ) {
      onStepChange(snapshot.currentLine);
    }
  }, [snapshot.currentLine, onStepChange, currentStepIndex, traceSession, isTraceSupported]);

  // Reset prediction challenge state only on step/session/file changes
  useEffect(() => {
    setPredictionAnswered(false);
    setIsPredictionCorrect(null);
    setPredictionRevealed(false);
  }, [currentStepIndex, traceSession?.sessionId, activeFileName]);

  // Source Code Split Lines
  const sourceLines = useMemo(() => sourceCode.split('\n'), [sourceCode]);

  // Zoom controls
  const handleZoomIn = () => setZoomLevel((z) => Math.min(1.8, Math.round((z + 0.15) * 100) / 100));
  const handleZoomOut = () => setZoomLevel((z) => Math.max(0.6, Math.round((z - 0.15) * 100) / 100));
  const handleZoomReset = () => setZoomLevel(1);

  // Compute prediction challenge data unconditionally before any early returns to respect Rules of Hooks
  const targetPredictionVar = nextSnapshot?.changedVariables?.[0];
  const nextTargetRecord = targetPredictionVar ? nextSnapshot?.variables?.[targetPredictionVar] : undefined;
  const currentVal = targetPredictionVar ? snapshot?.variables?.[targetPredictionVar]?.value : undefined;
  const nextVal = nextTargetRecord?.value;
  const formattedNextVal =
    nextVal === undefined
      ? 'undefined'
      : typeof nextVal === 'object'
      ? JSON.stringify(nextVal)
      : String(nextVal);

  const isPredictionChallengeActive =
    isPredictionMode &&
    Boolean(targetPredictionVar) &&
    !predictionAnswered &&
    currentStepIndex < totalSteps - 1;

  // Pause playback on step 0 as well as subsequent steps when an unanswered prediction challenge is active
  useEffect(() => {
    if (isPredictionChallengeActive) {
      setIsPlaying(false);
    }
  }, [currentStepIndex, isPredictionChallengeActive]);

  const predictionChoices = useMemo(() => {
    if (!targetPredictionVar || nextVal === undefined) return [];
    const correct = typeof nextVal === 'object' ? JSON.stringify(nextVal) : String(nextVal);
    const prev =
      currentVal !== undefined
        ? typeof currentVal === 'object'
          ? JSON.stringify(currentVal)
          : String(currentVal)
        : undefined;

    const options: string[] = [correct];
    if (typeof nextVal === 'number') {
      options.push(String(nextVal + 1));
      options.push(String(nextVal === 0 ? 2 : nextVal - 1));
    } else if (typeof nextVal === 'boolean') {
      options.push(String(!nextVal));
    } else if (typeof nextVal === 'string') {
      if (prev && prev !== correct) options.push(prev);
      options.push(nextVal.length > 0 ? 'undefined' : 'null');
      options.push('0');
    } else {
      if (prev && prev !== correct) options.push(prev);
      options.push('null');
      options.push('{}');
    }

    const deduped = Array.from(new Set(options.filter((opt) => opt.length > 0))).slice(0, 3);
    // Deterministically rotate options so the correct answer is not always first
    if (deduped.length > 1) {
      const shift = (currentStepIndex + targetPredictionVar.length) % deduped.length;
      return [...deduped.slice(shift), ...deduped.slice(0, shift)];
    }
    return deduped;
  }, [targetPredictionVar, nextVal, currentVal, currentStepIndex]);

  // If language does not support tracing, display honest status message unconditionally
  if (!isTraceSupported) {
    return (
      <div
        className={`h-full flex flex-col items-center justify-center p-6 text-center select-text ${
          isDarkMode ? 'bg-[#0E0F12] text-[#A1A1AA]' : 'bg-zinc-50 text-zinc-600'
        }`}
      >
        <Cpu className="w-10 h-10 mb-3 text-[#FF9100]/60" />
        <h3 className={`text-sm font-semibold mb-1 ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
          Internal Tracing Unavailable for {matrixInfo?.name || language}
        </h3>
        {activeFileName && (
          <div className={`text-[11px] font-mono mb-2 ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'}`}>
            Active file: {activeFileName}
          </div>
        )}
        <p className={`text-xs max-w-md leading-relaxed mb-4 font-mono ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
          Program execution is available; internal visualization is not supported by this runtime yet.
        </p>
        <div
          className={`p-3 border rounded-lg max-w-md text-left text-[11px] font-mono space-y-1 ${
            isDarkMode ? 'bg-[#15161C] border-[#282A36]' : 'bg-white border-zinc-200'
          }`}
        >
          <div className={`font-semibold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>Planned Tracing Architecture:</div>
          <div className="text-[#06B6D4]">{matrixInfo?.tracingImplementation || 'Native Runtime Instrumentation'}</div>
          <div className={`pt-1 ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
            Normal execution via standard runner remains fully operational.
          </div>
        </div>
      </div>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <div
        className={`h-full flex flex-col items-center justify-center p-6 text-center ${
          isDarkMode ? 'bg-[#0E0F12] text-[#A1A1AA]' : 'bg-zinc-50 text-zinc-600'
        }`}
      >
        <RefreshCw className="w-8 h-8 mb-3 text-[#06B6D4] animate-spin" />
        <p className={`text-xs font-mono font-semibold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
          Executing in Sandbox &amp; Recording Runtime Events...
        </p>
        <p className={`text-[11px] mt-1 font-mono ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
          {activeFileName ? `Tracing ${activeFileName}` : 'Introspecting frames, call stacks, and memory mutations'}
        </p>
      </div>
    );
  }

  // Empty state before trace execution
  if (!traceSession) {
    return (
      <div
        className={`h-full flex flex-col items-center justify-center p-6 text-center ${
          isDarkMode ? 'bg-[#0E0F12] text-[#A1A1AA]' : 'bg-zinc-50 text-zinc-600'
        }`}
      >
        <Database className="w-12 h-12 mb-3 text-[#06B6D4]/40" />
        <h3 className={`text-sm font-semibold mb-1 ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
          Live Code Execution Visualizer
        </h3>
        {activeFileName && (
          <div className="text-[11px] font-mono text-[#06B6D4] mb-1.5">
            {activeFileName}
          </div>
        )}
        <p className={`text-xs max-w-md leading-relaxed mb-5 font-mono ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
          Run your {matrixInfo?.name || 'Python'} program with runtime event tracing to inspect variables, call stacks, memory mutations, and data structures step by step.
        </p>
        <button
          onClick={onRunTrace}
          className="inline-flex items-center space-x-2 px-4 py-2 bg-[#06B6D4] hover:bg-[#0891B2] text-black font-semibold font-mono text-xs rounded-md shadow-md transition"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Execute &amp; Visualize Trace</span>
        </button>
      </div>
    );
  }

  // Empty-events trace state (e.g., blank or comment-only file)
  if (traceSession.events.length === 0) {
    return (
      <div
        className={`h-full flex flex-col items-center justify-center p-6 text-center ${
          isDarkMode ? 'bg-[#0E0F12] text-[#A1A1AA]' : 'bg-zinc-50 text-zinc-600'
        }`}
      >
        <Database className={`w-10 h-10 mb-3 ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-400'}`} />
        <h3 className={`text-sm font-semibold mb-1 ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
          No Executable Trace Steps{activeFileName ? ` in ${activeFileName}` : ''}
        </h3>
        <p className={`text-xs max-w-md leading-relaxed mb-4 font-mono ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
          Add executable statements in {activeFileName || 'this file'} and run Re-trace to inspect runtime steps.
        </p>
        <button
          onClick={onRunTrace}
          className={`inline-flex items-center space-x-2 px-3.5 py-1.5 border font-semibold font-mono text-xs rounded-md transition ${
            isDarkMode
              ? 'bg-[#1C1D22] hover:bg-[#272930] text-[#E6EDF3] border-[#2D303A]'
              : 'bg-white hover:bg-zinc-100 text-zinc-800 border-zinc-300'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Re-trace</span>
        </button>
      </div>
    );
  }

  const selectedElementCard = selectedElement ? (
    <div
      className={`rounded-lg border border-[#06B6D4]/40 p-3 text-xs font-mono shadow-md animate-in fade-in duration-100 flex flex-col space-y-2 ${
        isDarkMode ? 'bg-[#12141A]' : 'bg-white'
      }`}
    >
      <div
        className={`flex items-center justify-between border-b pb-1.5 ${
          isDarkMode ? 'border-[#1E2028]' : 'border-zinc-200'
        }`}
      >
        <div className="flex items-center space-x-2">
          <span className="px-1.5 py-0.5 rounded bg-[#06B6D4] text-black text-[10px] font-bold">
            {selectedElement.category}
          </span>
          <span className={`font-bold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
            {selectedElement.label}
          </span>
          {selectedElement.path && (
            <span className={`text-[10px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
              ({selectedElement.path})
            </span>
          )}
        </div>
        <button
          onClick={() => setSelectedElement(null)}
          className={`p-1 ${isDarkMode ? 'text-[#71717A] hover:text-white' : 'text-zinc-500 hover:text-zinc-900'}`}
          title="Close inspection"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        {Object.entries(selectedElement.details).map(([k, v]) => (
          <div
            key={k}
            className={`p-1.5 rounded border min-w-0 overflow-hidden ${
              isDarkMode ? 'bg-[#181A22] border-[#242632]' : 'bg-zinc-50 border-zinc-200'
            }`}
          >
            <span className={`block text-[10px] truncate ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
              {k}
            </span>
            <span
              className={`font-semibold block break-all whitespace-pre-wrap max-h-24 overflow-y-auto ${
                isDarkMode ? 'text-white' : 'text-zinc-900'
              }`}
            >
              {String(v)}
            </span>
          </div>
        ))}
      </div>
    </div>
  ) : null;

  return (
    <div
      className={`h-full flex flex-col overflow-hidden select-text ${
        isDarkMode ? 'bg-[#0E0F12] text-[#E6EDF3]' : 'bg-zinc-50 text-zinc-900'
      }`}
    >
      {/* 1. Header Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 border-b text-xs shrink-0 ${
          isDarkMode ? 'bg-[#121318] border-[#1F2024]' : 'bg-white border-zinc-200'
        }`}
      >
        {/* Left: Status & Re-trace */}
        <div className="flex items-center space-x-1.5 min-w-0">
          <span className="flex items-center space-x-1.5 px-2 py-0.5 rounded bg-[#06B6D4]/10 text-[#06B6D4] font-mono text-[10px] font-bold border border-[#06B6D4]/30 whitespace-nowrap shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#06B6D4]" />
            <span>Trace Active</span>
          </span>
          {activeFileName && (
            <span
              className={`px-1.5 py-0.5 rounded border text-[10px] font-mono truncate max-w-[140px] ${
                isDarkMode
                  ? 'bg-[#181920] border-[#252730] text-[#A1A1AA]'
                  : 'bg-zinc-100 border-zinc-200 text-zinc-700'
              }`}
            >
              {activeFileName}
            </span>
          )}
          <button
            onClick={onRunTrace}
            disabled={isLoading}
            className={`flex items-center space-x-1 px-2 py-0.5 rounded border font-mono text-[11px] disabled:opacity-40 transition whitespace-nowrap shrink-0 ${
              isDarkMode
                ? 'bg-[#181920] hover:bg-[#22242D] text-[#E4E4E7] border-[#2B2D38]'
                : 'bg-white hover:bg-zinc-100 text-zinc-800 border-zinc-300'
            }`}
            title="Re-run and trace execution"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden xl:inline">Re-trace</span>
          </button>
          <span
            className={`text-xs font-mono hidden 2xl:inline truncate ${
              isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'
            }`}
          >
            {traceSession?.metadata?.adapterName || 'Runtime Tracer'}
          </span>
          {traceSession?.metadata?.truncated && (
            <span className="px-1.5 py-0.5 rounded bg-[#EAB308]/10 text-[#EAB308] border border-[#EAB308]/30 font-mono text-[10px] whitespace-nowrap shrink-0">
              Truncated
            </span>
          )}
        </div>

        {/* Center: Primary View Tabs */}
        <div
          className={`flex items-center space-x-1 p-0.5 rounded border text-[11px] font-mono overflow-x-auto max-w-full ${
            isDarkMode ? 'bg-[#181920] border-[#2B2D38]' : 'bg-zinc-100 border-zinc-200'
          }`}
        >
          <button
            onClick={() => setActiveTab('canvas')}
            className={`px-2 py-1 rounded transition whitespace-nowrap shrink-0 ${
              activeTab === 'canvas'
                ? isDarkMode
                  ? 'bg-[#22242D] text-white font-semibold'
                  : 'bg-white text-zinc-900 font-semibold shadow-sm'
                : isDarkMode
                ? 'text-[#71717A] hover:text-[#E4E4E7]'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Visual Canvas ({snapshot.structureVisualizations?.length ?? 0})
          </button>
          <button
            onClick={() => setActiveTab('state')}
            className={`px-2 py-1 rounded transition whitespace-nowrap shrink-0 ${
              activeTab === 'state'
                ? isDarkMode
                  ? 'bg-[#22242D] text-white font-semibold'
                  : 'bg-white text-zinc-900 font-semibold shadow-sm'
                : isDarkMode
                ? 'text-[#71717A] hover:text-[#E4E4E7]'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Variables ({Object.keys(snapshot.variables || {}).length})
          </button>
          <button
            onClick={() => setActiveTab('callstack')}
            className={`px-2 py-1 rounded transition whitespace-nowrap shrink-0 ${
              activeTab === 'callstack'
                ? isDarkMode
                  ? 'bg-[#22242D] text-white font-semibold'
                  : 'bg-white text-zinc-900 font-semibold shadow-sm'
                : isDarkMode
                ? 'text-[#71717A] hover:text-[#E4E4E7]'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Call Stack ({snapshot.callStack?.length ?? 0})
          </button>
          <button
            onClick={() => setActiveTab('output')}
            className={`px-2 py-1 rounded transition whitespace-nowrap shrink-0 ${
              activeTab === 'output'
                ? isDarkMode
                  ? 'bg-[#22242D] text-white font-semibold'
                  : 'bg-white text-zinc-900 font-semibold shadow-sm'
                : isDarkMode
                ? 'text-[#71717A] hover:text-[#E4E4E7]'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Output
          </button>
        </div>

        {/* Right: Zoom & Prediction Mode Toggle */}
        <div className="flex items-center space-x-1.5 shrink-0">
          {/* Zoom controls */}
          <div
            className={`hidden md:flex items-center space-x-1 p-0.5 rounded border text-[10px] font-mono ${
              isDarkMode ? 'bg-[#181920] border-[#2B2D38]' : 'bg-zinc-100 border-zinc-200'
            }`}
          >
            <button
              onClick={handleZoomOut}
              className={`p-1 transition ${
                isDarkMode ? 'hover:text-white text-[#71717A]' : 'hover:text-zinc-900 text-zinc-500'
              }`}
              title="Zoom Out (-)"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <span className={`px-1 ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-700'}`}>
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={handleZoomIn}
              className={`p-1 transition ${
                isDarkMode ? 'hover:text-white text-[#71717A]' : 'hover:text-zinc-900 text-zinc-500'
              }`}
              title="Zoom In (+)"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
            <button
              onClick={handleZoomReset}
              className={`p-1 transition ${
                isDarkMode ? 'hover:text-white text-[#71717A]' : 'hover:text-zinc-900 text-zinc-500'
              }`}
              title="Reset Zoom (100%)"
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>
          </div>

          {/* Prediction Challenge Toggle */}
          <button
            onClick={() => {
              setIsPredictionMode((prev) => {
                const next = !prev;
                if (next) setIsPlaying(false);
                return next;
              });
            }}
            className={`flex items-center space-x-1 px-2 py-1 rounded text-[11px] font-mono border transition whitespace-nowrap shrink-0 ${
              isPredictionMode
                ? 'bg-[#06B6D4]/15 border-[#06B6D4] text-[#06B6D4] font-bold'
                : isDarkMode
                ? 'bg-[#181920] border-[#2B2D38] text-[#71717A] hover:text-[#E4E4E7]'
                : 'bg-white border-zinc-300 text-zinc-600 hover:text-zinc-900'
            }`}
            title="Toggle interactive prediction challenges before stepping forward"
          >
            <Target className="w-3 h-3" />
            <span>Prediction</span>
          </button>
        </div>
      </div>

      {/* 2. Execution Explanation Banner */}
      <div
        className={`px-3 py-2 border-b flex flex-wrap items-start justify-between gap-1.5 text-xs font-mono shrink-0 ${
          isDarkMode ? 'bg-[#101116] border-[#1E2028]' : 'bg-zinc-100/70 border-zinc-200'
        }`}
      >
        <div className="flex items-start space-x-2 min-w-0 flex-1">
          <span className="px-2 py-0.5 rounded bg-[#FF9100]/15 text-[#FF9100] border border-[#FF9100]/30 font-bold text-[10px] uppercase flex-shrink-0 whitespace-nowrap mt-0.5">
            {snapshot.explanation?.category || 'Execution'}
          </span>
          <div className="min-w-0 flex-1 whitespace-normal break-words leading-relaxed">
            <span className={`font-semibold mr-2 ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
              {snapshot.explanation?.headline}
            </span>
            <span className={`text-[11px] ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'}`}>
              {snapshot.explanation?.detail}
            </span>
          </div>
        </div>
        <div className="flex items-center space-x-2 flex-shrink-0">
          {snapshot.explanation?.observedOperation && (
            <span
              className={`px-2 py-0.5 rounded border text-[#06B6D4] text-[10px] font-mono max-w-[220px] truncate ${
                isDarkMode ? 'bg-[#181920] border-[#262832]' : 'bg-white border-zinc-200'
              }`}
            >
              {snapshot.explanation.observedOperation}
            </span>
          )}
          <span className={`text-[11px] whitespace-nowrap ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
            Line {snapshot.currentLine}
          </span>
        </div>
      </div>

      {/* 3. Optional Prediction Challenge Card */}
      {isPredictionMode && targetPredictionVar && !predictionAnswered && currentStepIndex < totalSteps - 1 && (
        <div className="px-4 py-2.5 bg-[#06B6D4]/10 border-b border-[#06B6D4]/30 flex flex-wrap items-center justify-between gap-2 text-xs font-mono animate-in fade-in duration-150">
          <div className="flex items-center space-x-2">
            <HelpCircle className="w-4 h-4 text-[#06B6D4] flex-shrink-0" />
            <span className={`font-semibold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
              Challenge: What will variable <strong className="text-[#06B6D4]">{targetPredictionVar}</strong> become on next step?
            </span>
          </div>
          <div className="flex items-center space-x-2">
            {predictionChoices.map((choice, cIdx) => (
              <button
                key={cIdx}
                onClick={() => {
                  setPredictionRevealed(false);
                  setPredictionAnswered(true);
                  const isCorrect = choice === formattedNextVal;
                  setIsPredictionCorrect(isCorrect);
                }}
                className={`px-2.5 py-1 rounded border hover:border-[#06B6D4] text-xs font-mono transition ${
                  isDarkMode
                    ? 'bg-[#181920] hover:bg-[#252834] text-white border-[#2B2D38]'
                    : 'bg-white hover:bg-cyan-50 text-zinc-900 border-zinc-300'
                }`}
              >
                {choice}
              </button>
            ))}
            <button
              onClick={() => {
                setPredictionAnswered(true);
                setPredictionRevealed(true);
                setIsPredictionCorrect(false);
              }}
              className={`text-[11px] underline pl-1 ${
                isDarkMode ? 'text-[#71717A] hover:text-white' : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Reveal
            </button>
          </div>
        </div>
      )}

      {/* Feedback when prediction answered */}
      {isPredictionMode && predictionAnswered && isPredictionCorrect !== null && (
        <div
          className={`px-4 py-1.5 border-b text-xs font-mono flex items-center justify-between ${
            isPredictionCorrect
              ? isDarkMode
                ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-400'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : isDarkMode
              ? 'bg-amber-950/40 border-amber-800/40 text-amber-300'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {isPredictionCorrect
                ? `Correct prediction! ${targetPredictionVar} becomes ${formattedNextVal} on the next step.`
                : predictionRevealed
                ? `Revealed: ${targetPredictionVar} becomes ${formattedNextVal} on the next step.`
                : `Not quite! Actual value for ${targetPredictionVar} on the next step is ${formattedNextVal}.`}
            </span>
          </div>
          <button
            onClick={() => {
              setPredictionAnswered(false);
              setPredictionRevealed(false);
              setIsPredictionCorrect(null);
            }}
            className="text-[10px] opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4. Main Content Area */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left: Code with Active Line Highlighting (when in full visualize mode) */}
        {showSourcePane && (
          <div
            className={`w-1/2 min-w-0 min-h-0 border-r flex flex-col overflow-hidden ${
              isDarkMode ? 'border-[#1F2024] bg-[#0A0B0E]' : 'border-zinc-200 bg-white'
            }`}
          >
            <div
              className={`px-3 py-1.5 border-b text-[11px] font-mono flex items-center justify-between ${
                isDarkMode
                  ? 'bg-[#121318] border-[#1F2024] text-[#71717A]'
                  : 'bg-zinc-100 border-zinc-200 text-zinc-600'
              }`}
            >
              <span>{snapshot.currentFile}</span>
              <span className="text-[#06B6D4] font-semibold">Line {snapshot.currentLine}</span>
            </div>
            <div className="flex-1 overflow-auto p-2 font-mono text-xs leading-relaxed">
              {sourceLines.map((line, idx) => {
                const lineNum = idx + 1;
                const isCurrentLine = lineNum === snapshot.currentLine;
                return (
                  <div
                    key={lineNum}
                    className={`flex items-center px-2 py-0.5 rounded transition-colors ${
                      isCurrentLine
                        ? isDarkMode
                          ? 'bg-[#06B6D4]/15 border-l-4 border-[#06B6D4] text-white font-semibold'
                          : 'bg-cyan-50 border-l-4 border-[#06B6D4] text-zinc-900 font-semibold'
                        : isDarkMode
                        ? 'text-[#A1A1AA] hover:bg-[#15161C]/50'
                        : 'text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    <span
                      className={`w-8 text-right pr-3 select-none font-mono text-[10px] ${
                        isDarkMode ? 'text-[#52525B]' : 'text-zinc-400'
                      }`}
                    >
                      {lineNum}
                    </span>
                    <pre className="font-mono text-xs overflow-x-auto">{line || ' '}</pre>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Right / Center Area */}
        <div className={`${showSourcePane ? 'w-1/2' : 'w-full'} min-w-0 min-h-0 flex flex-col overflow-hidden`}>
          {/* Active Exception Banner */}
          {snapshot.activeException && (
            <div
              className={`m-3 p-3 rounded-lg border text-xs font-mono text-[#EF4444] flex items-start space-x-2 shadow-sm ${
                isDarkMode ? 'bg-[#EF4444]/10 border-[#EF4444]/30' : 'bg-red-50 border-red-200'
              }`}
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Exception: {snapshot.activeException.type}</span>
                <p className={`mt-0.5 ${isDarkMode ? 'text-[#FCA5A5]' : 'text-red-700'}`}>
                  {snapshot.activeException.message}
                </p>
              </div>
            </div>
          )}

          {/* TAB 1: VISUAL CANVAS */}
          {activeTab === 'canvas' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 space-y-2.5">
              {/* Canvas Viewport with Zoom Scaling */}
              <div
                className={`flex-1 min-h-0 overflow-auto rounded-lg border p-3.5 transition-transform ${
                  isDarkMode ? 'border-[#1E2028] bg-[#0A0B0E]' : 'border-zinc-200 bg-zinc-100/50'
                }`}
              >
                <div 
                  className="transition-transform duration-150 origin-top-left"
                  style={{ transform: `scale(${zoomLevel})` }}
                >
                  <StructureRenderer
                    structures={snapshot.structureVisualizations}
                    changedVariables={snapshot.changedVariables}
                    selectedElementId={selectedElement?.id ?? selectedElement?.label ?? null}
                    onSelectElement={(elem) => setSelectedElement(elem)}
                    isDarkMode={isDarkMode}
                  />
                </div>
              </div>

              {/* Selected Element Details Card */}
              {selectedElementCard}
            </div>
          )}

          {/* TAB 2: VARIABLES & SCOPE */}
          {activeTab === 'state' && (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              <div
                className={`text-[11px] font-mono uppercase tracking-wider font-bold flex items-center space-x-1.5 ${
                  isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'
                }`}
              >
                <Variable className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>Active Scope Variables ({Object.keys(snapshot.variables || {}).length})</span>
              </div>
              <VariableInspector
                variables={snapshot.variables}
                changedVariables={snapshot.changedVariables}
                selectedVarName={
                  selectedElement?.category === 'Variable'
                    ? (selectedElement.id ?? selectedElement.label)
                    : null
                }
                isDarkMode={isDarkMode}
                onSelectVariable={(name, record) => {
                  setSelectedElement({
                    id: name,
                    category: 'Variable',
                    label: name,
                    value: record.value,
                    details: {
                      Name: name,
                      Type: record.type,
                      'Scope ID': record.scopeId || 'local',
                      'Mutated This Step': snapshot.changedVariables.includes(name) ? 'Yes' : 'No',
                    },
                  });
                }}
              />
              {selectedElementCard}
            </div>
          )}

          {/* TAB 3: CALL STACK */}
          {activeTab === 'callstack' && (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              <div
                className={`text-[11px] font-mono uppercase tracking-wider font-bold flex items-center space-x-1.5 ${
                  isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-[#FF9100]" />
                <span>Call Stack Frames ({snapshot.callStack?.length ?? 0})</span>
              </div>
              <CallStackInspector callStack={snapshot.callStack} isDarkMode={isDarkMode} />
            </div>
          )}

          {/* TAB 4: TERMINAL OUTPUT */}
          {activeTab === 'output' && (
            <div className="flex-1 flex flex-col p-3.5 font-mono text-xs overflow-hidden">
              <div
                className={`text-[11px] uppercase tracking-wider mb-2 font-bold flex items-center space-x-1.5 ${
                  isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'
                }`}
              >
                <Terminal className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Execution Output Stream</span>
              </div>
              <div
                className={`flex-1 p-3 rounded-lg border font-mono text-xs overflow-auto whitespace-pre-wrap ${
                  isDarkMode
                    ? 'bg-[#07080A] border-[#1F2024] text-[#E4E4E7]'
                    : 'bg-white border-zinc-200 text-zinc-900'
                }`}
              >
                {snapshot.outputHistory || traceSession?.stdout || (
                  <span className={isDarkMode ? 'text-[#52525B]' : 'text-zinc-400'}>
                    No terminal output recorded yet.
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 5. Docked Interactive Timeline Navigation Bar */}
      <TimelineControls
        currentStep={currentStepIndex}
        totalSteps={totalSteps}
        currentEvent={snapshot.currentEvent}
        onStepChange={(step) => setCurrentStepIndex(step)}
        isPlaying={isPlaying}
        onPlayingChange={(next) => setIsPlaying(next)}
        blockForward={isPredictionChallengeActive}
        isDarkMode={isDarkMode}
      />
    </div>
  );
};

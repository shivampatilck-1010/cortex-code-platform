'use client';

import React, { useState } from 'react';
import { StructureHint } from '@/lib/visualization/types';
import { 
  Layers, 
  ArrowRight, 
  CornerDownRight, 
  Database, 
  GitBranch, 
  Share2, 
  Box, 
  CheckCircle2, 
  ChevronRight, 
  ChevronDown,
  Info,
  Cpu,
  Key,
  Link2,
  Table,
  AlertTriangle,
  GitMerge
} from 'lucide-react';

export interface SelectedElementInfo {
  id?: string;
  category: string;
  label: string;
  value?: any;
  path?: string;
  details: Record<string, any>;
}

interface StructureRendererProps {
  structures: StructureHint[];
  changedVariables?: string[];
  selectedElementId?: string | null;
  onSelectElement?: (element: SelectedElementInfo | null) => void;
  isDarkMode?: boolean;
}

export const StructureRenderer: React.FC<StructureRendererProps> = ({
  structures,
  changedVariables = [],
  selectedElementId = null,
  onSelectElement,
  isDarkMode = true,
}) => {
  const [expandedObjects, setExpandedObjects] = useState<Record<string, boolean>>({});

  const toggleObjectExpand = (key: string) => {
    setExpandedObjects((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (!structures || structures.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center py-10 text-center ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
        <Database className="w-9 h-9 mb-2.5 opacity-30 text-[#06B6D4]" />
        <p className={`text-xs font-mono font-semibold ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-700'}`}>
          No Specialized Data Structures Detected
        </p>
        <p className={`text-[11px] mt-1 max-w-sm ${isDarkMode ? 'text-[#52525B]' : 'text-zinc-500'}`}>
          Binary trees, arrays, stacks, queues, graphs, and linked nodes are recognized and visualized automatically during runtime execution.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {structures.map((struct, sIdx) => {
        const isChanged = changedVariables.includes(struct.data?.name);

        return (
          <div
            key={`${struct.category}_${sIdx}`}
            className={`rounded-lg border p-4 shadow-sm transition-colors ${
              isDarkMode ? 'border-[#22242D] bg-[#121318]' : 'border-zinc-200 bg-white'
            }`}
          >
            {/* Structure Card Header */}
            <div
              className={`flex items-center justify-between pb-2.5 mb-3.5 border-b ${
                isDarkMode ? 'border-[#1E2028]' : 'border-zinc-200'
              }`}
            >
              <div className="flex items-center space-x-2">
                <span className="p-1 rounded bg-[#06B6D4]/10 text-[#06B6D4]">
                  {struct.category === 'array' && <Database className="w-3.5 h-3.5" />}
                  {struct.category === 'stack' && <Layers className="w-3.5 h-3.5 text-[#FF9100]" />}
                  {struct.category === 'queue' && <ArrowRight className="w-3.5 h-3.5 text-[#10B981]" />}
                  {struct.category === 'recursion' && <CornerDownRight className="w-3.5 h-3.5" />}
                  {struct.category === 'linked_list' && <ArrowRight className="w-3.5 h-3.5" />}
                  {struct.category === 'tree' && <GitBranch className="w-3.5 h-3.5 text-[#06B6D4]" />}
                  {struct.category === 'graph' && <Share2 className="w-3.5 h-3.5 text-[#A855F7]" />}
                  {struct.category === 'object' && <Box className="w-3.5 h-3.5 text-[#3B82F6]" />}
                  {struct.category === 'pointer_memory' && <Cpu className="w-3.5 h-3.5 text-[#F59E0B]" />}
                  {struct.category === 'vtable' && <GitMerge className="w-3.5 h-3.5 text-[#EC4899]" />}
                  {struct.category === 'er_diagram' && <Table className="w-3.5 h-3.5 text-[#10B981]" />}
                  {struct.category === 'sql_join' && <Link2 className="w-3.5 h-3.5 text-[#06B6D4]" />}
                </span>
                <span className={`text-xs font-semibold tracking-wide font-mono ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                  {struct.label}
                </span>
                {isChanged && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#06B6D4]/15 text-[#06B6D4] font-mono font-bold animate-pulse">
                    Active
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${
                  isDarkMode
                    ? 'bg-[#181920] text-[#A1A1AA] border-[#282A36]'
                    : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                }`}
              >
                {struct.category}
              </span>
            </div>

            {/* 1. BINARY TREE VISUALIZER */}
            {struct.category === 'tree' && struct.data?.nodes && (() => {
              const rawNodes: any[] = struct.data.nodes || [];
              let renderNodes: any[] = rawNodes;
              let renderLinks: any[] = struct.data.links || [];

              if (rawNodes.length > 0 && rawNodes[0].x === undefined && rawNodes[0].address !== undefined) {
                const byAddr = new Map<string, any>();
                for (const n of rawNodes) {
                  byAddr.set(n.address, n);
                }
                const computedNodes: any[] = [];
                const computedLinks: any[] = [];
                const visited = new Set<string>();
                const rootAddr = struct.data.rootAddress || rawNodes[0].address;

                const layout = (
                  addr: string | null | undefined,
                  depth: number,
                  xMin: number,
                  xMax: number,
                  pathStr: string,
                  parentId?: string,
                  label?: 'L' | 'R'
                ): string | undefined => {
                  if (!addr || depth > 6 || visited.has(addr)) return undefined;
                  const node = byAddr.get(addr);
                  if (!node) return undefined;
                  visited.add(addr);
                  const nodeId = addr;
                  const x = (xMin + xMax) / 2;
                  const y = 30 + depth * 45;
                  const leftId = layout(node.leftAddress, depth + 1, xMin, x, pathStr ? `${pathStr}.L` : 'L', nodeId, 'L');
                  const rightId = layout(node.rightAddress, depth + 1, x, xMax, pathStr ? `${pathStr}.R` : 'R', nodeId, 'R');
                  computedNodes.push({
                    id: nodeId,
                    value: node.value ?? '?',
                    leftId,
                    rightId,
                    depth,
                    x,
                    y,
                    path: pathStr || 'root',
                    address: addr,
                  });
                  if (parentId && label) {
                    computedLinks.push({ from: parentId, to: nodeId, label });
                  }
                  return nodeId;
                };

                layout(rootAddr, 0, 10, 90, '');
                renderNodes = computedNodes;
                renderLinks = computedLinks;
              }

              const maxDepth = renderNodes.reduce(
                (max, n: any) => Math.max(max, Number(n.depth ?? 0)),
                0
              );
              const maxY = renderNodes.reduce(
                (max, n: any) => Math.max(max, Number(n.y ?? 0)),
                0
              );
              const treeViewBoxHeight = Math.max(240, (maxDepth + 1) * 50 + 40, maxY + 25);

              return (
                <div className="flex flex-col space-y-2">
                  <div
                    className={`relative w-full overflow-x-auto rounded-lg border p-4 min-h-[220px] ${
                      isDarkMode ? 'bg-[#0A0B0E] border-[#1E2028]' : 'bg-zinc-50 border-zinc-200'
                    }`}
                  >
                    <svg
                      className="w-full"
                      style={{ height: `${Math.max(220, treeViewBoxHeight)}px` }}
                      viewBox={`0 0 100 ${treeViewBoxHeight}`}
                      preserveAspectRatio="xMidYMid meet"
                    >
                      {/* Render Edge Links */}
                      {renderLinks.map((link: any, lIdx: number) => {
                        const fromNode = renderNodes.find((n: any) => n.id === link.from);
                        const toNode = renderNodes.find((n: any) => n.id === link.to);
                        if (!fromNode || !toNode) return null;

                        const midX = (fromNode.x + toNode.x) / 2;
                        const midY = (fromNode.y + toNode.y) / 2;

                        return (
                          <g key={`link_${lIdx}`}>
                            <line
                              x1={fromNode.x}
                              y1={fromNode.y}
                              x2={toNode.x}
                              y2={toNode.y}
                              stroke={isDarkMode ? '#3B4252' : '#94A3B8'}
                              strokeWidth="1.2"
                              strokeDasharray="2 1"
                            />
                            <text
                              x={midX + (link.label === 'L' ? -3 : 3)}
                              y={midY}
                              fill={isDarkMode ? '#71717A' : '#64748B'}
                              fontSize="5"
                              fontFamily="monospace"
                              textAnchor="middle"
                              dominantBaseline="central"
                            >
                              {link.label}
                            </text>
                          </g>
                        );
                      })}

                      {/* Render Tree Nodes */}
                      {renderNodes.map((node: any) => {
                        const isSelected = selectedElementId === node.id;
                        return (
                          <g
                            key={node.id}
                            className="cursor-pointer transition-transform hover:scale-110"
                            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                            onClick={() => {
                              if (onSelectElement) {
                                onSelectElement(
                                  isSelected
                                    ? null
                                    : {
                                        id: node.id,
                                        category: 'Binary Tree Node',
                                        label: `Node (${node.value})`,
                                        value: node.value,
                                        path: node.path,
                                        details: {
                                          Depth: node.depth,
                                          Path: node.path,
                                          ...(node.address ? { Address: node.address } : {}),
                                          'Left Child': node.leftId ? 'Present' : 'None',
                                          'Right Child': node.rightId ? 'Present' : 'None',
                                        },
                                      }
                                );
                              }
                            }}
                          >
                            <circle
                              cx={node.x}
                              cy={node.y}
                              r="9"
                              fill={isSelected ? '#06B6D4' : isDarkMode ? '#181920' : '#FFFFFF'}
                              stroke={isSelected ? (isDarkMode ? '#FFFFFF' : '#0F172A') : '#06B6D4'}
                              strokeWidth={isSelected ? '2' : '1.2'}
                              className="transition-colors"
                            />
                            <text
                              x={node.x}
                              y={node.y}
                              fill={isSelected ? '#000000' : isDarkMode ? '#FFFFFF' : '#0F172A'}
                              fontSize="6"
                              fontWeight="bold"
                              fontFamily="monospace"
                              textAnchor="middle"
                              dominantBaseline="central"
                            >
                              {String(node.value).slice(0, 4)}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                  <span className={`text-[10px] font-mono text-center block ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                    Click any node to inspect tree relations and child subtrees.
                  </span>
                </div>
              );
            })()}

            {/* 2. ARRAY / LIST VISUALIZER */}
            {struct.category === 'array' && struct.data?.elements && (
              <div className="overflow-x-auto pb-1.5">
                <div className="inline-flex space-x-2 items-end pt-1">
                  {struct.data.elements.map((elem: any, elemIdx: number) => {
                    const elemKey = `${struct.data.name}_${elemIdx}`;
                    const isSelected = selectedElementId === elemKey;

                    return (
                      <div
                        key={elemIdx}
                        onClick={() => {
                          if (onSelectElement) {
                            onSelectElement(
                              isSelected
                                ? null
                                : {
                                    id: elemKey,
                                    category: 'Array Element',
                                    label: `${struct.data.name}[${elemIdx}]`,
                                    value: elem,
                                    details: {
                                      Index: elemIdx,
                                      Type: typeof elem,
                                      Array: struct.data.name,
                                      Length: struct.data.elements?.length ?? 0,
                                    },
                                  }
                            );
                          }
                        }}
                        className="flex flex-col items-center cursor-pointer group"
                      >
                        <div className={`text-[10px] mb-1 font-mono font-medium group-hover:text-[#06B6D4] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                          [{elemIdx}]
                        </div>
                        <div
                          className={`min-w-[44px] px-3 py-2 rounded-lg border text-center font-mono text-xs font-semibold transition-all ${
                            isSelected
                              ? isDarkMode
                                ? 'bg-[#06B6D4] text-black border-white shadow-md scale-105'
                                : 'bg-[#06B6D4] text-black border-zinc-900 shadow-md scale-105'
                              : isChanged
                              ? 'bg-[#06B6D4]/15 border-[#06B6D4] text-[#06B6D4]'
                              : isDarkMode
                              ? 'bg-[#181920] border-[#2B2D38] text-[#E4E4E7] group-hover:border-[#06B6D4]/50'
                              : 'bg-zinc-50 border-zinc-300 text-zinc-900 group-hover:border-[#06B6D4]/50'
                          }`}
                        >
                          {typeof elem === 'object' && elem !== null ? JSON.stringify(elem) : String(elem)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. STACK VISUALIZER (LIFO) */}
            {struct.category === 'stack' && struct.data?.elements && (
              <div className="flex flex-col items-center py-2 space-y-1.5 max-w-xs mx-auto">
                <div className="flex items-center space-x-1.5 text-[11px] font-mono text-[#FF9100] font-semibold mb-1">
                  <ArrowRight className="w-3.5 h-3.5 rotate-90" />
                  <span>TOP OF STACK (LIFO)</span>
                </div>
                <div
                  className={`w-full border-x-2 border-b-2 border-[#FF9100]/40 rounded-b-lg p-2 space-y-1.5 ${
                    isDarkMode ? 'bg-[#0A0B0E]' : 'bg-zinc-50'
                  }`}
                >
                  {(struct.data.elements || []).slice().reverse().map((elem: any, rIdx: number) => {
                    const actualIdx = (struct.data.elements?.length ?? 0) - 1 - rIdx;
                    const isTop = rIdx === 0;
                    return (
                      <div
                        key={actualIdx}
                        className={`w-full py-1.5 px-3 rounded font-mono text-xs font-semibold flex items-center justify-between border ${
                          isTop
                            ? isDarkMode
                              ? 'bg-[#FF9100]/20 border-[#FF9100] text-white'
                              : 'bg-orange-100 border-orange-400 text-zinc-900'
                            : isDarkMode
                            ? 'bg-[#15161C] border-[#262832] text-[#A1A1AA]'
                            : 'bg-white border-zinc-200 text-zinc-700'
                        }`}
                      >
                        <span className={`text-[10px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>[{actualIdx}]</span>
                        <span>{typeof elem === 'object' ? JSON.stringify(elem) : String(elem)}</span>
                        {isTop && (
                          <span className="text-[9px] uppercase px-1 py-0.5 rounded bg-[#FF9100] text-black font-bold">
                            TOP
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. QUEUE VISUALIZER (FIFO) */}
            {struct.category === 'queue' && struct.data?.elements && (
              <div className="flex items-center justify-between space-x-2 py-2 overflow-x-auto">
                <div className="flex items-center space-x-1 text-[10px] font-mono text-[#10B981] font-bold flex-shrink-0">
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>DEQUEUE (FRONT)</span>
                </div>
                <div
                  className={`flex space-x-1.5 border-y-2 border-[#10B981]/40 py-2 px-3 rounded-md ${
                    isDarkMode ? 'bg-[#0A0B0E]' : 'bg-zinc-50'
                  }`}
                >
                  {struct.data.elements.map((elem: any, qIdx: number) => (
                    <div
                      key={qIdx}
                      className={`px-3 py-1.5 rounded border font-mono text-xs text-center ${
                        isDarkMode
                          ? 'bg-[#181920] border-[#2B2D38] text-[#E4E4E7]'
                          : 'bg-white border-zinc-300 text-zinc-900'
                      }`}
                    >
                      <div className={`text-[9px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>#{qIdx}</div>
                      <div>{typeof elem === 'object' ? JSON.stringify(elem) : String(elem)}</div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center space-x-1 text-[10px] font-mono text-[#06B6D4] font-bold flex-shrink-0">
                  <span>ENQUEUE (BACK)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            )}

            {/* 5. GRAPH VISUALIZER */}
            {struct.category === 'graph' && (struct.data?.vertices || struct.data?.nodes) && (
              <div
                className={`relative w-full overflow-x-auto rounded-lg border p-4 min-h-[200px] ${
                  isDarkMode ? 'bg-[#0A0B0E] border-[#1E2028]' : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                <svg className="w-full h-[200px]" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
                  {/* Position vertices in a circle */}
                  {(() => {
                    const verts: Array<{ id: string; label: string }> = struct.data.vertices
                      ? struct.data.vertices.map((v: string) => ({ id: String(v), label: String(v) }))
                      : (struct.data.nodes || []).map((n: any) => ({ id: String(n.id), label: String(n.label ?? n.id) }));
                    const count = Math.max(1, verts.length);
                    const cx = 50;
                    const cy = 50;
                    const r = 36;

                    const vertCoords = verts.map((v, i: number) => {
                      const angle = (2 * Math.PI * i) / count - Math.PI / 2;
                      return {
                        id: v.id,
                        label: v.label,
                        x: count === 1 ? cx : cx + r * Math.cos(angle),
                        y: count === 1 ? cy : cy + r * Math.sin(angle),
                      };
                    });

                    return (
                      <>
                        {struct.data.directed && (
                          <defs>
                            <marker
                              id={`graph-arrow-${sIdx}`}
                              viewBox="0 0 10 10"
                              refX="14"
                              refY="5"
                              markerWidth="4"
                              markerHeight="4"
                              orient="auto-start-reverse"
                            >
                              <path d="M 0 1 L 10 5 L 0 9 z" fill="#A855F7" />
                            </marker>
                          </defs>
                        )}
                        {/* Render Edges */}
                        {struct.data.edges?.map((edge: any, eIdx: number) => {
                          const u = vertCoords.find((vc) => vc.id === String(edge.from));
                          const v = vertCoords.find((vc) => vc.id === String(edge.to));
                          if (!u || !v) return null;
                          return (
                            <g key={`edge_${eIdx}`}>
                              <line
                                x1={u.x}
                                y1={u.y}
                                x2={v.x}
                                y2={v.y}
                                stroke={isDarkMode ? '#52525B' : '#94A3B8'}
                                strokeWidth="1.2"
                                markerEnd={struct.data.directed ? `url(#graph-arrow-${sIdx})` : undefined}
                              />
                              {edge.weight !== undefined && (
                                <text
                                  x={(u.x + v.x) / 2}
                                  y={(u.y + v.y) / 2 - 2}
                                  fill={isDarkMode ? '#A1A1AA' : '#475569'}
                                  fontSize="4"
                                  fontFamily="monospace"
                                  textAnchor="middle"
                                >
                                  {String(edge.weight)}
                                </text>
                              )}
                            </g>
                          );
                        })}

                        {/* Render Vertices */}
                        {vertCoords.map((v) => {
                          const isVisited = struct.data.visited?.includes(v.id);
                          const vertexKey = `vertex_${v.id}`;
                          const isSelected = selectedElementId === vertexKey;
                          return (
                            <g
                              key={v.id}
                              className="cursor-pointer transition-transform hover:scale-110"
                              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                              onClick={() => {
                                if (onSelectElement) {
                                  onSelectElement(
                                    isSelected
                                      ? null
                                      : {
                                          id: vertexKey,
                                          category: 'Graph Vertex',
                                          label: `Vertex ${v.label}`,
                                          value: v.id,
                                          details: {
                                            'Vertex ID': v.id,
                                            'Visited Status': isVisited ? 'Visited' : 'Unvisited',
                                            'Connected Edges': struct.data.edges?.filter((e: any) => String(e.from) === v.id || String(e.to) === v.id).length || 0,
                                          },
                                        }
                                  );
                                }
                              }}
                            >
                              <circle
                                cx={v.x}
                                cy={v.y}
                                r="6.5"
                                fill={isSelected ? '#06B6D4' : isVisited ? '#10B981' : isDarkMode ? '#181920' : '#FFFFFF'}
                                stroke={isSelected ? (isDarkMode ? '#FFFFFF' : '#0F172A') : isVisited ? '#34D399' : '#A855F7'}
                                strokeWidth={isSelected ? '2' : '1.5'}
                              />
                              <text
                                x={v.x}
                                y={v.y}
                                fill={isSelected ? '#000000' : isVisited ? '#FFFFFF' : isDarkMode ? '#FFFFFF' : '#0F172A'}
                                fontSize="4.5"
                                fontWeight="bold"
                                fontFamily="monospace"
                                textAnchor="middle"
                                dominantBaseline="central"
                              >
                                {v.label.slice(0, 3)}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
                </svg>
              </div>
            )}

            {/* 6. GENERIC OBJECT / RECORD VISUALIZER */}
            {struct.category === 'object' && struct.data?.fields && (
              <div className="space-y-1.5 font-mono text-xs">
                {struct.data.fields.map(([fKey, fVal]: [string, any]) => {
                  const isObject = typeof fVal === 'object' && fVal !== null;
                  const isExp = Boolean(expandedObjects[`${struct.data.name}_${fKey}`]);

                  return (
                    <div
                      key={fKey}
                      className={`rounded border p-2 flex flex-col space-y-1 min-w-0 overflow-hidden ${
                        isDarkMode ? 'border-[#22242D] bg-[#15161C]' : 'border-zinc-200 bg-zinc-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center space-x-2 min-w-0">
                          {isObject && (
                            <button
                              onClick={() => toggleObjectExpand(`${struct.data.name}_${fKey}`)}
                              className={`p-0.5 flex-shrink-0 ${
                                isDarkMode ? 'text-[#71717A] hover:text-white' : 'text-zinc-500 hover:text-zinc-900'
                              }`}
                            >
                              {isExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          <span className="text-[#06B6D4] font-semibold truncate">{fKey}:</span>
                        </div>
                        <span
                          className={`font-semibold min-w-0 max-w-full break-all text-right ${
                            isDarkMode ? 'text-[#E4E4E7]' : 'text-zinc-900'
                          }`}
                          title={!isObject ? String(fVal) : undefined}
                        >
                          {!isObject ? String(fVal) : isExp ? '' : `Object (${Object.keys(fVal).length} keys)`}
                        </span>
                      </div>
                      {isObject && isExp && (
                        <div
                          className={`pl-4 pt-1 border-l space-y-1 text-[11px] ${
                            isDarkMode ? 'border-[#282A36] text-[#A1A1AA]' : 'border-zinc-300 text-zinc-600'
                          }`}
                        >
                          {Object.entries(fVal).map(([subK, subV]) => (
                            <div key={subK} className="flex justify-between">
                              <span className={isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}>{subK}:</span>
                              <span>{String(subV)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* 7. LINKED LIST VISUALIZER */}
            {struct.category === 'linked_list' && struct.data?.nodes && (
              <div className="space-y-2">
                {struct.data.hasCycle && (
                  <div className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30 font-mono text-[10px]">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Cycle Detected in Linked List</span>
                  </div>
                )}
                <div className="overflow-x-auto pb-1.5">
                  <div className="inline-flex items-center space-x-2 pt-1">
                    {struct.data.nodes.map((node: any, nIdx: number) => (
                      <React.Fragment key={nIdx}>
                        <div
                          className={`flex flex-col rounded-lg border font-mono text-xs overflow-hidden shadow-sm ${
                            isDarkMode ? 'border-[#2B2D38] bg-[#181920]' : 'border-zinc-300 bg-white'
                          }`}
                        >
                          {node.address && (
                            <div
                              className={`px-2 py-0.5 text-[9px] border-b ${
                                isDarkMode
                                  ? 'bg-[#111218] text-[#71717A] border-[#2B2D38]'
                                  : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                              }`}
                            >
                              {node.address}
                            </div>
                          )}
                          <div className="flex items-center">
                            <div
                              className={`px-3 py-1.5 font-bold text-[#06B6D4] border-r ${
                                isDarkMode ? 'bg-[#1F212B] border-[#2B2D38]' : 'bg-zinc-50 border-zinc-200'
                              }`}
                            >
                              val: {String(node.value)}
                            </div>
                            <div className={`px-2 py-1.5 text-[10px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                              {node.nextAddress ? node.nextAddress : 'next'}
                            </div>
                          </div>
                        </div>
                        {nIdx < (struct.data.nodes?.length ?? 0) - 1 ? (
                          <ArrowRight className="w-4 h-4 text-[#FF9100] flex-shrink-0" />
                        ) : (
                          <div className="flex items-center space-x-1 text-[10px] font-mono text-[#EF4444] font-bold px-2 py-1 bg-[#EF4444]/10 rounded border border-[#EF4444]/30">
                            <ArrowRight className="w-3.5 h-3.5" />
                            <span>NULL</span>
                          </div>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 8. RECURSION CALL TREE / STACK VISUALIZER */}
            {struct.category === 'recursion' && (struct.data?.nodes || struct.data?.frames) && (
              <div className="space-y-2.5">
                {Array.isArray(struct.data.nodes) && struct.data.nodes.length > 0 ? (
                  <div className="space-y-2">
                    <div
                      className={`relative w-full overflow-x-auto rounded-lg border p-3 ${
                        isDarkMode ? 'bg-[#0A0B0E] border-[#1E2028]' : 'bg-zinc-50 border-zinc-200'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-[260px]">
                        {struct.data.nodes.map((node: any, nIdx: number) => {
                          const nodeId = node.id || `rec_${nIdx}`;
                          const isSelected = selectedElementId === nodeId;
                          const isActive = node.status === 'active' || node.active;
                          const isReturned = node.status === 'returned';
                          const depth = Number(node.depth ?? 0);
                          const argsText = node.args
                            ? Object.entries(node.args)
                                .map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
                                .join(', ')
                            : node.argsText || '';

                          return (
                            <div
                              key={nodeId}
                              onClick={() => {
                                if (onSelectElement) {
                                  onSelectElement(
                                    isSelected
                                      ? null
                                      : {
                                          id: nodeId,
                                          category: 'Recursion Call Node',
                                          label: nodeId,
                                          value: `${node.functionName || node.name}(${argsText})`,
                                          details: {
                                            Function: `${node.functionName || node.name}(${argsText})`,
                                            Depth: depth,
                                            Line: node.line ?? '-',
                                            Status: isActive ? 'Active' : isReturned ? 'Returned' : 'Called',
                                            ...(node.returnValue !== undefined
                                              ? { 'Return Value': JSON.stringify(node.returnValue) }
                                              : {}),
                                          },
                                        }
                                  );
                                }
                              }}
                              style={{ marginLeft: `${Math.min(depth, 8) * 18}px` }}
                              className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border font-mono text-xs cursor-pointer transition-all ${
                                isSelected
                                  ? isDarkMode
                                    ? 'bg-[#06B6D4]/20 border-[#06B6D4] text-white'
                                    : 'bg-cyan-50 border-[#06B6D4] text-zinc-900'
                                  : isActive
                                  ? isDarkMode
                                    ? 'bg-[#FF9100]/15 border-[#FF9100]/60 text-white'
                                    : 'bg-orange-50 border-orange-400 text-zinc-900'
                                  : isReturned
                                  ? isDarkMode
                                    ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#D4D4D8]'
                                    : 'bg-emerald-50 border-emerald-300 text-zinc-800'
                                  : isDarkMode
                                  ? 'bg-[#15161C] border-[#262832] text-[#A1A1AA] hover:border-[#06B6D4]/50'
                                  : 'bg-white border-zinc-200 text-zinc-700 hover:border-[#06B6D4]/50'
                              }`}
                            >
                              <div className="flex items-center space-x-2 min-w-0">
                                <CornerDownRight className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-[#FF9100]' : 'text-[#06B6D4]'}`} />
                                <span className={`font-semibold truncate ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                                  {node.functionName || node.name}({argsText})
                                </span>
                                <span className={`text-[10px] flex-shrink-0 ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                                  d={depth}
                                </span>
                              </div>
                              <div className="flex items-center space-x-2 flex-shrink-0 pl-2">
                                {node.returnValue !== undefined && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] ${
                                      isDarkMode
                                        ? 'bg-[#10B981]/15 text-[#34D399] border-[#10B981]/30'
                                        : 'bg-emerald-100 text-emerald-700 border-emerald-300'
                                    }`}
                                  >
                                    ret: {typeof node.returnValue === 'object' ? JSON.stringify(node.returnValue) : String(node.returnValue)}
                                  </span>
                                )}
                                {isActive && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#FF9100]/20 text-[#FF9100] text-[9px] font-bold uppercase">
                                    Active
                                  </span>
                                )}
                                {node.line !== undefined && (
                                  <span className={`text-[10px] ${isDarkMode ? 'text-[#52525B]' : 'text-zinc-400'}`}>L{node.line}</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <span className={`text-[10px] font-mono block text-center ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                      Click any recursive call node to inspect arguments, depth, and return value.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {struct.data.frames.map((frame: any, fIdx: number) => (
                      <div
                        key={fIdx}
                        className={`flex items-center space-x-2 px-3 py-1.5 rounded border text-xs font-mono ${
                          isDarkMode ? 'border-[#2B2D38] bg-[#181920]' : 'border-zinc-200 bg-zinc-50'
                        }`}
                        style={{ marginLeft: `${fIdx * 12}px` }}
                      >
                        <CornerDownRight className="w-3.5 h-3.5 text-[#06B6D4]" />
                        <span className={`font-semibold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>{frame.name}()</span>
                        <span className={`text-[10px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>depth {fIdx + 1}</span>
                        <span className={`text-[10px] ${isDarkMode ? 'text-[#52525B]' : 'text-zinc-400'}`}>line {frame.line}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 9. SQL ER DIAGRAM VISUALIZER */}
            {struct.category === 'er_diagram' && Array.isArray(struct.data?.tables) && (
              <div className="space-y-3">
                <div
                  className={`grid grid-cols-1 md:grid-cols-2 gap-3 rounded-lg border p-3 ${
                    isDarkMode ? 'bg-[#0A0B0E] border-[#1E2028]' : 'bg-zinc-50 border-zinc-200'
                  }`}
                >
                  {struct.data.tables.map((table: any) => {
                    const isActiveTable = struct.data.activeTable === table.name;
                    const tableKey = `er_${table.name}`;
                    const isSelected = selectedElementId === tableKey;
                    return (
                      <div
                        key={table.name}
                        onClick={() => {
                          if (onSelectElement) {
                            onSelectElement(
                              isSelected
                                ? null
                                : {
                                    id: tableKey,
                                    category: 'SQL Table',
                                    label: tableKey,
                                    value: `${table.name} (${table.rowCount ?? 0} rows)`,
                                    details: {
                                      Table: table.name,
                                      Rows: table.rowCount ?? table.rows?.length ?? 0,
                                      Columns: table.columns?.length ?? 0,
                                      'Primary Keys': (table.columns || [])
                                        .filter((c: any) => c.isPrimaryKey)
                                        .map((c: any) => c.name)
                                        .join(', ') || 'None',
                                    },
                                  }
                            );
                          }
                        }}
                        className={`rounded-lg border overflow-hidden cursor-pointer transition-all ${
                          isSelected
                            ? isDarkMode
                              ? 'border-[#06B6D4] bg-[#141720]'
                              : 'border-[#06B6D4] bg-cyan-50/40'
                            : isActiveTable
                            ? isDarkMode
                              ? 'border-[#10B981] bg-[#121619]'
                              : 'border-[#10B981] bg-emerald-50/40'
                            : isDarkMode
                            ? 'border-[#262832] bg-[#14151B] hover:border-[#06B6D4]/50'
                            : 'border-zinc-200 bg-white hover:border-[#06B6D4]/50'
                        }`}
                      >
                        <div
                          className={`px-3 py-2 border-b flex items-center justify-between font-mono text-xs ${
                            isDarkMode ? 'bg-[#1A1C24] border-[#262832]' : 'bg-zinc-100 border-zinc-200'
                          }`}
                        >
                          <div className="flex items-center space-x-2">
                            <Table className="w-3.5 h-3.5 text-[#10B981]" />
                            <span className={`font-bold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>{table.name}</span>
                          </div>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded border ${
                              isDarkMode
                                ? 'bg-[#0A0B0E] text-[#A1A1AA] border-[#282A36]'
                                : 'bg-white text-zinc-600 border-zinc-300'
                            }`}
                          >
                            {table.rowCount ?? table.rows?.length ?? 0} rows
                          </span>
                        </div>
                        <div className={`divide-y font-mono text-[11px] ${isDarkMode ? 'divide-[#1E2028]' : 'divide-zinc-200'}`}>
                          {(table.columns || []).map((col: any) => (
                            <div
                              key={col.name}
                              className="px-3 py-1.5 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center space-x-1.5 min-w-0">
                                {col.isPrimaryKey && (
                                  <span className="inline-flex items-center px-1 py-0.5 rounded bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40 text-[9px] font-bold">
                                    <Key className="w-2.5 h-2.5 mr-0.5" />
                                    PK
                                  </span>
                                )}
                                {col.isForeignKey && (
                                  <span className="inline-flex items-center px-1 py-0.5 rounded bg-[#06B6D4]/20 text-[#06B6D4] border border-[#06B6D4]/40 text-[9px] font-bold">
                                    <Link2 className="w-2.5 h-2.5 mr-0.5" />
                                    FK
                                  </span>
                                )}
                                <span className={`font-semibold truncate ${isDarkMode ? 'text-[#E4E4E7]' : 'text-zinc-800'}`}>
                                  {col.name}
                                </span>
                              </div>
                              <div className="flex items-center space-x-1.5 flex-shrink-0">
                                <span className={`text-[10px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                                  {col.type || 'TEXT'}
                                </span>
                                {col.references && (
                                  <span
                                    className={`text-[9px] px-1 py-0.5 rounded border ${
                                      isDarkMode
                                        ? 'bg-[#181920] text-[#06B6D4] border-[#282A36]'
                                        : 'bg-cyan-50 text-cyan-700 border-cyan-200'
                                    }`}
                                  >
                                    -&gt; {col.references.table}.{col.references.column}
                                    {col.references.inferred ? ' (inferred)' : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Relationship Lines / Edges */}
                {Array.isArray(struct.data.relationships) && struct.data.relationships.length > 0 && (
                  <div
                    className={`rounded-lg border p-2.5 space-y-1.5 font-mono text-[11px] ${
                      isDarkMode ? 'border-[#1E2028] bg-[#0A0B0E]' : 'border-zinc-200 bg-zinc-50'
                    }`}
                  >
                    <div className={`text-[10px] uppercase tracking-wider font-bold ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                      Foreign Key Relationships ({struct.data.relationships.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {struct.data.relationships.map((rel: any, rIdx: number) => (
                        <div
                          key={rIdx}
                          className={`inline-flex items-center space-x-1.5 px-2 py-1 rounded border ${
                            isDarkMode
                              ? 'bg-[#15161C] border-[#262832] text-[#E4E4E7]'
                              : 'bg-white border-zinc-200 text-zinc-800'
                          }`}
                        >
                          <span className="text-[#06B6D4] font-semibold">
                            {rel.fromTable}.{rel.fromColumn}
                          </span>
                          <ArrowRight className={`w-3 h-3 ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-400'}`} />
                          <span className="text-[#10B981] font-semibold">
                            {rel.toTable}.{rel.toColumn}
                          </span>
                          <span className={`text-[9px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                            ({rel.cardinality}{rel.inferred ? ', inferred' : ''})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 10. SQL JOIN VISUALIZER */}
            {struct.category === 'sql_join' && struct.data && (
              <div className="space-y-3 font-mono text-xs">
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border text-[11px] ${
                    isDarkMode ? 'bg-[#0A0B0E] border-[#1E2028]' : 'bg-zinc-50 border-zinc-200'
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-0.5 rounded bg-[#06B6D4]/20 text-[#06B6D4] border border-[#06B6D4]/40 font-bold">
                      {struct.data.joinType} JOIN
                    </span>
                    <span className={`font-semibold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                      {struct.data.leftTable?.name}
                    </span>
                    {struct.data.rightTable && (
                      <>
                        <ArrowRight className={`w-3.5 h-3.5 ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-400'}`} />
                        <span className={`font-semibold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                          {struct.data.rightTable.name}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center space-x-2 text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
                      Matched: {struct.data.matchedCount ?? 0}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/15 text-[#D97706] border border-[#F59E0B]/30">
                      NULL-padded: {struct.data.nullPaddedCount ?? 0}
                    </span>
                    {(struct.data.filteredOutCount ?? 0) > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30">
                        Filtered: {struct.data.filteredOutCount}
                      </span>
                    )}
                  </div>
                </div>

                {(struct.data.onCondition || struct.data.whereClause) && (
                  <div className={`flex flex-wrap gap-2 text-[11px] ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'}`}>
                    {struct.data.onCondition && (
                      <span
                        className={`px-2 py-1 rounded border ${
                          isDarkMode ? 'bg-[#15161C] border-[#262832]' : 'bg-zinc-50 border-zinc-200'
                        }`}
                      >
                        ON <span className="text-[#06B6D4]">{struct.data.onCondition}</span>
                      </span>
                    )}
                    {struct.data.whereClause && (
                      <span
                        className={`px-2 py-1 rounded border ${
                          isDarkMode ? 'bg-[#15161C] border-[#262832]' : 'bg-zinc-50 border-zinc-200'
                        }`}
                      >
                        WHERE <span className="text-[#FF9100]">{struct.data.whereClause}</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Row-level Match vs NULL-padded Inspection */}
                {Array.isArray(struct.data.matches) && struct.data.matches.length > 0 && (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {struct.data.matches.map((m: any, mIdx: number) => {
                      const isNullPadded = Boolean(m.nullPaddedSide);
                      const isMatched = m.matched && !isNullPadded;
                      return (
                        <div
                          key={mIdx}
                          className={`rounded border p-2 text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                            isNullPadded
                              ? 'bg-[#F59E0B]/10 border-[#F59E0B]/40'
                              : isMatched && m.passedFilter
                              ? 'bg-[#10B981]/10 border-[#10B981]/30'
                              : isDarkMode
                              ? 'bg-[#15161C] border-[#262832] opacity-70'
                              : 'bg-zinc-50 border-zinc-200 opacity-75'
                          }`}
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase flex-shrink-0 ${
                                isNullPadded
                                  ? 'bg-[#F59E0B]/20 text-[#D97706]'
                                  : isMatched
                                  ? 'bg-[#10B981]/20 text-[#10B981]'
                                  : isDarkMode
                                  ? 'bg-[#262832] text-[#A1A1AA]'
                                  : 'bg-zinc-200 text-zinc-600'
                              }`}
                            >
                              {isNullPadded
                                ? `NULL-PAD (${m.nullPaddedSide})`
                                : isMatched
                                ? 'MATCH'
                                : 'UNMATCHED'}
                            </span>
                            <span className={`truncate ${isDarkMode ? 'text-[#E4E4E7]' : 'text-zinc-800'}`}>
                              {m.leftRow ? JSON.stringify(m.leftRow) : 'NULL'}
                            </span>
                            <ArrowRight className={`w-3 h-3 flex-shrink-0 ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-400'}`} />
                            <span className={`truncate ${isDarkMode ? 'text-[#E4E4E7]' : 'text-zinc-800'}`}>
                              {m.rightRow ? JSON.stringify(m.rightRow) : 'NULL'}
                            </span>
                          </div>
                          {!m.passedFilter && (
                            <span className="text-[9px] text-[#EF4444] flex-shrink-0">
                              Excluded by WHERE
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Result Table */}
                {Array.isArray(struct.data.resultColumns) && struct.data.resultColumns.length > 0 && (
                  <div
                    className={`overflow-x-auto rounded-lg border ${
                      isDarkMode ? 'border-[#1E2028] bg-[#0A0B0E]' : 'border-zinc-200 bg-white'
                    }`}
                  >
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr
                          className={`border-b text-[#06B6D4] ${
                            isDarkMode ? 'bg-[#181920] border-[#262832]' : 'bg-zinc-100 border-zinc-200'
                          }`}
                        >
                          {struct.data.resultColumns.map((col: string) => (
                            <th key={col} className="px-2.5 py-1.5 font-semibold whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDarkMode ? 'divide-[#1E2028]' : 'divide-zinc-200'}`}>
                        {(struct.data.resultRows || []).map((row: Record<string, any>, rIdx: number) => (
                          <tr key={rIdx} className={isDarkMode ? 'hover:bg-[#15161C]' : 'hover:bg-zinc-50'}>
                            {struct.data.resultColumns.map((col: string) => {
                              const cell = row[col];
                              const isNull = cell === null || cell === undefined;
                              return (
                                <td
                                  key={col}
                                  className={`px-2.5 py-1.5 whitespace-nowrap ${
                                    isNull
                                      ? 'text-[#F59E0B] italic'
                                      : isDarkMode
                                      ? 'text-[#E4E4E7]'
                                      : 'text-zinc-800'
                                  }`}
                                >
                                  {isNull ? 'NULL' : String(cell)}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* 11. C/C++ POINTER & MEMORY VISUALIZER */}
            {struct.category === 'pointer_memory' && struct.data && (
              <div className="space-y-3 font-mono text-xs">
                {/* Memory Safety Warnings */}
                {Array.isArray(struct.data.warnings) && struct.data.warnings.length > 0 && (
                  <div className="space-y-1.5">
                    {struct.data.warnings.map((w: any, wIdx: number) => (
                      <div
                        key={wIdx}
                        className={`flex items-start space-x-2 px-3 py-2 rounded-lg border text-[11px] ${
                          isDarkMode
                            ? 'bg-[#EF4444]/10 border-[#EF4444]/40 text-[#FCA5A5]'
                            : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                      >
                        <AlertTriangle className="w-4 h-4 text-[#EF4444] flex-shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-[#EF4444] uppercase mr-1.5">
                            [{w.kind}]
                          </span>
                          <span className={`font-semibold mr-1.5 ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                            {w.variable}
                          </span>
                          <span>(Line {w.line}): {w.message}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Stack Frames */}
                  <div
                    className={`rounded-lg border border-[#06B6D4]/30 p-3 space-y-2.5 ${
                      isDarkMode ? 'bg-[#0A0B0E]' : 'bg-zinc-50'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between border-b pb-1.5 ${
                        isDarkMode ? 'border-[#1E2028]' : 'border-zinc-200'
                      }`}
                    >
                      <span className="text-[10px] uppercase tracking-wider font-bold text-[#06B6D4]">
                        STACK
                      </span>
                      <span className={`text-[10px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                        {struct.data.stackFrames?.length ?? 0} frame(s)
                      </span>
                    </div>
                    {(struct.data.stackFrames || []).map((frame: any) => (
                      <div
                        key={frame.scopeId || frame.frameName}
                        className={`rounded border p-2 space-y-1.5 ${
                          isDarkMode ? 'border-[#262832] bg-[#121318]' : 'border-zinc-200 bg-white'
                        }`}
                      >
                        <div
                          className={`text-[11px] font-bold border-b pb-1 ${
                            isDarkMode ? 'text-white border-[#1E2028]' : 'text-zinc-900 border-zinc-200'
                          }`}
                        >
                          {frame.frameName}()
                        </div>
                        {(frame.slots || []).map((slot: any) => {
                          const slotKey = `stack_${slot.address}_${slot.name}`;
                          const isSelected = selectedElementId === slotKey;
                          const stateBadgeColor =
                            slot.pointerState === 'dangling' || slot.pointerState === 'uninitialized'
                              ? 'bg-[#EF4444]/20 text-[#EF4444] border-[#EF4444]/40'
                              : slot.pointerState === 'null'
                              ? 'bg-[#F59E0B]/20 text-[#D97706] border-[#F59E0B]/40'
                              : 'bg-[#10B981]/20 text-[#10B981] border-[#10B981]/40';

                          return (
                            <div
                              key={slotKey}
                              onClick={() => {
                                if (onSelectElement) {
                                  onSelectElement(
                                    isSelected
                                      ? null
                                      : {
                                          id: slotKey,
                                          category: 'Stack Slot',
                                          label: slotKey,
                                          value: slot.value,
                                          details: {
                                            Name: slot.name,
                                            Type: slot.type,
                                            Address: slot.address,
                                            Value: typeof slot.value === 'object' ? JSON.stringify(slot.value) : String(slot.value),
                                            ...(slot.pointsTo !== undefined ? { 'Points To': slot.pointsTo ?? 'NULL' } : {}),
                                            ...(slot.pointerState ? { State: slot.pointerState } : {}),
                                          },
                                        }
                                  );
                                }
                              }}
                              className={`px-2 py-1.5 rounded border text-[11px] cursor-pointer transition-colors min-w-0 overflow-hidden ${
                                isSelected
                                  ? 'bg-[#06B6D4]/15 border-[#06B6D4]'
                                  : isDarkMode
                                  ? 'bg-[#181920] border-[#2B2D38] hover:border-[#06B6D4]/50'
                                  : 'bg-zinc-50 border-zinc-200 hover:border-[#06B6D4]/50'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 min-w-0">
                                <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 min-w-0">
                                  <span className={`text-[10px] flex-shrink-0 ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                                    {slot.address}
                                  </span>
                                  <span className={`font-bold break-all ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                                    {slot.name}
                                  </span>
                                  <span className={`text-[10px] break-all ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'}`}>
                                    {slot.type}
                                  </span>
                                </div>
                                <span
                                  className="text-[#06B6D4] font-semibold min-w-0 max-w-full truncate ml-auto"
                                  title={typeof slot.value === 'object' ? JSON.stringify(slot.value) : String(slot.value)}
                                >
                                  {typeof slot.value === 'object' ? JSON.stringify(slot.value) : String(slot.value)}
                                </span>
                              </div>
                              {(slot.isPointer || slot.isReference) && (
                                <div
                                  className={`flex flex-wrap items-center justify-between gap-1 mt-1 pt-1 border-t text-[10px] min-w-0 ${
                                    isDarkMode ? 'border-[#22242D]' : 'border-zinc-200'
                                  }`}
                                >
                                  <span className={`break-all min-w-0 ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'}`}>
                                    {slot.isReference ? 'REF' : 'PTR'} -&gt; {slot.pointsTo ?? 'nullptr'}
                                  </span>
                                  {slot.pointerState && (
                                    <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase flex-shrink-0 ${stateBadgeColor}`}>
                                      {slot.pointerState}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>

                  {/* Heap Blocks */}
                  <div
                    className={`rounded-lg border border-[#F59E0B]/30 p-3 space-y-2.5 ${
                      isDarkMode ? 'bg-[#0A0B0E]' : 'bg-zinc-50'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between border-b pb-1.5 ${
                        isDarkMode ? 'border-[#1E2028]' : 'border-zinc-200'
                      }`}
                    >
                      <span className="text-[10px] uppercase tracking-wider font-bold text-[#F59E0B]">
                        HEAP
                      </span>
                      <span className={`text-[10px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                        {struct.data.heapBlocks?.length ?? 0} block(s)
                      </span>
                    </div>
                    {(!struct.data.heapBlocks || struct.data.heapBlocks.length === 0) ? (
                      <div className={`text-[11px] py-4 text-center ${isDarkMode ? 'text-[#52525B]' : 'text-zinc-500'}`}>
                        No dynamic heap allocations (new / malloc) active.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {struct.data.heapBlocks.map((block: any) => {
                          const blockKey = `heap_${block.address}`;
                          const isSelected = selectedElementId === blockKey;
                          return (
                            <div
                              key={blockKey}
                              onClick={() => {
                                if (onSelectElement) {
                                  onSelectElement(
                                    isSelected
                                      ? null
                                      : {
                                          id: blockKey,
                                          category: 'Heap Block',
                                          label: blockKey,
                                          value: block.value,
                                          details: {
                                            Address: block.address,
                                            Type: block.type,
                                            Size: `${block.size} bytes`,
                                            Status: block.freed ? `Freed (L${block.freedAtLine ?? '?'})` : 'Live',
                                            Allocated: `Line ${block.allocatedAtLine}`,
                                          },
                                        }
                                  );
                                }
                              }}
                              className={`p-2 rounded border text-[11px] cursor-pointer transition-colors min-w-0 overflow-hidden ${
                                block.freed
                                  ? 'bg-[#EF4444]/10 border-[#EF4444]/40 opacity-80'
                                  : isSelected
                                  ? 'bg-[#06B6D4]/15 border-[#06B6D4]'
                                  : isDarkMode
                                  ? 'bg-[#181920] border-[#2B2D38] hover:border-[#F59E0B]/50'
                                  : 'bg-white border-zinc-200 hover:border-[#F59E0B]/50'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                                <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 min-w-0">
                                  <span className="text-[#F59E0B] font-bold flex-shrink-0">{block.address}</span>
                                  <span className={`break-all ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'}`}>
                                    {block.type} ({block.size}B)
                                  </span>
                                </div>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase flex-shrink-0 ${
                                    block.freed
                                      ? 'bg-[#EF4444]/20 text-[#EF4444]'
                                      : 'bg-[#10B981]/20 text-[#10B981]'
                                  }`}
                                >
                                  {block.freed ? 'FREED' : 'LIVE'}
                                </span>
                              </div>
                              <div
                                className={`mt-1 break-all max-h-16 overflow-y-auto ${
                                  isDarkMode ? 'text-white' : 'text-zinc-900'
                                }`}
                                title={typeof block.value === 'object' ? JSON.stringify(block.value) : String(block.value)}
                              >
                                value: {typeof block.value === 'object' ? JSON.stringify(block.value) : String(block.value)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Pointer & Reference Links */}
                {Array.isArray(struct.data.edges) && struct.data.edges.length > 0 && (
                  <div
                    className={`rounded-lg border p-2.5 space-y-1.5 ${
                      isDarkMode ? 'border-[#1E2028] bg-[#0A0B0E]' : 'border-zinc-200 bg-zinc-50'
                    }`}
                  >
                    <div className={`text-[10px] uppercase tracking-wider font-bold ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                      Pointer & Reference Links ({struct.data.edges.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {struct.data.edges.map((edge: any, eIdx: number) => {
                        const targetHeap = (struct.data.heapBlocks || []).find(
                          (b: any) => b.address === edge.toAddress
                        );
                        const targetStack = !targetHeap
                          ? (struct.data.stackFrames || [])
                              .flatMap((f: any) => f.slots || [])
                              .find((s: any) => s.address === edge.toAddress)
                          : undefined;
                        const targetDesc = targetHeap
                          ? `[${edge.toAddress}] Heap: ${
                              typeof targetHeap.value === 'object'
                                ? JSON.stringify(targetHeap.value)
                                : String(targetHeap.value)
                            }`
                          : targetStack
                          ? `${targetStack.name} (${edge.toAddress})`
                          : edge.toAddress ?? 'nullptr';

                        return (
                          <div
                            key={eIdx}
                            className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded border text-[11px] ${
                              edge.state === 'dangling' || edge.state === 'uninitialized'
                                ? isDarkMode
                                  ? 'bg-[#EF4444]/10 border-[#EF4444]/40 text-[#FCA5A5]'
                                  : 'bg-red-50 border-red-200 text-red-700'
                                : edge.state === 'null'
                                ? isDarkMode
                                  ? 'bg-[#F59E0B]/10 border-[#F59E0B]/40 text-[#FBBF24]'
                                  : 'bg-amber-50 border-amber-200 text-amber-700'
                                : isDarkMode
                                ? 'bg-[#15161C] border-[#262832] text-[#E4E4E7]'
                                : 'bg-white border-zinc-200 text-zinc-800'
                            }`}
                          >
                            <span className={`font-bold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>{edge.fromName}</span>
                            <span className={isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}>({edge.fromAddress})</span>
                            <ArrowRight className="w-3 h-3 text-[#06B6D4] flex-shrink-0" />
                            <span className="text-[#06B6D4] font-semibold">{targetDesc}</span>
                            <span className={`text-[9px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>[{edge.kind}]</span>
                            {edge.state && edge.state !== 'valid' && (
                              <span
                                className={`px-1 py-0.5 rounded text-[9px] font-bold uppercase ${
                                  isDarkMode ? 'bg-black/30' : 'bg-zinc-200'
                                }`}
                              >
                                {edge.state}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 12. C++ VTABLE & POLYMORPHISM VISUALIZER */}
            {struct.category === 'vtable' && struct.data && (
              <div className="space-y-3 font-mono text-xs">
                {/* Last Dispatch Banner */}
                {struct.data.lastDispatch && (
                  <div className="rounded-lg border border-[#EC4899]/40 bg-[#EC4899]/10 p-2.5 text-[11px] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                          struct.data.lastDispatch.dispatchKind === 'virtual'
                            ? 'bg-[#EC4899]/25 text-[#EC4899]'
                            : 'bg-[#3B82F6]/25 text-[#3B82F6]'
                        }`}
                      >
                        {struct.data.lastDispatch.dispatchKind} dispatch
                      </span>
                      <span className={`font-semibold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>
                        {struct.data.lastDispatch.receiver}.{struct.data.lastDispatch.methodName}()
                      </span>
                      <ArrowRight className={`w-3.5 h-3.5 ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-400'}`} />
                      <span className="text-[#10B981] font-bold">
                        {struct.data.lastDispatch.resolvedTarget}
                      </span>
                    </div>
                    <span className={`text-[10px] ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'}`}>
                      static: {struct.data.lastDispatch.staticType} | dynamic: {struct.data.lastDispatch.dynamicType} (L{struct.data.lastDispatch.line})
                    </span>
                  </div>
                )}

                {/* Live Instances with vptr */}
                {Array.isArray(struct.data.instances) && struct.data.instances.length > 0 && (
                  <div
                    className={`rounded-lg border p-3 space-y-2 ${
                      isDarkMode ? 'border-[#1E2028] bg-[#0A0B0E]' : 'border-zinc-200 bg-zinc-50'
                    }`}
                  >
                    <div className="text-[10px] uppercase tracking-wider font-bold text-[#06B6D4]">
                      Polymorphic Instances (vptr -&gt; vtable)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {struct.data.instances.map((inst: any, iIdx: number) => (
                        <div
                          key={iIdx}
                          className={`rounded border p-2 text-[11px] space-y-1 ${
                            isDarkMode ? 'border-[#262832] bg-[#15161C]' : 'border-zinc-200 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`font-bold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>{inst.label}</span>
                            <span className={`text-[10px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>{inst.address}</span>
                          </div>
                          <div className={`text-[10px] ${isDarkMode ? 'text-[#A1A1AA]' : 'text-zinc-600'}`}>
                            static: <span className={isDarkMode ? 'text-[#E4E4E7]' : 'text-zinc-900'}>{inst.staticType}</span> | dynamic:{' '}
                            <span className="text-[#EC4899] font-semibold">{inst.dynamicType}</span>
                          </div>
                          <div className="flex items-center space-x-1 text-[10px] text-[#06B6D4]">
                            <span>vptr</span>
                            <ArrowRight className="w-3 h-3" />
                            <span className="font-semibold">{inst.vptr}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Per-Class VTable Definitions */}
                {Array.isArray(struct.data.classes) && struct.data.classes.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {struct.data.classes.map((cls: any) => (
                      <div
                        key={cls.name}
                        className={`rounded-lg border overflow-hidden ${
                          isDarkMode ? 'border-[#262832] bg-[#0A0B0E]' : 'border-zinc-200 bg-white'
                        }`}
                      >
                        <div
                          className={`px-3 py-1.5 border-b flex items-center justify-between ${
                            isDarkMode ? 'bg-[#181920] border-[#262832]' : 'bg-zinc-100 border-zinc-200'
                          }`}
                        >
                          <div className="flex items-center space-x-1.5">
                            <span className={`font-bold ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>{cls.name}</span>
                            {cls.baseClass && (
                              <span className={`text-[10px] ${isDarkMode ? 'text-[#71717A]' : 'text-zinc-500'}`}>
                                : {cls.baseClass}
                              </span>
                            )}
                            {cls.isAbstract && (
                              <span className="px-1 py-0.5 rounded bg-[#F59E0B]/20 text-[#D97706] text-[9px] font-bold">
                                abstract
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-[#EC4899]">{cls.vtableAddress}</span>
                        </div>
                        <div className={`divide-y text-[11px] ${isDarkMode ? 'divide-[#1E2028]' : 'divide-zinc-200'}`}>
                          {(cls.slots || []).map((slot: any, sIdx: number) => (
                            <div
                              key={sIdx}
                              className="px-3 py-1.5 flex items-center justify-between gap-2"
                            >
                              <span className={isDarkMode ? 'text-[#E4E4E7]' : 'text-zinc-800'}>{slot.methodName}()</span>
                              <div className="flex items-center space-x-1.5">
                                <span className="text-[#06B6D4]">{slot.definedIn}::{slot.methodName}</span>
                                {slot.isOverride && (
                                  <span className="px-1 py-0.5 rounded bg-[#10B981]/20 text-[#10B981] text-[9px]">
                                    override
                                  </span>
                                )}
                                {slot.isPureVirtual && (
                                  <span className="px-1 py-0.5 rounded bg-[#EF4444]/20 text-[#EF4444] text-[9px]">
                                    = 0
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

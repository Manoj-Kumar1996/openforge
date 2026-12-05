'use client';

import { Code2 } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import type { Phase } from './workspace';

interface EditorPanelProps {
  files: Record<string, string>;
  activeFile: string | null;
  onSelect: (path: string) => void;
  phase: Phase;
  hiddenOnMobile?: boolean;
}

type TreeNode =
  | { kind: 'dir'; name: string; path: string; children: TreeNode[] }
  | { kind: 'file'; name: string; path: string };

function buildTree(paths: string[]): TreeNode[] {
  const root: TreeNode[] = [];
  for (const path of paths) {
    const parts = path.split('/');
    let level = root;
    let acc = '';
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      if (!name) continue;
      acc = acc ? `${acc}/${name}` : name;
      const isFile = i === parts.length - 1;
      let node = level.find((n) => n.name === name);
      if (!node) {
        node = isFile
          ? { kind: 'file', name, path: acc }
          : { kind: 'dir', name, path: acc, children: [] };
        level.push(node);
      }
      if (node.kind === 'dir' && !isFile) {
        level = node.children;
      }
    }
  }
  const sortRec = (nodes: TreeNode[]) => {
    nodes.sort((a, b) =>
      a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'dir' ? -1 : 1,
    );
    for (const node of nodes) {
      if (node.kind === 'dir') sortRec(node.children);
    }
  };
  sortRec(root);
  return root;
}

function Tree({
  nodes,
  depth,
  activeFile,
  onSelect,
}: {
  nodes: TreeNode[];
  depth: number;
  activeFile: string | null;
  onSelect: (path: string) => void;
}) {
  return (
    <ul>
      {nodes.map((node) => (
        <li key={node.path}>
          {node.kind === 'dir' ? (
            <div
              className="flex items-center gap-1.5 py-0.5 pr-2 text-[12.5px] text-zinc-400"
              style={{ paddingLeft: 8 + depth * 12 }}
            >
              <span aria-hidden>📁</span>
              <span className="truncate font-medium">{node.name}</span>
            </div>
          ) : (
            <button
              onClick={() => onSelect(node.path)}
              title={node.path}
              className={`flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left text-[12.5px] transition ${
                activeFile === node.path
                  ? 'bg-indigo-500/15 text-indigo-300'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
              style={{ paddingLeft: 8 + depth * 12 }}
            >
              <span aria-hidden>📄</span>
              <span className="truncate">{node.name}</span>
            </button>
          )}
          {node.kind === 'dir' && node.children.length > 0 && (
            <Tree
              nodes={node.children}
              depth={depth + 1}
              activeFile={activeFile}
              onSelect={onSelect}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

export default function EditorPanel({
  files,
  activeFile,
  onSelect,
  phase,
  hiddenOnMobile = false,
}: EditorPanelProps) {
  const paths = useMemo(() => Object.keys(files).sort(), [files]);
  const tree = useMemo(() => buildTree(paths), [paths]);
  const content = activeFile ? (files[activeFile] ?? '') : '';
  const lines = useMemo(() => content.split('\n'), [content]);
  const codeRef = useRef<HTMLDivElement>(null);
  const streaming = phase === 'running';

  useEffect(() => {
    if (streaming && codeRef.current) {
      codeRef.current.scrollTop = codeRef.current.scrollHeight;
    }
  }, [content, streaming]);

  return (
    <section
      className={`${
        hiddenOnMobile ? 'hidden' : 'flex'
      } min-h-0 min-w-0 flex-col border-zinc-800 bg-zinc-950 lg:flex lg:border-x`}
    >
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-zinc-800 px-3">
        <span className="flex shrink-0 items-center gap-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
          <Code2 size={12} className="text-violet-400" />
          Code Editor
        </span>
        <span className="truncate text-[11px] text-zinc-500">
          {activeFile ?? `${paths.length} files`}
        </span>
      </div>

      <div className="flex min-h-0 flex-1">
        <aside className="w-32 shrink-0 overflow-y-auto border-r border-zinc-800 py-2 sm:w-44 lg:w-48">
          {paths.length === 0 ? (
            <p className="px-3 py-2 text-[12px] leading-relaxed text-zinc-600">
              Files appear here as the AI writes them.
            </p>
          ) : (
            <Tree nodes={tree} depth={0} activeFile={activeFile} onSelect={onSelect} />
          )}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-8 shrink-0 items-center gap-2 border-b border-zinc-800/70 bg-zinc-900/40 px-3">
            <span className="truncate font-mono text-[11.5px] text-zinc-400">
              {activeFile ?? 'no file selected'}
            </span>
            {streaming && activeFile && (
              <span className="flex shrink-0 items-center gap-1 text-[10px] text-amber-400">
                <span className="h-1 w-1 animate-pulse rounded-full bg-amber-400" />
                writing
              </span>
            )}
          </div>

          <div ref={codeRef} className="min-h-0 flex-1 overflow-auto">
            {activeFile ? (
              <div className="min-w-max py-2 font-mono text-[12px] leading-5 sm:text-[12.5px]">
                {lines.map((line, i) => (
                  <div key={i} className="flex hover:bg-zinc-900/60">
                    <span className="w-9 shrink-0 select-none pr-2 text-right text-zinc-700 sm:w-11 sm:pr-3">
                      {i + 1}
                    </span>
                    <span className="whitespace-pre pr-6 text-zinc-300">
                      {line === '' ? ' ' : line}
                    </span>
                  </div>
                ))}
                {streaming && (
                  <div className="flex">
                    <span className="w-9 shrink-0 select-none pr-2 text-right text-zinc-700 sm:w-11 sm:pr-3">
                      {lines.length + 1}
                    </span>
                    <span className="ml-0 inline-block h-4 w-2 animate-pulse bg-indigo-400" />
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-full items-center justify-center p-6">
                <p className="max-w-52 text-center text-xs leading-relaxed text-zinc-600">
                  Select a file from the tree, or ask the AI to start building.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

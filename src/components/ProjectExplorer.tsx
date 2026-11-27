import { useMemo, useState } from 'react';
import { Binary, Check, Copy, FileCode2, Globe, Lock, Search } from 'lucide-react';
import type { BotFileEntry } from '../types';

interface ProjectExplorerProps {
  files: BotFileEntry[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onDownloadFullDev: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function ProjectExplorer({
  files,
  loading,
  error,
  onRetry,
  onDownloadFullDev,
}: ProjectExplorerProps) {
  const [selectedPath, setSelectedPath] = useState<string>('README.md');
  const [filter, setFilter] = useState<'all' | 'public' | 'private'>('all');
  const [search, setSearch] = useState<string>('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((file) => {
      if (filter !== 'all' && file.visibility !== filter) return false;
      if (q && !file.path.toLowerCase().includes(q) && !file.role.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [files, filter, search]);

  const activeFile = useMemo(() => {
    return (
      filteredFiles.find((f) => f.path === selectedPath) ??
      files.find((f) => f.path === selectedPath) ??
      filteredFiles[0] ??
      null
    );
  }, [filteredFiles, files, selectedPath]);

  const handleCopy = async (file: BotFileEntry) => {
    if (file.encoding === 'base64') return;
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      setTimeout(() => setCopiedPath((prev) => (prev === file.path ? null : prev)), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  if (loading) {
    return (
      <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
          <div className="h-5 w-48 bg-slate-100 rounded animate-pulse" />
          <div className="h-8 w-32 bg-slate-100 rounded animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
          <div className="lg:col-span-4 border-r border-slate-200 p-4 space-y-3">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
          <div className="lg:col-span-8 p-6 space-y-3">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="h-4 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="border border-red-200 bg-white rounded-xl p-8 text-center">
        <p className="text-sm font-medium text-red-700 mb-3">{error}</p>
        <button
          onClick={onRetry}
          className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          Retry Loading Files
        </button>
      </div>
    );
  }

  const publicCount = files.filter((f) => f.visibility === 'public').length;
  const privateCount = files.filter((f) => f.visibility === 'private').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            GitHub-Ready Telegram Bot Repository
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            The top-right download exports only public-safe files (including{' '}
            <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
              protected_core/hc_core.pak
            </code>
            ) so you can push straight to GitHub and deploy with just{' '}
            <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
              BOT_TOKEN
            </code>
            .
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600 font-mono tabular-nums shrink-0">
          <span className="text-emerald-700 font-medium">{publicCount} GitHub-ready</span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-700 font-medium">{privateCount} private</span>
          <span aria-hidden="true">·</span>
          <button
            onClick={onDownloadFullDev}
            className="font-sans font-medium text-slate-700 underline underline-offset-2 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            Download Full Dev (.zip)
          </button>
        </div>
      </div>

      <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter files..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'All Files' },
                { id: 'public', label: 'GitHub Public' },
                { id: 'private', label: 'Private Source' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
            {filteredFiles.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No files match your filter.
              </div>
            ) : (
              filteredFiles.map((file) => {
                const isSelected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-start gap-3 ${
                      isSelected ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-900'
                    }`}
                  >
                    {file.visibility === 'private' ? (
                      <Lock
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isSelected ? 'text-amber-300' : 'text-amber-600'
                        }`}
                      />
                    ) : file.encoding === 'base64' ? (
                      <Binary
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isSelected ? 'text-emerald-300' : 'text-emerald-600'
                        }`}
                      />
                    ) : (
                      <FileCode2
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isSelected ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-mono font-medium truncate">{file.path}</div>
                      <div
                        className={`text-xs mt-0.5 flex items-center gap-1.5 ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        <span className="truncate">{file.role}</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 flex flex-col min-w-0 bg-slate-950 text-slate-100">
            {activeFile ? (
              <>
                <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between gap-4 bg-slate-900">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-mono font-medium text-white truncate">
                      <span>{activeFile.path}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        {activeFile.visibility === 'private' ? (
                          <>
                            <Lock className="w-3 h-3 text-amber-400" />
                            <span className="text-amber-300">Excluded from GitHub ZIP</span>
                          </>
                        ) : (
                          <>
                            <Globe className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-300">Public GitHub Safe</span>
                          </>
                        )}
                      </span>
                      {activeFile.encoding === 'utf-8' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{activeFile.lines} lines</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{formatBytes(activeFile.size)}</span>
                    </div>
                  </div>

                  {activeFile.encoding === 'utf-8' && (
                    <button
                      onClick={() => handleCopy(activeFile)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {copiedPath === activeFile.path ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy File</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {activeFile.encoding === 'base64' ? (
                  <div className="p-8 flex flex-col items-center justify-center text-center min-h-[360px] space-y-3">
                    <Binary className="w-10 h-10 text-emerald-400" />
                    <div className="text-sm font-medium text-white">
                      Protected Binary Artifact ({formatBytes(activeFile.size)})
                    </div>
                    <p className="text-xs text-slate-400 max-w-md leading-relaxed">
                      This file holds compiled, zlib-compressed, and authenticated Python 3.11 bytecode. No readable source code exists inside it—it is safe to push to a public GitHub repository and runs on Railway/Render using only <code className="text-slate-200">BOT_TOKEN</code>.
                    </p>
                  </div>
                ) : (
                  <div className="p-5 overflow-auto max-h-[540px] text-xs leading-6 font-mono text-slate-200">
                    <pre className="whitespace-pre">{activeFile.content}</pre>
                  </div>
                )}
              </>
            ) : (
              <div className="p-12 text-center text-sm text-slate-400">
                Select a file from the project tree to inspect its source.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

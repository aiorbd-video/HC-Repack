import { useCallback, useEffect, useState } from 'react';
import JSZip from 'jszip';
import { Bot, Download, FolderCode, Rocket, Shield, Terminal } from 'lucide-react';
import type { BotFileEntry } from './types';
import { ProjectExplorer } from './components/ProjectExplorer';
import { ProtectionGuide } from './components/ProtectionGuide';
import { EnvelopeInspector } from './components/EnvelopeInspector';
import { DeployGuide } from './components/DeployGuide';

type SectionView = 'files' | 'deploy' | 'protection' | 'inspector';

export default function App() {
  const [view, setView] = useState<SectionView>('files');
  const [files, setFiles] = useState<BotFileEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<boolean>(false);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/bot-files');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setFiles(Array.isArray(data.files) ? data.files : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bot files');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const downloadZip = async (includePrivate: boolean) => {
    if (!files.length || downloading) return;
    setDownloading(true);
    try {
      const zip = new JSZip();
      const folderName = includePrivate ? 'hcrypt-bot-full-dev' : 'hcrypt-bot-github';
      const root = zip.folder(folderName);
      if (!root) return;
      for (const file of files) {
        if (!includePrivate && file.visibility === 'private') {
          continue;
        }
        if (file.encoding === 'base64') {
          root.file(file.path, file.content, { base64: true });
        } else {
          root.file(file.path, file.content);
        }
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${folderName}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const navItems: { id: SectionView; label: string; icon: typeof FolderCode }[] = [
    { id: 'files', label: 'Bot Project & Code', icon: FolderCode },
    { id: 'deploy', label: 'Railway / Render Deploy', icon: Rocket },
    { id: 'protection', label: 'GitHub Code Shield', icon: Shield },
    { id: 'inspector', label: 'Inspector & Bot Flow', icon: Terminal },
  ];

  const activeTitle =
    navItems.find((item) => item.id === view)?.label ?? 'Bot Project & Code';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      <aside className="w-full md:w-64 shrink-0 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col">
        <div className="px-5 h-16 border-b border-slate-200 flex items-center gap-2.5">
          <Bot className="w-5 h-5 text-slate-900 shrink-0" />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            HCrypt Bot Studio
          </span>
        </div>

        <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 text-left ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden md:block mt-auto p-5 border-t border-slate-200 text-xs text-slate-500 space-y-2">
          <div className="font-semibold text-slate-700">GitHub Ready</div>
          <p className="leading-relaxed">
            GitHub ZIP excludes <code className="font-mono text-slate-800">private_src/</code> and ships <code className="font-mono text-slate-800">protected_core/hc_core.pak</code> so you only need <code className="font-mono text-slate-800">BOT_TOKEN</code> on Railway or Render.
          </p>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0">
            <span className="truncate">telegram-bot</span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-slate-900 truncate">{activeTitle}</span>
          </div>

          <button
            onClick={() => downloadZip(false)}
            disabled={loading || !files.length || downloading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloading ? 'Packaging...' : 'Download GitHub Repo (.zip)'}</span>
          </button>
        </header>

        <main className="flex-1 p-6 max-w-[1240px] w-full mx-auto">
          {view === 'files' && (
            <ProjectExplorer
              files={files}
              loading={loading}
              error={error}
              onRetry={loadFiles}
              onDownloadFullDev={() => downloadZip(true)}
            />
          )}
          {view === 'deploy' && <DeployGuide />}
          {view === 'protection' && <ProtectionGuide />}
          {view === 'inspector' && <EnvelopeInspector />}
        </main>
      </div>
    </div>
  );
}

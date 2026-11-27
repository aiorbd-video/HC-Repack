import { useState } from 'react';
import { Check, Copy, ExternalLink, Server, CheckSquare, Square } from 'lucide-react';

type PlatformId = 'railway' | 'render' | 'koyeb';

const PLATFORMS: Record<
  PlatformId,
  {
    name: string;
    costNote: string;
    steps: string[];
    envVars: { key: string; value: string; note: string }[];
  }
> = {
  railway: {
    name: 'Railway',
    costNote: 'Auto-detects railway.json & Dockerfile · Only BOT_TOKEN needed',
    steps: [
      'Click "Download GitHub Repo (.zip)" in the top bar and push the extracted files to your public GitHub repository.',
      'Sign in at railway.app -> New Project -> Deploy from GitHub repo -> select your repository.',
      'Open the Variables tab and add ONLY `BOT_TOKEN` (from @BotFather).',
      'Railway builds the Dockerfile automatically, starts `python bot.py`, and passes the `/health` check.',
    ],
    envVars: [
      { key: 'BOT_TOKEN', value: '123456:ABC... (from @BotFather)', note: 'Required' },
      { key: 'MAX_FILE_MB', value: '10', note: 'Optional (default 10)' },
    ],
  },
  render: {
    name: 'Render (Free Web Service)',
    costNote: '100% Free Web Service · Uses render.yaml & built-in /health',
    steps: [
      'Push the GitHub-ready folder (containing protected_core/hc_core.pak & render.yaml) to your GitHub repo.',
      'In Render Dashboard, click New + -> Blueprint (or Web Service) and connect your GitHub repository.',
      'Render reads Python 3.11.9 from `.python-version` / `render.yaml`, installs `requirements.txt`, and runs `python bot.py`.',
      'Add ONLY `BOT_TOKEN` in Environment Variables and deploy.',
      'Optional: Add a free UptimeRobot ping to `https://your-app.onrender.com/health` every 5–10 minutes so the free service stays awake.',
    ],
    envVars: [
      { key: 'BOT_TOKEN', value: '123456:ABC... (from @BotFather)', note: 'Required' },
      { key: 'PYTHON_VERSION', value: '3.11.9', note: 'Set in render.yaml' },
    ],
  },
  koyeb: {
    name: 'Koyeb (Free Tier)',
    costNote: 'Free starter Web Service · Uses Dockerfile on port 8080',
    steps: [
      'Push the GitHub-ready folder to your public GitHub repository.',
      'In Koyeb, click Create App -> GitHub and select your repository.',
      'Select Docker builder, Port 8080, and Healthcheck path `/health`.',
      'Add `BOT_TOKEN` under Environment Variables and click Deploy.',
    ],
    envVars: [
      { key: 'BOT_TOKEN', value: '123456:ABC... (from @BotFather)', note: 'Required' },
      { key: 'PORT', value: '8080', note: 'Exposed in Dockerfile' },
    ],
  },
};

const CHECKLIST_ITEMS = [
  { id: 'botfather', label: 'Created bot via @BotFather (/newbot) & copied BOT_TOKEN' },
  { id: 'zip', label: 'Downloaded GitHub Repo (.zip) — raw private_src/ is excluded automatically' },
  { id: 'github', label: 'Pushed files (including protected_core/hc_core.pak) to your GitHub repository' },
  { id: 'link', label: 'Linked GitHub repo in Railway or Render' },
  { id: 'token', label: 'Added BOT_TOKEN in Environment Variables and deployed' },
];

export function DeployGuide() {
  const [platform, setPlatform] = useState<PlatformId>('railway');
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const active = PLATFORMS[platform];

  const toggleItem = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyCommand = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const botfatherCommands = [
    'start - Start the bot',
    'help - Usage & credential formats',
    'status - Check bot uptime & protection mode',
    'cancel - Cancel pending password/HWID prompt',
  ].join('\n');

  const completedCount = CHECKLIST_ITEMS.filter((i) => checked[i.id]).length;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 border border-slate-200 bg-white rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              One-Variable GitHub Deploy (Railway / Render / Koyeb)
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              রিপোজিটরিতে আগে থেকেই <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">protected_core/hc_core.pak</code> তৈরি করা আছে। তাই Railway বা Render-এ গিটহাব রিপো লিংক করে শুধু <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">BOT_TOKEN</code> দিলেই বট সরাসরি ডিপ্লয় ও কানেক্ট হয়ে যাবে।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                { id: 'railway', label: 'Railway' },
                { id: 'render', label: 'Render Free' },
                { id: 'koyeb', label: 'Koyeb Free' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setPlatform(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  platform === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-slate-700" />
                <h3 className="text-base font-semibold text-slate-900">{active.name}</h3>
              </div>
              <span className="text-xs text-slate-500">{active.costNote}</span>
            </div>

            <ol className="space-y-3 text-sm text-slate-700">
              {active.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-500 mt-0.5 shrink-0">
                    0{idx + 1}.
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                Environment Variables
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {active.envVars.map((env) => (
                  <div key={env.key} className="px-4 py-2.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-mono font-semibold text-slate-900">{env.key}</div>
                      <div className="text-slate-500 mt-0.5">{env.value}</div>
                    </div>
                    <span className="text-slate-600 font-medium shrink-0">{env.note}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 space-y-6">
          <div className="border border-slate-200 bg-white rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                @BotFather Setup
              </h3>
              <a
                href="https://t.me/BotFather"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
              >
                <span>Open @BotFather</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <ol className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li>1. Send <code className="font-mono text-slate-900">/newbot</code> to @BotFather and choose a name &amp; username ending in <code className="font-mono text-slate-900">bot</code>.</li>
              <li>2. Copy the HTTP API Token and paste it as <code className="font-mono text-slate-900">BOT_TOKEN</code> in Railway/Render Variables.</li>
              <li>3. Optional: Send <code className="font-mono text-slate-900">/setcommands</code> and paste:</li>
            </ol>

            <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden">
              <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400">BotFather /setcommands</span>
                <button
                  onClick={() => copyCommand('bf', botfatherCommands)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap shrink-0"
                >
                  {copiedKey === 'bf' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 text-xs font-mono text-slate-200 leading-5">
                {botfatherCommands}
              </pre>
            </div>
          </div>

          <div className="border border-slate-200 bg-white rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                GitHub Deploy Checklist
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {completedCount}/{CHECKLIST_ITEMS.length} done
              </span>
            </div>

            <div className="space-y-2">
              {CHECKLIST_ITEMS.map((item) => {
                const isDone = !!checked[item.id];
                return (
                  <button
                    key={item.id}
                    onClick={() => toggleItem(item.id)}
                    className="w-full text-left flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    {isDone ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    )}
                    <span
                      className={`text-xs leading-relaxed ${
                        isDone ? 'line-through text-slate-400' : 'text-slate-700'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

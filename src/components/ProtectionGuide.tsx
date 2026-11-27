import { useState } from 'react';
import { Check, Copy, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';

function generateSecretKey(): string {
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function ProtectionGuide() {
  const [strategy, setStrategy] = useState<'pak' | 'encrypt' | 'cython'>('pak');
  const [secretKey, setSecretKey] = useState<string>(() => generateSecretKey());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const strategies = {
    pak: {
      title: 'Pre-Built Protected Bytecode Package (.pak) — Active Default',
      summary:
        'Already compiled and packaged inside protected_core/hc_core.pak! Compiles private_src/hc_core.py into stripped Python 3.11 bytecode (optimize=2), compresses with zlib, and encrypts with HMAC integrity verification. Needs ONLY BOT_TOKEN on Railway & Render.',
      commands: [
        '# Already pre-built! To rebuild locally after editing private_src/hc_core.py:',
        'python scripts/protect.py --mode pak',
        'python scripts/protect.py --audit',
      ].join('\n'),
      pros: 'Zero extra Environment Variables required—link GitHub to Railway/Render, set BOT_TOKEN, and deploy immediately.',
    },
    encrypt: {
      title: 'AES-256-GCM Encrypted Core + Server Secret (.enc)',
      summary:
        'Optional maximum lock: encrypts private_src/hc_core.py into protected_core/hc_core.enc. Nobody can decode or execute the core without CORE_SECRET_KEY stored privately in Railway/Render Variables.',
      commands: [
        'pip install -r requirements.txt',
        'python scripts/protect.py --mode encrypt',
        'python scripts/protect.py --audit',
      ].join('\n'),
      pros: 'Cryptographically locked—even the decryption key is absent from the public GitHub repository.',
    },
    cython: {
      title: 'Cython Native Machine-Code Binary (.so / .pyd)',
      summary:
        'Transpiles private_src/hc_core.py into C and compiles it with GCC into a stripped shared binary (.so on Linux, .pyd on Windows).',
      commands: [
        'pip install cython setuptools',
        'python scripts/protect.py --mode cython',
        'python scripts/protect.py --audit',
      ].join('\n'),
      pros: 'No runtime secret key required; compiled C machine code is very hard to reverse engineer.',
    },
  };

  const active = strategies[strategy];

  const envTemplate = [
    'BOT_TOKEN=1234567890:REPLACE_WITH_BOTFATHER_TOKEN',
    ...(strategy === 'encrypt' ? [`CORE_SECRET_KEY=${secretKey}`] : []),
    'MAX_FILE_MB=10',
    'ENABLE_HEALTH_SERVER=true',
  ].join('\n');

  return (
    <div className="space-y-8">
      <section className="border border-slate-200 bg-white rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              How Your Python Code Stays Hidden on Public GitHub
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-3xl leading-relaxed">
              ডাউনলোড করা GitHub Repo জিপ ফাইলে আপনার আসল <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">private_src/hc_core.py</code> ফাইলটি রাখা হয়নি—তার বদলে প্রি-বিল্ট <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">protected_core/hc_core.pak</code> বাইনারি প্যাকেজ দেওয়া আছে। তাই পাবলিক গিটহাবে কেউ আপনার ডিক্রিপ্টর সোর্স কোড দেখতে পাবে না।
            </p>
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 shrink-0">
            <ShieldCheck className="w-4 h-4" />
            <span>hc_core.pak Ready</span>
          </div>
        </div>

        <div className="mt-6">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                { id: 'pak', label: '01. Protected .pak (Default)' },
                { id: 'encrypt', label: '02. AES-256-GCM (.enc)' },
                { id: 'cython', label: '03. Cython Binary (.so)' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setStrategy(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  strategy === item.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <h3 className="text-base font-semibold text-slate-900">{active.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{active.summary}</p>
              <p className="text-xs text-slate-500">
                <span className="font-semibold text-slate-700">Why choose this:</span> {active.pros}
              </p>

              <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-300">Terminal Commands</span>
                  <button
                    onClick={() => copyText('cmd', active.commands)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 rounded transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedId === 'cmd' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-4 text-xs font-mono text-slate-100 overflow-x-auto leading-6">
                  {active.commands}
                </pre>
              </div>
            </div>

            <div className="lg:col-span-5 border border-slate-200 rounded-lg p-5 bg-slate-50/70 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-slate-700" />
                  <h4 className="text-sm font-semibold text-slate-900">
                    Environment Variables
                  </h4>
                </div>
                {strategy === 'encrypt' && (
                  <button
                    onClick={() => setSecretKey(generateSecretKey())}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md hover:bg-slate-100 text-slate-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Regenerate</span>
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {strategy === 'encrypt'
                  ? 'Add both BOT_TOKEN and CORE_SECRET_KEY to your Railway/Render Variables.'
                  : 'With the default .pak package, you ONLY need BOT_TOKEN in Railway/Render Variables.'}
              </p>

              <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden">
                <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">.env / Cloud Variables</span>
                  <button
                    onClick={() => copyText('env', envTemplate)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap shrink-0"
                  >
                    {copiedId === 'env' ? (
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
                <pre className="p-3 text-[11px] font-mono text-slate-200 overflow-x-auto leading-5">
                  {envTemplate}
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

import { useState, type ChangeEvent } from 'react';
import { FileUp, MessageSquare, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { EnvelopeMeta } from '../types';

type ScenarioKey = 'normal' | 'netmod' | 'password' | 'hwid' | 'both';

const BOT_SCENARIOS: Record<
  ScenarioKey,
  {
    label: string;
    userFile?: string;
    userText?: string;
    caption?: string;
    botReply: string;
    followUpUser?: string;
    finalReply?: string;
  }
> = {
  normal: {
    label: 'Standard .hc',
    userFile: 'singapore_vip.hc',
    botReply:
      'Decrypted: singapore_vip.hc\nEnvelope: v79 · schema 1 · schedule n1\nProfile: SSH · sg1.example.com:443 · mode 1\n\n{ "config": [ { "name": "SG VIP", "host": "sg1.example.com", "port": 443 } ] }',
  },
  netmod: {
    label: 'NetMod (.nm)',
    userText: 'nm-ssh://U2FsdGVkX1... (or sample.nm file)',
    botReply:
      'Decrypted: netmod_link.nm\nApp: NetMod (.nm) · scheme nm-ssh://\nProfile: ssh · sg1.example.com:443\nTag: SG-VIP\n\n{ "protocol": "ssh", "host": "sg1.example.com", "port": "443", "username": "vip", "password": "***" }',
  },
  password: {
    label: 'Password Locked',
    userFile: 'locked_pass.hc',
    botReply:
      'Password Required for locked_pass.hc\n\nReply with the file password (or pass: your_password).',
    followUpUser: 'pass: mySecret2026',
    finalReply:
      'Decrypted: locked_pass.hc\nEnvelope: v79 · schema 5 · schedule n7\nProfile: V2RAY · v2.example.com:443 · mode 3',
  },
  hwid: {
    label: 'HWID Locked',
    userFile: 'device_locked.hc',
    botReply:
      'HWID Required for device_locked.hc\n\nReply with your 32-character HWID (or hwid: ...).',
    followUpUser: 'A1B2C3D4E5F60718293A4B5C6D7E8F90',
    finalReply:
      'Decrypted: device_locked.hc\nEnvelope: v4 · schema 10 · schedule n12\nProfile: SSH · bd.example.net:22 · mode 0',
  },
  both: {
    label: 'HWID + Password',
    userFile: 'double_lock.hc',
    caption: 'pass: vip99\nhwid: A1B2C3D4E5F60718293A4B5C6D7E8F90',
    botReply:
      'Decrypted immediately from file caption!\nEnvelope: v79 · schema 7 · schedule n8\nOutput attached as double_lock_decrypted.json',
  },
};

export function EnvelopeInspector() {
  const [inspecting, setInspecting] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [meta, setMeta] = useState<EnvelopeMeta | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [scenario, setScenario] = useState<ScenarioKey>('normal');

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setInspecting(true);
    setInspectError(null);
    setMeta(null);

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      }
      const base64 = btoa(binary);

      const response = await fetch('/api/inspect-hc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64 }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        setInspectError(data.error || 'Could not parse .hc envelope.');
      } else {
        setMeta(data.meta);
      }
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setInspecting(false);
    }
  };

  const activeScenario = BOT_SCENARIOS[scenario];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <section className="lg:col-span-6 border border-slate-200 bg-white rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Live .hc Envelope Inspector
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Tests your Python <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">hc_core.inspect_hc()</code> directly against a real <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">.hc</code> file without exposing any secret payload.
          </p>
        </div>

        <label className="block border border-dashed border-slate-300 hover:border-slate-500 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50">
          <input
            type="file"
            accept=".hc,.txt,application/octet-stream"
            onChange={handleFileChange}
            className="hidden"
          />
          <FileUp className="w-6 h-6 text-slate-500 mx-auto mb-2" />
          <div className="text-sm font-medium text-slate-900">
            {fileName ? fileName : 'Choose a .hc file to inspect'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Reads outer envelope metadata only (up to 10 MB)
          </div>
        </label>

        {inspecting && (
          <div className="text-sm text-slate-600 py-4 text-center">
            Inspecting envelope via Python core...
          </div>
        )}

        {inspectError && (
          <div className="border border-red-200 bg-red-50/60 rounded-lg p-4 flex items-start gap-3">
            <ShieldAlert className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
            <div className="text-xs text-red-800 leading-relaxed">{inspectError}</div>
          </div>
        )}

        {meta && (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Envelope Metadata</span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Valid HCCFG</span>
              </span>
            </div>
            <dl className="divide-y divide-slate-100 text-xs">
              {[
                ['Family', meta.family],
                ['Schema', String(meta.schema)],
                ['Key Schedule', meta.key_schedule],
                ['Cipher', meta.cipher],
                ['KDF', meta.kdf],
                ['Protection', meta.protection],
                ['HWID Slots', String(meta.hwid_slot_count)],
                ['Features', meta.features?.join(', ') || 'None'],
              ].map(([k, v]) => (
                <div key={k} className="px-4 py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-mono tabular-nums text-slate-900 font-medium text-right">
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>

      <section className="lg:col-span-6 border border-slate-200 bg-white rounded-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Telegram Bot Interaction Flow
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Preview how <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">bot.py</code> handles <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">.hc</code> &amp; <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">.nm</code> files, <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">nm-*://</code> links, captions, and interactive prompts.
            </p>
          </div>
          <MessageSquare className="w-5 h-5 text-slate-400 shrink-0" />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(Object.keys(BOT_SCENARIOS) as ScenarioKey[]).map((key) => (
            <button
              key={key}
              onClick={() => setScenario(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scenario === key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {BOT_SCENARIOS[key].label}
            </button>
          ))}
        </div>

        <div className="bg-slate-950 rounded-xl p-4 space-y-3 border border-slate-800 min-h-[290px]">
          <div className="flex justify-end">
            <div className="max-w-[85%] bg-sky-600 text-white rounded-xl rounded-br-sm px-3.5 py-2.5 text-xs space-y-1">
              <div className="font-mono font-medium">
                {activeScenario.userFile
                  ? `Document: ${activeScenario.userFile}`
                  : activeScenario.userText}
              </div>
              {activeScenario.caption && (
                <pre className="font-mono text-[11px] text-sky-100 whitespace-pre-wrap">
                  {activeScenario.caption}
                </pre>
              )}
            </div>
          </div>

          <div className="flex justify-start">
            <div className="max-w-[90%] bg-slate-800 text-slate-100 rounded-xl rounded-bl-sm px-3.5 py-2.5 text-xs">
              <pre className="font-mono whitespace-pre-wrap leading-5">{activeScenario.botReply}</pre>
            </div>
          </div>

          {activeScenario.followUpUser && (
            <div className="flex justify-end">
              <div className="max-w-[85%] bg-sky-600 text-white rounded-xl rounded-br-sm px-3.5 py-2 text-xs font-mono">
                {activeScenario.followUpUser}
              </div>
            </div>
          )}

          {activeScenario.finalReply && (
            <div className="flex justify-start">
              <div className="max-w-[90%] bg-slate-800 text-slate-100 rounded-xl rounded-bl-sm px-3.5 py-2.5 text-xs">
                <pre className="font-mono whitespace-pre-wrap leading-5">
                  {activeScenario.finalReply}
                </pre>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

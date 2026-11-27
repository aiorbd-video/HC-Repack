import express from 'express';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { createServer as createViteServer } from 'vite';

interface BotFileEntry {
  path: string;
  content: string;
  encoding: 'utf-8' | 'base64';
  size: number;
  lines: number;
  visibility: 'public' | 'private';
  role: string;
}

const BOT_DIR = path.resolve(process.cwd(), 'telegram-bot');
const BINARY_EXTENSIONS = new Set(['.pak', '.enc', '.so', '.pyd', '.bin']);

function classifyFile(relPath: string): { visibility: 'public' | 'private'; role: string } {
  if (relPath.startsWith('private_src/')) {
    return { visibility: 'private', role: 'Excluded from GitHub (.gitignore)' };
  }
  if (relPath === '.env') {
    return { visibility: 'private', role: 'Local secrets (gitignored)' };
  }
  if (relPath.startsWith('protected_core/')) {
    return { visibility: 'public', role: 'Protected binary artifact (GitHub-safe)' };
  }
  if (relPath.startsWith('scripts/')) {
    return { visibility: 'public', role: 'Protection build & audit CLI' };
  }
  return { visibility: 'public', role: 'Public bot runtime / deploy config' };
}

function collectBotFiles(dir: string, baseDir: string, out: BotFileEntry[]): void {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '__pycache__' || entry.name === '.cython_build_tmp' || entry.name === '.venv') {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      collectBotFiles(fullPath, baseDir, out);
    } else if (entry.isFile() && !entry.name.endsWith('.pyc')) {
      const ext = path.extname(entry.name).toLowerCase();
      const isBinary = BINARY_EXTENSIONS.has(ext);
      const rawBuffer = fs.readFileSync(fullPath);
      const content = isBinary ? rawBuffer.toString('base64') : rawBuffer.toString('utf-8');
      const { visibility, role } = classifyFile(relPath);
      out.push({
        path: relPath,
        content,
        encoding: isBinary ? 'base64' : 'utf-8',
        size: rawBuffer.length,
        lines: isBinary ? 0 : content.split('\n').length,
        visibility,
        role,
      });
    }
  }
}

function runPythonInspect(pyScript: string, base64Input: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn('python3', ['-c', pyScript], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let errOut = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('Inspection timed out'));
    }, 5000);
    child.stdout.on('data', (d) => { out += d.toString(); });
    child.stderr.on('data', (d) => { errOut += d.toString(); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0 && !out) {
        reject(new Error(errOut || `Python exited with ${code}`));
      } else {
        resolve(out);
      }
    });
    child.stdin.write(base64Input);
    child.stdin.end();
  });
}

async function startServer(): Promise<void> {
  const app = express();
  const port = 3000;

  app.use(express.json({ limit: '12mb' }));

  app.get('/api/bot-files', (_req, res) => {
    try {
      const files: BotFileEntry[] = [];
      collectBotFiles(BOT_DIR, BOT_DIR, files);
      files.sort((a, b) => a.path.localeCompare(b.path));
      res.json({ files });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to read telegram-bot files',
      });
    }
  });

  app.post('/api/inspect-hc', async (req, res) => {
    try {
      const base64Data = req.body?.base64;
      if (typeof base64Data !== 'string' || !base64Data.length) {
        res.status(400).json({ ok: false, error: 'Missing base64 file payload' });
        return;
      }

      const rawBytes = Buffer.from(base64Data, 'base64');
      if (rawBytes.length === 0 || rawBytes.length > 10 * 1024 * 1024) {
        res.status(400).json({ ok: false, error: 'File must be between 1 byte and 10 MB' });
        return;
      }

      const pyScript = `
import base64, json, sys
sys.path.insert(0, ${JSON.stringify(BOT_DIR)})
import hc_loader
hc_core, _ = hc_loader.load_core()
raw = base64.b64decode(sys.stdin.read())
try:
    meta = hc_core.inspect_hc(raw)
    print(json.dumps({"ok": True, "meta": meta}))
except Exception as exc:
    print(json.dumps({"ok": False, "error": str(exc)}))
`;
      const resultText = await runPythonInspect(pyScript, base64Data);
      res.json(JSON.parse(resultText));
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Inspection failed',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();

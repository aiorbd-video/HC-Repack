export interface BotFileEntry {
  path: string;
  content: string;
  encoding: 'utf-8' | 'base64';
  size: number;
  lines: number;
  visibility: 'public' | 'private';
  role: string;
}

export interface EnvelopeMeta {
  family: string;
  magic: string;
  schema: number | string;
  cipher: string;
  kdf: string;
  key_schedule: string;
  features: string[];
  version_code: number | string | null;
  protection: string;
  password_kdf: string | null;
  password_opslimit: number | null;
  password_memlimit: number | null;
  hwid_slot_count: number;
}

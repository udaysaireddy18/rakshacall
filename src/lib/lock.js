const KEY = 'rakshacall.lock.v1';

function read() {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function write(value) {
  try {
    if (value) localStorage.setItem(KEY, JSON.stringify(value));
    else localStorage.removeItem(KEY);
    return true;
  } catch { return false; }
}

async function sha256(text) {
  const enc = new TextEncoder().encode(text);
  if (crypto?.subtle?.digest) {
    const buf = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // fallback (not cryptographic, but better than plain text)
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `fnv1a_${(h >>> 0).toString(16)}`;
}

export function getLock() { return read(); }
export function hasLock() { const l = read(); return Boolean(l?.hash && l?.salt); }
export async function setLock(pin) {
  const salt = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const hash = await sha256(`${salt}:${pin}`);
  return write({ salt, hash, createdAt: new Date().toISOString() });
}
export async function verifyLock(pin) {
  const l = read();
  if (!l?.hash || !l?.salt) return true;
  const hash = await sha256(`${l.salt}:${pin}`);
  return hash === l.hash;
}
export function clearLock() { return write(null); }

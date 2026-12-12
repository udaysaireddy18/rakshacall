/**
 * Local persistence. Everything lives in localStorage on this device only.
 * There is no server, no account and no upload of voice data.
 */

const KEYS = {
  profiles: 'rakshacall.profiles.v1',
  calls: 'rakshacall.calls.v1',
  settings: 'rakshacall.settings.v1',
};

export const DEFAULT_SETTINGS = {
  sensitivity: 'balanced', // strict | balanced | relaxed
  asrLang: 'en-IN',
  liveWindowSec: 3,
  liveIntervalMs: 2600,
  soundAlerts: true,
  autoSaveMode: 'off', // off | unsaved | all
  autoSaveUnsaved: false,
  autoSaveAll: false,
  historyRetentionDays: 0, // 0 = keep forever
  guardianName: '',
  guardianPhone: '',
  elderMode: false,
  trustedNumbers: [],
  scamNumbers: [],
  autoLockOnBackground: true,
  autoLockTimeoutMin: 0, // 0 = off (no inactivity timer)
};

export const newId = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    // quota exceeded or private mode
    console.warn('Could not save to localStorage:', error);
    return false;
  }
}

export const loadProfiles = () => {
  const list = read(KEYS.profiles, []);
  return Array.isArray(list) ? list.filter((p) => p && p.id && p.summary) : [];
};
export const saveProfiles = (profiles) => write(KEYS.profiles, profiles);

export const loadCalls = () => {
  const list = read(KEYS.calls, []);
  return Array.isArray(list) ? list : [];
};
export const saveCalls = (calls) => write(KEYS.calls, calls.slice(0, 120));

function normalizePhoneList(list, idPrefix = 'tn') {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const label = String(item?.label || '').trim().slice(0, 40);
    const phone = String(item?.phone || '').replace(/[^\d+]/g, '').trim().slice(0, 20);
    if (!phone) continue;
    const key = phone.replace(/[^\d]/g, '') || phone;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: typeof item?.id === 'string' && item.id ? item.id : `${idPrefix}_${key}`,
      label,
      phone,
    });
    if (out.length >= 30) break;
  }
  return out;
}

export const loadSettings = () => {
  const merged = { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) };
  let mode = merged.autoSaveMode;
  if (!['off', 'unsaved', 'all'].includes(mode)) {
    if (merged.autoSaveAll) mode = 'all';
    else if (merged.autoSaveUnsaved) mode = 'unsaved';
    else mode = 'off';
  }
  const allowedDays = [0, 7, 30, 90];
  const historyRetentionDays = allowedDays.includes(Number(merged.historyRetentionDays))
    ? Number(merged.historyRetentionDays)
    : 0;
  const allowedTimeouts = [0, 1, 5, 15];
  const autoLockTimeoutMin = allowedTimeouts.includes(Number(merged.autoLockTimeoutMin))
    ? Number(merged.autoLockTimeoutMin)
    : 0;
  return {
    ...merged,
    autoSaveMode: mode,
    autoSaveAll: mode === 'all',
    autoSaveUnsaved: mode === 'unsaved',
    historyRetentionDays,
    trustedNumbers: normalizePhoneList(merged.trustedNumbers, 'tn'),
    scamNumbers: normalizePhoneList(merged.scamNumbers, 'sn'),
    autoLockOnBackground: merged.autoLockOnBackground !== false,
    autoLockTimeoutMin,
  };
};
export const saveSettings = (settings) => write(KEYS.settings, { ...DEFAULT_SETTINGS, ...settings });

export function exportAll(profiles, calls, settings) {
  return {
    app: 'RakshaCall',
    version: 1,
    exportedAt: new Date().toISOString(),
    profiles,
    calls,
    settings,
  };
}

export function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function clearEverything() {
  Object.values(KEYS).forEach((key) => {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  });
}

export function estimateStorageBytes() {
  try {
    return Object.values(KEYS).reduce((sum, key) => sum + (localStorage.getItem(key)?.length || 0), 0);
  } catch {
    return 0;
  }
}

export function applyCallRetention(calls, days) {
  const keepDays = Number(days || 0);
  if (!keepDays || !Array.isArray(calls)) return Array.isArray(calls) ? calls : [];
  const cutoff = Date.now() - keepDays * 24 * 60 * 60 * 1000;
  return calls.filter((c) => {
    const t = new Date(c?.at || 0).getTime();
    return Number.isFinite(t) ? t >= cutoff : true;
  });
}

export { KEYS };

/**
 * IndexedDB storage for saved live-check audio clips.
 * Audio is stored locally on this device only (never uploaded).
 */

const DB_NAME = 'rakshacall.audio.v1';
const STORE = 'clips';
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open audio storage.'));
  });
}

function withStore(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const store = tx.objectStore(STORE);
        let req;
        try {
          req = fn(store);
        } catch (err) {
          db.close();
          reject(err);
          return;
        }
        tx.oncomplete = () => {
          const value = req && typeof req === 'object' && 'result' in req ? req.result : req;
          db.close();
          resolve(value);
        };
        tx.onerror = () => {
          const err = tx.error;
          db.close();
          reject(err || new Error('Audio storage transaction failed.'));
        };
        tx.onabort = () => {
          const err = tx.error;
          db.close();
          reject(err || new Error('Audio storage transaction aborted.'));
        };
      })
  );
}

function floatTo16BitPCM(float32) {
  const out = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    let s = Math.max(-1, Math.min(1, float32[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

export function encodeWav(samples, sampleRate = 16000) {
  const pcm = floatTo16BitPCM(samples || new Float32Array(0));
  const buffer = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + pcm.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, 'data');
  view.setUint32(40, pcm.length * 2, true);

  let offset = 44;
  for (let i = 0; i < pcm.length; i++, offset += 2) {
    view.setInt16(offset, pcm[i], true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function saveCallAudio(id, samples, sampleRate = 16000) {
  if (!id || !samples || !samples.length) return false;
  try {
    // Limit stored clip to ~30 seconds max to control size.
    const maxSamples = sampleRate * 30;
    const clip = samples.length > maxSamples ? samples.slice(samples.length - maxSamples) : samples;
    const blob = encodeWav(clip, sampleRate);
    await withStore('readwrite', (store) => {
      store.put(
        {
          blob,
          sampleRate,
          durationSec: clip.length / sampleRate,
          savedAt: new Date().toISOString(),
          bytes: blob.size,
        },
        id
      );
    });
    return true;
  } catch {
    return false;
  }
}

export async function getCallAudio(id) {
  if (!id) return null;
  try {
    const record = await withStore('readonly', (store) => store.get(id));
    return record || null;
  } catch {
    return null;
  }
}

export async function deleteCallAudio(id) {
  if (!id) return false;
  try {
    await withStore('readwrite', (store) => {
      store.delete(id);
    });
    return true;
  } catch {
    return false;
  }
}

export async function clearAllAudio() {
  try {
    await withStore('readwrite', (store) => {
      store.clear();
    });
    return true;
  } catch {
    return false;
  }
}

export async function getAudioStorageBytes() {
  if (typeof indexedDB === 'undefined') return 0;
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      let total = 0;
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        const v = cursor.value;
        const size = Number(v?.bytes) || Number(v?.blob?.size) || 0;
        total += size;
        cursor.continue();
      };
      tx.oncomplete = () => { db.close(); resolve(total); };
      tx.onerror = () => { db.close(); resolve(total); };
      tx.onabort = () => { db.close(); resolve(total); };
    });
  } catch {
    return 0;
  }
}

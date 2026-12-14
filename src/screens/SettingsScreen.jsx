import { useEffect, useRef, useState } from 'react';
import { Badge, Card, SensitivityNote, Stat, Toggle } from '../components/ui.jsx';
import { getAudioStorageBytes } from '../lib/audioStore.js';
import { hasLock, setLock, clearLock, verifyLock } from '../lib/lock.js';
import { estimateStorageBytes, exportAll, downloadJson, newId } from '../lib/storage.js';

const LANGUAGES = [
  ['en-IN', 'English (India)'],
  ['en-US', 'English (US)'],
  ['hi-IN', 'हिन्दी (Hindi)'],
  ['bn-IN', 'বাংলা (Bengali)'],
  ['mr-IN', 'मराठी (Marathi)'],
  ['ta-IN', 'தமிழ் (Tamil)'],
  ['te-IN', 'తెలుగు (Telugu)'],
  ['gu-IN', 'ગુજરાતી (Gujarati)'],
  ['kn-IN', 'ಕನ್ನಡ (Kannada)'],
  ['ml-IN', 'മലയാളം (Malayalam)'],
  ['pa-IN', 'ਪੰਜਾਬੀ (Punjabi)'],
];

export default function SettingsScreen({
  settings,
  onChange,
  profiles,
  calls,
  onClearAll,
  onImport,
  onDeleteAllAudio,
  notify,
}) {
  const fileRef = useRef(null);
  const [importError, setImportError] = useState('');
  const [audioBytes, setAudioBytes] = useState(0);
  const [lockEnabled, setLockEnabled] = useState(() => hasLock());
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const storageBytes = estimateStorageBytes();

  useEffect(() => {
    let alive = true;
    getAudioStorageBytes().then((bytes) => { if (alive) setAudioBytes(bytes); }).catch(() => {});
    return () => { alive = false; };
  }, [calls]);

  const exportData = () => {
    downloadJson(exportAll(profiles, calls, settings), `rakshacall-backup-${new Date().toISOString().slice(0, 10)}.json`);
    notify?.('Backup downloaded.');
  };

  const handleImport = async (file) => {
    setImportError('');
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.profiles)) throw new Error('This does not look like a RakshaCall backup.');
      onImport(parsed);
      notify?.(`Restored ${parsed.profiles.length} voice profile(s).`);
    } catch (error) {
      setImportError(error?.message || 'Could not read this file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const clearAll = () => {
    const confirmed = window.confirm(
      'Delete every voice profile and check history from this device? This cannot be undone.'
    );
    if (confirmed) {
      onClearAll();
      notify?.('All local data deleted.');
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Detection sensitivity, language, privacy and your local data.</p>
        </div>
      </div>

      <Card title="Detection sensitivity" subtitle="How cautious the voice comparison should be.">
        <div className="radio-group">
          {[
            ['strict', 'Strict', 'Best for elderly family members or high-value targets.'],
            ['balanced', 'Balanced', 'Recommended default.'],
            ['relaxed', 'Relaxed', 'Only the clearest mismatches are flagged.'],
          ].map(([value, label, hint]) => (
            <label key={value} className={`radio ${settings.sensitivity === value ? 'radio--active' : ''}`.trim()}>
              <input
                type="radio"
                name="sensitivity"
                value={value}
                checked={settings.sensitivity === value}
                onChange={() => onChange({ sensitivity: value })}
              />
              <span className="radio__text">
                <span className="radio__label">{label}</span>
                <span className="radio__hint">{hint}</span>
              </span>
            </label>
          ))}
        </div>
        <SensitivityNote sensitivity={settings.sensitivity} />
      </Card>

      <Card title="Speech-to-text language" subtitle="Used for live scam-script detection. Voice matching works in every language.">
        <select className="select" value={settings.asrLang} onChange={(event) => onChange({ asrLang: event.target.value })}>
          {LANGUAGES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <p className="note">
          Live transcription requires Chrome or Edge. It is off by default because those browsers send the audio to
          their own speech service. For a fully offline check, leave it off and type what the caller says in the Live
          Call screen. Without it, voice matching still works normally.
        </p>
      </Card>

      <Card title="Alerts">
        <Toggle
          checked={settings.soundAlerts}
          onChange={(value) => onChange({ soundAlerts: value })}
          label="Sound and vibration on high risk"
          hint="Plays a short double beep and vibrates when a call turns high risk."
        />
      </Card>

      <Card title="Elder mode" subtitle="Make the app easier to read and use.">
        <Toggle
          checked={Boolean(settings.elderMode)}
          onChange={(value) => onChange({ elderMode: value })}
          label="Elder mode (larger text & buttons)"
          hint="Increases text size, button size, and contrast for easier use."
        />
      </Card>

      <Card title="Guardian contact" subtitle="Optional trusted person to alert when a call looks suspicious.">
        <div className="form-grid">
          <label className="field">
            <span className="field__label">Guardian name</span>
            <input
              type="text"
              className="input"
              value={settings.guardianName || ''}
              onChange={(e) => onChange({ guardianName: e.target.value })}
              placeholder="e.g. Son / Daughter / Neighbor"
            />
          </label>
          <label className="field">
            <span className="field__label">Guardian phone</span>
            <input
              type="tel"
              className="input"
              value={settings.guardianPhone || ''}
              onChange={(e) => onChange({ guardianPhone: e.target.value })}
              placeholder="e.g. +91..."
            />
          </label>
        </div>
        <p className="note">Saved only on this device. Used for one-tap SMS alert from Live Check and History.</p>
      </Card>

      <Card title="Trusted numbers" subtitle="Known safe numbers (family/bank/office). Helps flag unsaved or mismatched caller numbers.">
        <div className="stack-sm">
          {(settings.trustedNumbers || []).length === 0 && (
            <p className="muted-sm">No trusted numbers yet. Add numbers you trust so the app can mark unknown callers clearly.</p>
          )}
          {(settings.trustedNumbers || []).map((tn) => (
            <div key={tn.id} className="row row--wrap" style={{ alignItems: 'end' }}>
              <label className="field" style={{ flex: '1 1 180px' }}>
                <span className="field__label">Label</span>
                <input
                  type="text"
                  className="input"
                  value={tn.label || ''}
                  onChange={(e) => {
                    const next = (settings.trustedNumbers || []).map((x) => x.id === tn.id ? { ...x, label: e.target.value } : x);
                    onChange({ trustedNumbers: next });
                  }}
                  placeholder="e.g. Mom / Bank / Office"
                />
              </label>
              <label className="field" style={{ flex: '1 1 180px' }}>
                <span className="field__label">Phone number</span>
                <input
                  type="tel"
                  className="input"
                  value={tn.phone || ''}
                  onChange={(e) => {
                    const next = (settings.trustedNumbers || []).map((x) => x.id === tn.id ? { ...x, phone: e.target.value } : x);
                    onChange({ trustedNumbers: next });
                  }}
                  placeholder="+91..."
                />
              </label>
              <button
                type="button"
                className="btn btn--danger-ghost"
                onClick={() => onChange({ trustedNumbers: (settings.trustedNumbers || []).filter((x) => x.id !== tn.id) })}
              >
                Remove
              </button>
            </div>
          ))}
          <div>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => onChange({ trustedNumbers: [...(settings.trustedNumbers || []), { id: newId('tn'), label: '', phone: '' }] })}
            >
              + Add trusted number
            </button>
          </div>
        </div>
        <p className="note">Saved only on this device. Use this for numbers you trust; scammers often call from unknown/new numbers.</p>
      </Card>

      <Card title="Scam numbers (reported)" subtitle="Numbers you marked as scam/spam. RakshaCall will warn you if they appear again.">
        <div className="stack-sm">
          {(settings.scamNumbers || []).length === 0 && (
            <p className="muted-sm">No scam numbers saved yet. Add numbers you confirmed as scam to get warnings next time.</p>
          )}
          {(settings.scamNumbers || []).map((sn) => (
            <div key={sn.id} className="row row--wrap" style={{ alignItems: 'end' }}>
              <label className="field" style={{ flex: '1 1 180px' }}>
                <span className="field__label">Label</span>
                <input
                  type="text"
                  className="input"
                  value={sn.label || ''}
                  onChange={(e) => {
                    const next = (settings.scamNumbers || []).map((x) => x.id === sn.id ? { ...x, label: e.target.value } : x);
                    onChange({ scamNumbers: next });
                  }}
                  placeholder="e.g. Fake bank / OTP scam"
                />
              </label>
              <label className="field" style={{ flex: '1 1 180px' }}>
                <span className="field__label">Phone number</span>
                <input
                  type="tel"
                  className="input"
                  value={sn.phone || ''}
                  onChange={(e) => {
                    const next = (settings.scamNumbers || []).map((x) => x.id === sn.id ? { ...x, phone: e.target.value } : x);
                    onChange({ scamNumbers: next });
                  }}
                  placeholder="+91..."
                />
              </label>
              <button
                type="button"
                className="btn btn--danger-ghost"
                onClick={() => onChange({ scamNumbers: (settings.scamNumbers || []).filter((x) => x.id !== sn.id) })}
              >
                Remove
              </button>
            </div>
          ))}
          <div>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => onChange({ scamNumbers: [...(settings.scamNumbers || []), { id: newId('sn'), label: '', phone: '' }] })}
            >
              + Add scam number
            </button>
          </div>
        </div>
        <p className="note">Saved only on this device. This is your personal warning list (not a public blocklist).</p>
      </Card>

      <Card title="App lock (PIN)" subtitle="Protect profiles, history, and saved audio on this device.">
        <p className="note">{lockEnabled ? 'App lock is ON. You will need the PIN when opening the app.' : 'App lock is OFF.'}</p>
        <Toggle
          checked={settings.autoLockOnBackground !== false}
          onChange={(value) => onChange({ autoLockOnBackground: value })}
          label="Auto-lock when app goes to background"
          hint="Locks when you switch apps/minimize. Works when PIN lock is enabled."
        />
        <label className="field" style={{ maxWidth: 320 }}>
          <span className="field__label">Auto-lock after inactivity</span>
          <select
            className="select"
            value={String(settings.autoLockTimeoutMin ?? 0)}
            onChange={(e) => onChange({ autoLockTimeoutMin: Number(e.target.value) })}
          >
            <option value="0">Off</option>
            <option value="1">1 minute</option>
            <option value="5">5 minutes</option>
            <option value="15">15 minutes</option>
          </select>
          <span className="field__hint">Locks the app if you leave it open but inactive (PIN must be enabled).</span>
        </label>
        {lockEnabled && (
          <label className="field">
            <span className="field__label">Current PIN (required to change/remove)</span>
            <input type="password" className="input" inputMode="numeric" value={currentPin} onChange={(e) => setCurrentPin(e.target.value)} placeholder="Current PIN" />
          </label>
        )}
        <div className="form-grid">
          <label className="field">
            <span className="field__label">{lockEnabled ? 'New PIN' : 'Set PIN'}</span>
            <input type="password" className="input" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="4+ digits" />
          </label>
          <label className="field">
            <span className="field__label">Confirm PIN</span>
            <input type="password" className="input" inputMode="numeric" value={pin2} onChange={(e) => setPin2(e.target.value)} placeholder="Re-enter PIN" />
          </label>
        </div>
        <div className="row row--wrap">
          <button
            type="button"
            className="btn btn--primary"
            onClick={async () => {
              setPinMsg('');
              if (lockEnabled) {
                const ok = await verifyLock(currentPin);
                if (!ok) { setPinMsg('Current PIN is incorrect.'); return; }
              }
              if (!pin || pin.length < 4) { setPinMsg('PIN must be at least 4 digits/characters.'); return; }
              if (pin !== pin2) { setPinMsg('PINs do not match.'); return; }
              await setLock(pin);
              setLockEnabled(true);
              setPin(''); setPin2(''); setCurrentPin('');
              setPinMsg('App lock PIN saved.');
              notify?.('App lock enabled.');
            }}
          >
            {lockEnabled ? 'Change PIN' : 'Enable lock'}
          </button>
          {lockEnabled && (
            <button
              type="button"
              className="btn btn--danger-ghost"
              onClick={async () => {
                const ok = await verifyLock(currentPin);
                if (!ok) { setPinMsg('Current PIN is incorrect.'); return; }
                clearLock();
                setLockEnabled(false);
                setPin(''); setPin2(''); setCurrentPin('');
                setPinMsg('App lock removed.');
                notify?.('App lock removed.');
              }}
            >
              Remove lock
            </button>
          )}
        </div>
        {pinMsg && <p className="note">{pinMsg}</p>}
      </Card>

      <Card
        title="Call history"
        subtitle="Choose when live call checks should be saved automatically."
      >
        <div className="radio-group">
          {[
            ['off', 'Off', 'Do not save checks automatically.'],
            ['unsaved', 'Unsaved numbers only (Recommended)', 'Auto-save checks when the caller is marked as an unsaved/new number.'],
            ['all', 'All checks', 'Save every live call check when you tap Stop.'],
          ].map(([value, label, hint]) => {
            const mode = settings.autoSaveMode || (settings.autoSaveAll ? 'all' : settings.autoSaveUnsaved ? 'unsaved' : 'off');
            return (
              <label key={value} className={`radio ${mode === value ? 'radio--active' : ''}`.trim()}>
                <input
                  type="radio"
                  name="autosave-settings"
                  value={value}
                  checked={mode === value}
                  onChange={() =>
                    onChange({
                      autoSaveMode: value,
                      autoSaveAll: value === 'all',
                      autoSaveUnsaved: value === 'unsaved',
                    })
                  }
                />
                <span className="radio__text">
                  <span className="radio__label">{label}</span>
                  <span className="radio__hint">{hint}</span>
                </span>
              </label>
            );
          })}
        </div>
      </Card>

      <Card title="Your data" subtitle="Everything is stored in this browser only. There is no account and no server.">
        <div className="grid grid--3">
          <Stat label="Voice profiles" value={profiles.length} />
          <Stat label="Saved checks" value={calls.length} />
          <Stat label="Local storage used" value={`${(storageBytes / 1024).toFixed(1)} KB`} />
        </div>
        <p className="note">Saved audio clips (local): about {(audioBytes / (1024 * 1024)).toFixed(2)} MB. Backups do not include audio clips.</p>

        <div className="row row--wrap">
          <button type="button" className="btn" onClick={exportData}>
            Download backup (JSON)
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            Restore from backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(event) => handleImport(event.target.files?.[0])}
          />
          <button
            type="button"
            className="btn btn--danger-ghost"
            onClick={async () => {
              const ok = window.confirm('Delete all saved audio clips from this device? Saved check details will remain.');
              if (!ok) return;
              await onDeleteAllAudio?.();
              setAudioBytes(0);
              notify?.('Saved audio clips deleted.');
            }}
          >
            Delete audio clips
          </button>
          <button type="button" className="btn btn--danger-ghost" onClick={clearAll}>
            Delete all local data
          </button>
        </div>
        {importError && <p className="notice notice--danger">{importError}</p>}

        <p className="fineprint">
          Backups contain voiceprint numbers (not audio) and are enough to impersonate a voiceprint. Treat them like a
          password: keep them private and delete them when no longer needed.
        </p>
      </Card>

      <Card title="How the detection works" subtitle="Plain-language explanation, useful for a project report or viva.">
        <ol className="advice advice--tight">
          <li>
            <strong>Capture.</strong> Microphone audio is converted to 16 kHz mono. Uploaded files are decoded the same
            way.
          </li>
          <li>
            <strong>Frames.</strong> The signal is cut into 32 ms frames every 10 ms. Silence is removed with an adaptive
            energy detector.
          </li>
          <li>
            <strong>Features.</strong> Each frame gives 12 MFCCs (vocal-tract shape), pitch via normalised
            autocorrelation, spectral centroid, spectral flatness, zero-crossing rate and harmonicity.
          </li>
          <li>
            <strong>Voiceprint.</strong> The mean and spread of the speech frames are stored — about 30 numbers per
            person.
          </li>
          <li>
            <strong>Comparison.</strong> Cosine similarity on cepstral means (62%), cepstral spread (16%), pitch (12%) and
            timbre (10%) gives a 0–1 score. Each profile has its own match line, calibrated from how consistent the
            enrolment recording was.
          </li>
          <li>
            <strong>Fusion.</strong> Voice score, scam-script score and weak audio-artifact cues are combined. The
            explanations list exactly which signals fired.
          </li>
        </ol>
      </Card>

      <Card title="Honest limitations" tone="danger">
        <ul className="rules rules--plain">
          <li>
            This uses <strong>classical speaker verification</strong>, not a trained deepfake detector. It answers “does
            this voice match the enrolled person?” — it cannot prove a voice is synthetic.
          </li>
          <li>Short calls, background noise and telephone compression reduce accuracy. Two seconds is not enough.</li>
          <li>
            A skilled attacker with a good clone, or a real relative under pressure, can pass a voice check. That is why
            the app always pushes an out-of-band callback and a safe word.
          </li>
          <li>
            Voiceprints are biometric data. Keep them on your own device, and delete them if you sell or share the
            phone.
          </li>
          <li>
            Never treat a green result as permission to pay. No legitimate emergency requires secrecy or an instant
            transfer.
          </li>
        </ul>
      </Card>

      <Card title="App updates" subtitle="Get the latest version of RakshaCall directly.">
        <div className="row row--between row--wrap">
          <div>
            <p className="prose"><strong>Current version:</strong> v1.0.0</p>
            <p className="fineprint">Download the latest Android APK from the official RakshaCall GitHub releases. Your data stays on this device.</p>
          </div>
        </div>
        <div className="row row--wrap">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              window.open('https://github.com/udaysaireddy18/rakshacall/releases/latest', '_blank', 'noopener,noreferrer');
            }}
          >
            Open releases page
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              window.open('https://github.com/udaysaireddy18/rakshacall', '_blank', 'noopener,noreferrer');
            }}
          >
            View on GitHub
          </button>
        </div>
        <p className="note">
          On Android, installing over the existing app usually keeps your local data, but export a backup before updating.
        </p>
      </Card>

      <Card title="About" tone="muted">
        <p className="prose">
          <strong>RakshaCall — Family Voice Guard.</strong> A local-first proof of concept for detecting
          family-impersonation and voice-cloning fraud on the victim&apos;s side of the call. No backend, no tracking, no
          audio upload.
        </p>
        <p className="prose">
          India-specific help: report cyber fraud at <strong>cybercrime.gov.in</strong> or call{' '}
          <strong>1930</strong>. Report the number to your telecom operator as well.
        </p>
        <div className="row row--wrap">
          <Badge tone="ok">Runs offline after first load</Badge>
          <Badge tone="ok">No account needed</Badge>
          <Badge tone="ok">16 kHz on-device DSP</Badge>
        </div>
      </Card>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import GuardScreen from './screens/GuardScreen.jsx';
import LiveCallScreen from './screens/LiveCallScreen.jsx';
import FamilyScreen from './screens/FamilyScreen.jsx';
import LabScreen from './screens/LabScreen.jsx';
import SettingsScreen from './screens/SettingsScreen.jsx';
import InstallScreen from './screens/InstallScreen.jsx';
import HistoryScreen from './screens/HistoryScreen.jsx';
import AutoSaveScreen from './screens/AutoSaveScreen.jsx';
import SplashScreen from './components/SplashScreen.jsx';
import { useInstalled } from './lib/install.js';
import { clearAllAudio, deleteCallAudio } from './lib/audioStore.js';
import { hasLock, verifyLock, clearLock } from './lib/lock.js';
import {
  DEFAULT_SETTINGS,
  applyCallRetention,
  clearEverything,
  loadCalls,
  loadProfiles,
  loadSettings,
  newId,
  saveCalls,
  saveProfiles,
  saveSettings,
} from './lib/storage.js';

const ROUTES = ['guard', 'call', 'family', 'autosave', 'history', 'lab', 'settings', 'install'];

function readRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  return ROUTES.includes(hash) ? hash : 'guard';
}

function useRoute() {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const onHashChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next) => {
    if (!ROUTES.includes(next)) return;
    window.location.hash = `/${next}`;
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return [route, navigate];
}

/* ------------------------------------------------------------------ */
/* icons                                                               */
/* ------------------------------------------------------------------ */

const iconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

const ShieldIcon = () => (
  <svg {...iconProps}>
    <path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-3z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);
const PhoneIcon = () => (
  <svg {...iconProps}>
    <path d="M5 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L15 13l5 2v3a2 2 0 0 1-2.2 2A16.8 16.8 0 0 1 3 5.2A2 2 0 0 1 5 3z" />
  </svg>
);
const UsersIcon = () => (
  <svg {...iconProps}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <path d="M16 5.5a3.5 3.5 0 0 1 0 6.6" />
    <path d="M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />
  </svg>
);
const FlaskIcon = () => (
  <svg {...iconProps}>
    <path d="M9 3h6" />
    <path d="M10 3v6.2L5.2 18a2 2 0 0 0 1.8 3h10a2 2 0 0 0 1.8-3L14 9.2V3" />
    <path d="M7.5 14h9" />
  </svg>
);
const DownloadIcon = () => (
  <svg {...iconProps}>
    <path d="M12 3v11" />
    <path d="M7.5 10.5L12 15l4.5-4.5" />
    <path d="M4 18.5v1A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5v-1" />
  </svg>
);
const GearIcon = () => (
  <svg {...iconProps}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);
const ClockIcon = () => (
  <svg {...iconProps}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);
const SaveIcon = () => (
  <svg {...iconProps}>
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </svg>
);

const NAV = [
  { id: 'guard', label: 'Home', Icon: ShieldIcon },
  { id: 'call', label: 'Live Check', Icon: PhoneIcon },
  { id: 'history', label: 'History', Icon: ClockIcon },
  { id: 'family', label: 'Family', Icon: UsersIcon },
  { id: 'settings', label: 'Settings', Icon: GearIcon },
];

/* ------------------------------------------------------------------ */
/* app                                                                 */
/* ------------------------------------------------------------------ */

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [route, navigate] = useRoute();
  const installed = useInstalled();
  const [profiles, setProfiles] = useState(loadProfiles);
  const [calls, setCalls] = useState(() => {
    const loaded = loadCalls();
    const s = loadSettings() || DEFAULT_SETTINGS;
    return applyCallRetention(loaded, s.historyRetentionDays);
  });
  const [settings, setSettings] = useState(() => loadSettings() || DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState([]);
  const [locked, setLocked] = useState(() => hasLock());
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const navItems = NAV;

  useEffect(() => { saveProfiles(profiles); }, [profiles]);
  useEffect(() => { saveCalls(calls); }, [calls]);
  useEffect(() => { saveSettings(settings); }, [settings]);

  useEffect(() => {
    const lockNow = () => {
      if (hasLock()) {
        setLocked(true);
        setPinInput('');
        setPinError('');
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && settings.autoLockOnBackground !== false) lockNow();
    };
    const onPageHide = () => { if (settings.autoLockOnBackground !== false) lockNow(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [settings.autoLockOnBackground]);

  useEffect(() => {
    const timeoutMin = Number(settings.autoLockTimeoutMin || 0);
    if (!hasLock() || !timeoutMin) return;
    let timer = null;
    const schedule = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (hasLock()) {
          setLocked(true);
          setPinInput('');
          setPinError('');
        }
      }, timeoutMin * 60 * 1000);
    };
    const onActivity = () => { if (!locked) schedule(); };
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll', 'focus'];
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    schedule();
    return () => {
      if (timer) window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
    };
  }, [settings.autoLockTimeoutMin, locked]);

  const notify = useCallback((text) => {
    const id = newId('toast');
    setToasts((current) => [...current, { id, text }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 4000);
  }, []);

  const addProfile = useCallback((profile) => {
    setProfiles((current) => [...current, profile]);
  }, []);

  const updateProfile = useCallback((profile) => {
    setProfiles((current) => current.map((item) => (item.id === profile.id ? profile : item)));
  }, []);

  const deleteProfile = useCallback((id) => {
    setProfiles((current) => current.filter((item) => item.id !== id));
  }, []);

  const saveCall = useCallback((record) => {
    setCalls((current) => {
      const id = record.id || newId('call');
      const next = [{ ...record, id }, ...current];
      const trimmed = next.slice(0, 120);
      const kept = new Set(trimmed.map((c) => c.id));
      next.slice(120).forEach((c) => {
        if (c?.id && !kept.has(c.id)) deleteCallAudio(c.id).catch(() => {});
      });
      return trimmed;
    });
  }, []);

  const updateCall = useCallback((id, patch) => {
    setCalls((current) => current.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c)));
  }, []);

  const deleteCall = useCallback((id) => {
    setCalls((current) => current.filter((c) => c.id !== id));
    deleteCallAudio(id).catch(() => {});
  }, []);

  const changeSettings = useCallback((patch) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      if (Object.prototype.hasOwnProperty.call(patch, 'historyRetentionDays')) {
        setCalls((prev) => {
          const kept = applyCallRetention(prev, next.historyRetentionDays);
          const keptIds = new Set(kept.map((c) => c.id));
          prev.forEach((c) => { if (c?.id && !keptIds.has(c.id)) deleteCallAudio(c.id).catch(() => {}); });
          return kept;
        });
      }
      return next;
    });
  }, []);

  const deleteAllAudio = useCallback(async () => {
    await clearAllAudio();
    setCalls((current) => current.map((c) => (c?.hasAudio ? { ...c, hasAudio: false } : c)));
  }, []);

  const clearAll = useCallback(() => {
    clearEverything();
    clearAllAudio().catch(() => {});
    clearLock();
    setLocked(false);
    setProfiles([]);
    setCalls([]);
    setSettings({ ...DEFAULT_SETTINGS });
  }, []);

  const importData = useCallback((data) => {
    if (Array.isArray(data.profiles)) setProfiles(data.profiles.filter((p) => p?.id && p?.summary));
    if (Array.isArray(data.calls)) setCalls(data.calls);
    if (data.settings) setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
  }, []);

  const secure = window.isSecureContext;
  const microphoneOk = Boolean(navigator.mediaDevices?.getUserMedia);

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  if (locked) {
    const tryUnlock = async () => {
      const ok = await verifyLock(pinInput);
      if (ok) {
        setLocked(false);
        setPinInput('');
        setPinError('');
      } else {
        setPinError('Wrong PIN. Try again.');
      }
    };
    return (
      <div className="lock-screen">
        <div className="lock-card">
          <span className="brand__mark" aria-hidden="true">RC</span>
          <h1 className="lock-title">RakshaCall is locked</h1>
          <p className="lock-sub">Enter your PIN to open profiles, history, and settings.</p>
          <input
            type="password"
            className="input"
            inputMode="numeric"
            autoComplete="current-password"
            placeholder="Enter PIN"
            value={pinInput}
            onChange={(e) => { setPinInput(e.target.value); setPinError(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') tryUnlock(); }}
          />
          {pinError && <p className="notice notice--danger">{pinError}</p>}
          <button type="button" className="btn btn--primary btn--lg" onClick={tryUnlock}>
            Unlock
          </button>
          <button
            type="button"
            className="btn btn--danger-ghost btn--sm"
            onClick={() => {
              const ok = window.confirm('Forgot PIN? This will delete all local RakshaCall data (profiles, history, audio, settings) and remove the lock. Continue?');
              if (ok) clearAll();
            }}
          >
            Forgot PIN? Reset app
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`app ${settings.elderMode ? 'app--elder' : ''}`.trim()}>
      <header className="topbar">
        <a
          className="brand"
          href="#/guard"
          onClick={(event) => {
            event.preventDefault();
            navigate('guard');
          }}
        >
          <span className="brand__mark" aria-hidden="true">
            RC
          </span>
          <span className="brand__text">
            <span className="brand__name">RakshaCall</span>
            <span className="brand__tag">Family voice guard</span>
          </span>
        </a>

        <nav className="nav" aria-label="Main navigation">
          {navItems.map(({ id, label, Icon }) => (
            <a
              key={id}
              href={`#/${id}`}
              className={`nav__link ${route === id ? 'nav__link--active' : ''} ${id === 'install' ? 'nav__link--apk' : ''}`.trim()}
              onClick={(event) => {
                event.preventDefault();
                navigate(id);
              }}
              aria-current={route === id ? 'page' : undefined}
            >
              <Icon />
              <span>{label}</span>
            </a>
          ))}
        </nav>

        <div className="topbar__actions">
          {!installed && (
            <a
              className="topbar__apk"
              href="#/install"
              onClick={(event) => {
                event.preventDefault();
                navigate('install');
              }}
              aria-label="Open the Android install page"
              title="Get the Android APK"
            >
              <DownloadIcon />
              <span>Get app</span>
            </a>
          )}
        </div>
      </header>

      <div className="workspace">
        {(!secure || !microphoneOk) && (
          <div className="banner" role="status">
            {!secure
              ? 'The microphone needs a secure page. Open the app at http://localhost:5173 (not your network IP) or serve it over HTTPS.'
              : 'This browser does not expose microphone access. Voice matching will be unavailable, but the Test Lab and script scanner still work.'}
          </div>
        )}

        <main className="main container">
          {route === 'guard' && (
            <GuardScreen profiles={profiles} calls={calls} settings={settings} onNavigate={navigate} />
          )}
          {route === 'call' && (
            <LiveCallScreen
              profiles={profiles}
              settings={settings}
              onSaveCall={saveCall}
              onChangeSettings={changeSettings}
              notify={notify}
              onNavigate={navigate}
            />
          )}
          {route === 'family' && (
            <FamilyScreen
              profiles={profiles}
              settings={settings}
              onAdd={addProfile}
              onUpdate={updateProfile}
              onDelete={deleteProfile}
              notify={notify}
            />
          )}
          {route === 'autosave' && <AutoSaveScreen settings={settings} onChange={changeSettings} onNavigate={navigate} />}
          {route === 'history' && (
            <HistoryScreen
              calls={calls}
              profiles={profiles}
              settings={settings}
              onNavigate={navigate}
              onUpdateCall={updateCall}
              onDeleteCall={deleteCall}
              onChangeSettings={changeSettings}
              notify={notify}
            />
          )}
          {route === 'lab' && (
            <LabScreen profiles={profiles} settings={settings} notify={notify} onNavigate={navigate} />
          )}
          {route === 'settings' && (
            <SettingsScreen
              settings={settings}
              onChange={changeSettings}
              profiles={profiles}
              calls={calls}
              onClearAll={clearAll}
              onImport={importData}
              onDeleteAllAudio={deleteAllAudio}
              notify={notify}
            />
          )}
          {route === 'install' && <InstallScreen notify={notify} installed={installed} />}
        </main>

        <footer className="footer container">
          <span>RakshaCall · local-first prototype · voice analysis stays on this device · v2</span>
          <span className="footer__sep">·</span>
          <span>Report fraud: cybercrime.gov.in / 1930 (India)</span>
        </footer>
      </div>

      <div className="toasts" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast">
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}

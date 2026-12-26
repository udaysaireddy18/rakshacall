import { useCallback, useEffect, useState } from 'react';
import GuardScreen from './screens/GuardScreen.jsx';
import LiveCallScreen from './screens/LiveCallScreen.jsx';
import FamilyScreen from './screens/FamilyScreen.jsx';
import LabScreen from './screens/LabScreen.jsx';
import SettingsScreen from './screens/SettingsScreen.jsx';
import InstallScreen from './screens/InstallScreen.jsx';
import HistoryScreen from './screens/HistoryScreen.jsx';
import AutoSaveScreen from './screens/AutoSaveScreen.jsx';
import GuideScreen from './screens/GuideScreen.jsx';
import { House, Phone, History, Users, Settings, Download, ShieldCheck, BookOpen } from 'lucide-react';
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

const ROUTES = ['guard', 'guide', 'history/high', 'call', 'family', 'autosave', 'history', 'lab', 'settings', 'install'];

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

const NAV = [
  { id: 'guard', label: 'Home', Icon: House },
  { id: 'call', label: 'Live Check', Icon: Phone },
  { id: 'history', label: 'History', Icon: History },
  { id: 'family', label: 'Family', Icon: Users },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

/* ------------------------------------------------------------------ */
/* app                                                                 */
/* ------------------------------------------------------------------ */

export default function App() {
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
  const activeRoute = route.split('/')[0];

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
          <ShieldCheck className="brand-shield" aria-hidden="true" />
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
          <ShieldCheck className="brand-shield" aria-hidden="true" />
          <span className="brand__text">
            <span className="brand__name">RakshaCall</span>
          </span>
        </a>

        <nav className="nav" aria-label="Main navigation">
          {NAV.map(({ id, label, Icon }) => (
            <a
              key={id}
              href={`#/${id}`}
              className={`nav__link ${activeRoute === id ? 'nav__link--active' : ''} ${id === 'install' ? 'nav__link--apk' : ''}`.trim()}
              onClick={(event) => {
                event.preventDefault();
                navigate(id);
              }}
              aria-current={activeRoute === id ? 'page' : undefined}
            >
              <Icon />
              <span>{label}</span>
            </a>
          ))}
        </nav>

        <div className="topbar__actions">
          <a className="guide-link" href="#/guide" aria-label="User guide" aria-current={route === 'guide' ? 'page' : undefined}
            onClick={e => { e.preventDefault(); navigate('guide'); }}>
            <BookOpen size={18}/> <span>User guide</span>
          </a>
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
              <Download />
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
          {route === 'guide' && <GuideScreen onNavigate={navigate} />}
          {route === 'guard' && (
            <GuardScreen notify={notify} profiles={profiles} calls={calls} settings={settings} onNavigate={navigate} />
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
          {activeRoute === 'history' && (
            <HistoryScreen key={route} initialFilter={route === 'history/high' ? 'high' : 'all'}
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
          <span>RakshaCall · Voice analysis stays on this device</span>
          <a href="./RakshaCall-Guide.pdf" target="_blank" rel="noopener">User guide (PDF)</a>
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

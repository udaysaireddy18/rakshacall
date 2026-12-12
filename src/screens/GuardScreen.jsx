import { Badge, Card, EmptyState } from '../components/ui.jsx';
import { relativeTime, riskLabel, riskTone, verdictText, cleanPhone, safeExternalUrl, telHref } from '../lib/format.js';

function IconPhone() {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.15 12.81 19.8 19.8 0 0 1 1.11 4.14 2 2 0 0 1 3.09 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L7.09 10a16 16 0 0 0 6.91 6.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 16.92z"/></svg>;
}
function IconMessage() {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>;
}
function IconCopy() {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>;
}

const SAFETY_STEPS = [
  'Hang up the suspicious call.',
  'Call back on the saved family number.',
  'Ask the family safe word.',
  'Do not share OTP, PIN, or bank details.',
  'If money was asked, report to 1930 / cybercrime.gov.in.',
].join('\n');

export default function GuardScreen({ profiles, calls, onNavigate, settings }) {
  const recent = [...calls].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 3);
  const highRisk = calls.filter((c) => c.risk >= 65).length;
  const setupDone = profiles.length > 0;
  const guardianPhone = cleanPhone(settings?.guardianPhone || '');
  const guardianName = (settings?.guardianName || '').trim();
  const hasGuardian = Boolean(guardianPhone);

  const alertGuardian = () => {
    if (!guardianPhone) {
      onNavigate('settings');
      return;
    }
    const msg = [
      'RakshaCall alert: I got a suspicious call and may need help.',
      guardianName ? `Guardian: ${guardianName}` : '',
      'Please call me back. Do not trust unknown callers asking for money/OTP.',
    ].filter(Boolean).join(' ');
    const sep = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') ? '&' : '?';
    window.location.href = `sms:${guardianPhone}${sep}body=${encodeURIComponent(msg)}`;
  };

  const copySafetySteps = async () => {
    try {
      await navigator.clipboard?.writeText(SAFETY_STEPS);
      window.alert('Safety steps copied.');
    } catch {
      window.prompt('Copy safety steps:', SAFETY_STEPS);
    }
  };

  return (
    <div className="stack stack--clean">
      <section className="hero hero--clean">
        <div className="hero__main hero__main--clean">
          <span className="hero__eyebrow">Family voice guard</span>
          <h1 className="hero__title">Check a suspicious call</h1>
          <p className="hero__body">
            Put the call on speaker. RakshaCall checks the voice and scam words before you trust it.
          </p>
          <div className="hero__actions hero__actions--clean">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={() => {
                try { sessionStorage.setItem('rakshacall.callIntent', 'unsaved'); } catch { /* ignore */ }
                onNavigate('call');
              }}
            >
              Check suspicious call
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => onNavigate('call')}>
              Normal live check
            </button>
          </div>
        </div>
      </section>

      <div className="quick-stats">
        <button type="button" className="quick-stat" onClick={() => onNavigate('family')}>
          <span className="quick-stat__value">{profiles.length}</span>
          <span className="quick-stat__label">Family voices</span>
        </button>
        <button type="button" className="quick-stat" onClick={() => onNavigate('history')}>
          <span className="quick-stat__value">{calls.length}</span>
          <span className="quick-stat__label">Checks saved</span>
        </button>
        <button type="button" className="quick-stat" onClick={() => onNavigate('history')}>
          <span className={`quick-stat__value ${highRisk ? 'is-danger' : ''}`.trim()}>{highRisk}</span>
          <span className="quick-stat__label">High risk</span>
        </button>
      </div>

      {!setupDone && (
        <Card tone="muted">
          <div className="setup-cta">
            <div>
              <p className="setup-cta__title">Set up first for best protection</p>
              <p className="setup-cta__text">Add a family voice and a safe word so the app can compare the caller.</p>
            </div>
            <button type="button" className="btn btn--primary btn--sm" onClick={() => onNavigate('family')}>
              Add family voice
            </button>
          </div>
        </Card>
      )}

      <Card
        title="Recent checks"
        subtitle={recent.length ? 'Latest results from this device.' : 'No checks saved yet.'}
        actions={calls.length > 0 ? (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => onNavigate('history')}>
            View all
          </button>
        ) : null}
      >
        {recent.length === 0 ? (
          <EmptyState
            title="No checks yet"
            body="When a call feels suspicious, run a live check."
            action={
              <button type="button" className="btn btn--primary" onClick={() => onNavigate('call')}>
                Start check
              </button>
            }
          />
        ) : (
          <ul className="call-list">
            {recent.map((call) => (
              <li key={call.id} className="call-list__item">
                <div className="call-list__main">
                  <span className="call-list__name">{call.claimedName || 'Unknown caller'}</span>
                  <span className="call-list__meta">
                    {relativeTime(call.at)} · {verdictText(call.verdict, call.claimedName || 'this person')}
                  </span>
                </div>
                <Badge tone={riskTone(call.risk)}>{riskLabel(call.risk)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {profiles.some((p) => cleanPhone(p.phone)) && (
        <Card title="Call back family (saved numbers)" subtitle="Call the real person back using a saved number, not the incoming caller ID.">
          <div className="quick-actions-grid">
            {profiles.filter((p) => cleanPhone(p.phone)).slice(0, 4).map((p) => (
              <a key={p.id} className="btn btn--ghost" href={telHref(p.phone)}>
                <IconPhone /> Call {p.name}
              </a>
            ))}
          </div>
          {profiles.filter((p) => cleanPhone(p.phone)).length > 4 && (
            <p className="muted-sm" style={{ margin: '10px 0 0' }}>More family contacts are in the Family tab.</p>
          )}
        </Card>
      )}

      <Card title="Quick safety actions" subtitle="Use these if a call feels suspicious.">
        <div className="quick-actions-grid">
          <a className="btn btn--danger" href="tel:1930">
            <IconPhone /> Call 1930
          </a>
          <a className="btn btn--ghost" href={safeExternalUrl('https://cybercrime.gov.in/')} target="_blank" rel="noreferrer">
            Cybercrime portal
          </a>
          <button type="button" className="btn btn--ghost" onClick={alertGuardian}>
            <IconMessage /> {hasGuardian ? `SMS guardian${guardianName ? ` (${guardianName})` : ''}` : 'Set guardian alert'}
          </button>
          <button type="button" className="btn btn--ghost" onClick={copySafetySteps}>
            <IconCopy /> Copy safety steps
          </button>
        </div>
        <p className="muted-sm" style={{ margin: '10px 0 0' }}>
          {hasGuardian ? `Guardian alert will SMS ${guardianPhone}.` : 'Add a guardian in Settings for one-tap SMS alert.'}
        </p>
      </Card>
    </div>
  );
}

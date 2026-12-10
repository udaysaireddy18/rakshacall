import { Badge, Card, EmptyState } from '../components/ui.jsx';
import { formatDateTime, relativeTime, riskLabel, riskTone, verdictText } from '../lib/format.js';

export default function GuardScreen({ profiles, calls, onNavigate }) {
  const recent = [...calls].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 3);
  const highRisk = calls.filter((c) => c.risk >= 65).length;
  const setupDone = profiles.length > 0;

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

      <Card title="Safety tip" tone="muted">
        <p className="prose" style={{ margin: 0 }}>
          <strong>If someone asks for money or OTP:</strong> hang up, call back on the saved number, and ask the family safe word.
        </p>
      </Card>
    </div>
  );
}

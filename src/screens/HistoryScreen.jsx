import { useEffect, useMemo, useState } from 'react';
import { Badge, Card, EmptyState, Modal, ScoreBar } from '../components/ui.jsx';
import { getCallAudio } from '../lib/audioStore.js';
import {
  formatDateTime,
  percent,
  relativeTime,
  riskLabel,
  riskTone,
  verdictText,
} from '../lib/format.js';

const FILTERS = [
  ['all', 'All'],
  ['unsaved', 'Unsaved'],
  ['high', 'Scam/Spam likely'],
  ['unclear', 'Unclear'],
  ['safe', 'Looks safe'],
];

function matchesFilter(call, filter) {
  const risk = Number(call?.risk || 0);
  if (filter === 'unsaved') return Boolean(call?.fromUnsavedNumber);
  if (filter === 'high') return risk >= 65;
  if (filter === 'unclear') return risk >= 35 && risk < 65;
  if (filter === 'safe') return risk < 35;
  return true;
}

export default function HistoryScreen({ calls, profiles, onNavigate }) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [audioLoading, setAudioLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = '';

    async function load() {
      setAudioUrl('');
      if (!selected?.id) return;
      setAudioLoading(true);
      try {
        const record = await getCallAudio(selected.id);
        if (cancelled) return;
        const blob = record?.blob;
        if (blob instanceof Blob && blob.size > 0) {
          objectUrl = URL.createObjectURL(blob);
          setAudioUrl(objectUrl);
        }
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setAudioLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selected]);

  const sorted = useMemo(
    () => [...(calls || [])].sort((a, b) => new Date(b.at) - new Date(a.at)),
    [calls]
  );
  const highRisk = calls.filter((c) => (c?.risk || 0) >= 65).length;
  const unsavedCount = calls.filter((c) => c?.fromUnsavedNumber).length;
  const lastCheck = sorted[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter((call) => {
      if (!matchesFilter(call, filter)) return false;
      if (!q) return true;
      const hay = [
        call.claimedName,
        call.headline,
        verdictText(call.verdict, call.claimedName || 'this person'),
        riskLabel(call.risk),
        ...(Array.isArray(call.reasons) ? call.reasons : []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [sorted, filter, query]);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Call History</h1>
          <p className="page-sub">
            Saved live call checks on this device. Tap a check to see full details and reasons.
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => onNavigate('call')}>
          Start new check
        </button>
      </div>

      <div className="grid grid--3">
        <div className="stat">
          <span className="stat__label">Total checks</span>
          <span className="stat__value">{calls.length}</span>
          <span className="stat__hint">{lastCheck ? `Last: ${relativeTime(lastCheck.at)}` : 'No checks yet'}</span>
        </div>
        <div className="stat">
          <span className="stat__label">Scam/Spam likely</span>
          <span className="stat__value">{highRisk}</span>
          <span className="stat__hint">{highRisk ? 'Review flagged calls' : 'Nothing flagged'}</span>
        </div>
        <div className="stat">
          <span className="stat__label">Unsaved number checks</span>
          <span className="stat__value">{unsavedCount}</span>
          <span className="stat__hint">{profiles.length} family voice{profiles.length === 1 ? '' : 's'} enrolled</span>
        </div>
      </div>

      <Card title="Saved checks" subtitle="Filter and search your saved results.">
        <div className="history-controls">
          <input
            type="search"
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, result, or reason"
            aria-label="Search saved checks"
          />
          <div className="chip-row" role="tablist" aria-label="History filters">
            {FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`chip ${filter === value ? 'chip--active' : ''}`.trim()}
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {sorted.length === 0 ? (
          <EmptyState
            title="No history yet"
            body="Run a live call check and stop it to save results here. In Settings or Auto Save, choose 'Unsaved numbers only' to record suspicious unknown calls automatically."
            action={
              <button type="button" className="btn btn--primary" onClick={() => onNavigate('call')}>
                Start live call check
              </button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching checks"
            body="Try a different filter or search term."
            action={
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setFilter('all');
                  setQuery('');
                }}
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <ul className="call-list">
            {filtered.map((call) => (
              <li key={call.id} className="call-list__item call-list__item--clickable">
                <button type="button" className="call-list__button" onClick={() => setSelected(call)}>
                  <div className="call-list__main">
                    <span className="call-list__name">
                      {call.claimedName || 'Unknown caller'}
                      {call.fromUnsavedNumber ? <span className="muted-sm"> · Unsaved number</span> : null}
                    </span>
                    <span className="call-list__meta">
                      {formatDateTime(call.at)} · {verdictText(call.verdict, call.claimedName || 'this person')}
                      {call.durationSec ? ` · ${call.durationSec}s` : ''}
                    </span>
                    {call.headline ? <span className="call-list__headline">{call.headline}</span> : null}
                  </div>
                  <div className="call-list__side">
                    <Badge tone={riskTone(call.risk)}>
                      {Math.round(call.risk || 0)}/100 · {riskLabel(call.risk)}
                    </Badge>
                    <span className="call-list__open">Details ›</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Quick tips" tone="muted">
        <ul className="rules rules--plain">
          <li>Always verify money or OTP requests by calling back on a saved number and asking a safe word.</li>
          <li>Calls from unsaved numbers asking for money, secrecy, or urgency are usually high risk.</li>
          <li>Use <strong>Auto Save → Unsaved numbers only</strong> to capture suspicious unknown calls automatically.</li>
        </ul>
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.claimedName || 'Unknown caller'} — check details` : 'Check details'}
        subtitle={selected ? `${formatDateTime(selected.at)}${selected.fromUnsavedNumber ? ' · From unsaved number' : ''}` : ''}
        wide
      >
        {selected && (
          <div className="detail stack-sm">
            <div className="detail__top">
              <Badge tone={riskTone(selected.risk)} big>
                {Math.round(selected.risk || 0)}/100 · {riskLabel(selected.risk)}
              </Badge>
              <p className="detail__headline">{selected.headline || 'No summary saved for this check.'}</p>
            </div>

            <div className="detail__grid">
              <ScoreBar label="Overall risk" value={selected.risk || 0} max={100} tone={riskTone(selected.risk)} />
              <ScoreBar label="Scam script signals" value={selected.script || 0} max={100} tone="amber" />
              <ScoreBar label="Audio artifact cues (experimental)" value={selected.spoof || 0} max={100} tone="sky" />
            </div>

            <div className="grid grid--2">
              <Card title="Check info" tone="muted" className="card--inset">
                <dl className="detail-list">
                  <div><dt>Result</dt><dd>{riskLabel(selected.risk)}</dd></div>
                  <div><dt>Voice verdict</dt><dd>{verdictText(selected.verdict, selected.claimedName || 'this person')}</dd></div>
                  <div><dt>Voice similarity</dt><dd>{typeof selected.similarity === 'number' ? percent(selected.similarity) : 'Not available'}</dd></div>
                  <div><dt>Claimed person</dt><dd>{selected.claimedName || 'Unknown caller'}</dd></div>
                  <div><dt>From unsaved number</dt><dd>{selected.fromUnsavedNumber ? 'Yes' : 'No'}</dd></div>
                  <div><dt>Duration</dt><dd>{selected.durationSec ? `${selected.durationSec}s` : 'Not recorded'}</dd></div>
                  <div><dt>Checked at</dt><dd>{formatDateTime(selected.at)}</dd></div>
                </dl>
              </Card>

              <Card title="What to do" tone="muted" className="card--inset">
                {Array.isArray(selected.advice) && selected.advice.length > 0 ? (
                  <ul className="rules rules--plain">
                    {selected.advice.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                ) : (
                  <p className="muted">No advice was saved for this check.</p>
                )}
              </Card>
            </div>

            <Card title="Reasons detected" tone="muted" className="card--inset">
              {Array.isArray(selected.reasons) && selected.reasons.length > 0 ? (
                <ul className="rules rules--plain">
                  {selected.reasons.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              ) : (
                <p className="muted">No specific reasons were saved for this check.</p>
              )}
            </Card>

            <Card title="Saved audio clip" tone="muted" className="card--inset">
              {audioLoading ? (
                <p className="muted">Loading audio clip…</p>
              ) : audioUrl ? (
                <div className="stack-sm">
                  <audio controls preload="metadata" src={audioUrl} className="audio-player" />
                  <p className="note">
                    This is the audio captured during the live check on this device (up to the last 30 seconds). Use it to
                    review what was heard.
                  </p>
                </div>
              ) : (
                <p className="muted">
                  No audio clip saved for this check. Audio is saved when a live check is recorded to History.
                </p>
              )}
            </Card>
          </div>
        )}
      </Modal>
    </div>
  );
}

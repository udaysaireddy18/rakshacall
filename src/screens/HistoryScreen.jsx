import { useEffect, useMemo, useState } from 'react';
import { Badge, Card, EmptyState, Modal, ScoreBar } from '../components/ui.jsx';
import { getCallAudio } from '../lib/audioStore.js';
import {
  formatDateTime,
  percent,
  relativeTime,
  riskLabel,
  riskTone,
  telHref,
  smsHref,
  verdictText,
  cleanPhone,
} from '../lib/format.js';
import { newId } from '../lib/storage.js';

const FILTERS = [
  ['all', 'All'],
  ['unsaved', 'Unsaved'],
  ['high', 'High risk'],
  ['unclear', 'Unclear'],
  ['safe', 'Looks safe'],
  ['needs_review', 'Needs review'],
  ['scam', 'Confirmed scam'],
  ['trusted_number', 'Trusted number'],
  ['reported_number', 'Reported number'],
  ['repeat_number', 'Repeat number'],
];

function normalizePhone(s) {
  return String(s || '').replace(/[^\d+]/g, '').trim();
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function matchesFilter(call, filter, scamSet, trustedSet, numberCounts) {
  const risk = Number(call?.risk || 0);
  if (filter === 'unsaved') return Boolean(call?.fromUnsavedNumber);
  if (filter === 'high') return risk >= 65;
  if (filter === 'unclear') return risk >= 35 && risk < 65;
  if (filter === 'safe') return risk < 35;
  if (filter === 'needs_review') return (call?.userStatus || 'needs_review') === 'needs_review';
  if (filter === 'scam') return call?.userStatus === 'scam';
  if (filter === 'reported_number') {
    const p = normalizePhone(call?.callerNumber);
    return Boolean(p) && scamSet.has(p);
  }
  if (filter === 'trusted_number') {
    const p = normalizePhone(call?.callerNumber);
    return Boolean(p) && trustedSet.has(p) && !scamSet.has(p);
  }
  if (filter === 'repeat_number') {
    const p = normalizePhone(call?.callerNumber);
    return Boolean(p) && (numberCounts?.get(p) || 0) > 1;
  }
  return true;
}

function buildReport(call) {
  const name = call?.claimedName || 'Unknown caller';
  const lines = [
    'RakshaCall suspicious call report',
    `Time: ${formatDateTime(call?.at) || 'Unknown'}`,
    `Claimed caller: ${name}`,
    `Caller number: ${call?.callerNumber || 'Not provided'}`,
    `Number status: ${call?.fromUnsavedNumber ? 'Unsaved/new number' : 'Not marked as unsaved'}`,
    `Result: ${riskLabel(call?.risk || 0)} (${Math.round(call?.risk || 0)}/100)`,
    `Voice check: ${verdictText(call?.verdict, name)}`,
    `Review status: ${statusLabel(call?.userStatus || 'needs_review')}`,
    `Scam script score: ${Math.round(call?.script || 0)}/100`,
    `Audio cues (experimental): ${Math.round(call?.spoof || 0)}/100`,
  ];
  if (call?.headline) lines.push(`Summary: ${call.headline}`);
  if (call?.note) lines.push(`User note: ${call.note}`);
  if (Array.isArray(call?.reasons) && call.reasons.length) {
    lines.push('Reasons:');
    call.reasons.forEach((r) => lines.push(`- ${r}`));
  }
  lines.push('Advice: Hang up, call back on the saved number, and ask the family safe word. Never share OTP/PIN or send money under pressure.');
  return lines.join('\n');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const STATUS_OPTIONS = [
  ['needs_review', 'Needs review'],
  ['scam', 'Confirmed scam'],
  ['legit', 'Legit / safe'],
  ['unsure', 'Not sure'],
];

function statusLabel(value) {
  return STATUS_OPTIONS.find(([v]) => v === value)?.[1] || 'Needs review';
}

function statusTone(value) {
  if (value === 'scam') return 'danger';
  if (value === 'legit') return 'ok';
  if (value === 'unsure') return 'warn';
  return 'neutral';
}

export default function HistoryScreen({ initialFilter, calls, profiles, settings, onNavigate, onUpdateCall, onDeleteCall, onChangeSettings, notify }) {
  const [filter, setFilter] = useState(initialFilter);
  const [sortBy, setSortBy] = useState('newest');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [audioLoading, setAudioLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState('');

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === selected?.claimedId) || null,
    [profiles, selected]
  );

  useEffect(() => { setActionMsg(''); }, [selected?.id]);

  useEffect(() => {
    if (!selected) return;
    const fresh = calls.find((c) => c.id === selected.id);
    if (fresh && fresh !== selected) setSelected(fresh);
    if (!fresh) setSelected(null);
  }, [calls, selected]);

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

  const sorted = useMemo(() => {
    const list = [...(calls || [])];
    list.sort((a, b) => {
      if (sortBy === 'oldest') return new Date(a.at) - new Date(b.at);
      if (sortBy === 'risk') return (Number(b.risk) || 0) - (Number(a.risk) || 0);
      return new Date(b.at) - new Date(a.at);
    });
    return list;
  }, [calls, sortBy]);
  const highRisk = calls.filter((c) => (c?.risk || 0) >= 65).length;
  const unsavedCount = calls.filter((c) => c?.fromUnsavedNumber).length;
  const needsReview = calls.filter((c) => (c?.userStatus || 'needs_review') === 'needs_review').length;
  const lastCheck = sorted[0];

  const numberCounts = useMemo(() => {
    const counts = new Map();
    for (const call of calls || []) {
      const num = normalizePhone(call.callerNumber);
      if (!num) continue;
      counts.set(num, (counts.get(num) || 0) + 1);
    }
    return counts;
  }, [calls]);
  const scamSet = useMemo(() => new Set((settings?.scamNumbers || []).map((n) => normalizePhone(n.phone)).filter(Boolean)), [settings?.scamNumbers]);
  const trustedSet = useMemo(() => new Set((settings?.trustedNumbers || []).map((n) => normalizePhone(n.phone)).filter(Boolean)), [settings?.trustedNumbers]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter((call) => {
      if (!matchesFilter(call, filter, scamSet, trustedSet, numberCounts)) return false;
      if (!q) return true;
      const hay = [
        call.claimedName,
        call.callerNumber,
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
  }, [sorted, filter, query, scamSet, trustedSet, numberCounts]);

  const copyReport = async (call) => {
    const text = buildReport(call);
    try {
      await navigator.clipboard?.writeText(text);
      setActionMsg('Report copied.');
    } catch {
      setActionMsg('Could not copy. You can manually select the text.');
    }
  };

  const shareReport = async (call) => {
    const text = buildReport(call);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'RakshaCall report', text });
        setActionMsg('Report shared.');
        return;
      } catch {
        /* user cancelled or share failed; fall back to copy */
      }
    }
    await copyReport(call);
  };

  const setShownStatus = (status) => {
    if (filtered.length === 0) return;
    const label = statusLabel(status);
    const ok = window.confirm(
      `Mark ${filtered.length} shown check${filtered.length === 1 ? '' : 's'} as "${label}"? You can change each one later.`
    );
    if (!ok) return;
    filtered.forEach((call) => onUpdateCall?.(call.id, { userStatus: status }));
    notify?.(`Marked ${filtered.length} check${filtered.length === 1 ? '' : 's'} as ${label}.`);
  };

  const exportCsv = () => {
    if (filtered.length === 0) return;
    const rows = filtered.map((call) => {
      const num = normalizePhone(call.callerNumber);
      const numberStatus = !num
        ? 'Not provided'
        : scamSet.has(num)
          ? 'Reported scam'
          : trustedSet.has(num)
            ? 'Trusted'
            : 'Unknown';
      return [
        formatDateTime(call.at),
        call.claimedName || 'Unknown caller',
        call.callerNumber || '',
        numberStatus,
        Math.round(Number(call.risk) || 0),
        riskLabel(call.risk),
        verdictText(call.verdict, call.claimedName || 'this person'),
        statusLabel(call.userStatus || 'needs_review'),
        call.fromUnsavedNumber ? 'Yes' : 'No',
        call.durationSec || '',
        call.headline || '',
        Array.isArray(call.reasons) ? call.reasons.join('; ') : '',
        call.note || '',
      ];
    });
    const header = [
      'Date/time',
      'Claimed caller',
      'Caller number',
      'Number status',
      'Risk score',
      'Risk level',
      'Voice check',
      'Review status',
      'Unsaved number',
      'Duration (s)',
      'Headline',
      'Reasons',
      'Note',
    ];
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rakshacall-history-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify?.(`Exported ${rows.length} check${rows.length === 1 ? '' : 's'} to CSV.`);
  };

  const downloadEvidence = (call) => {
    const name = call?.claimedName || 'Unknown caller';
    const reasons = Array.isArray(call?.reasons) ? call.reasons : [];
    const advice = Array.isArray(call?.advice) ? call.advice : [];
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>RakshaCall Evidence Report</title>
<style>
body{font-family:Arial,sans-serif;margin:24px;color:#111;line-height:1.45}
h1{margin:0 0 8px;font-size:24px} .muted{color:#555}
.card{border:1px solid #ddd;border-radius:10px;padding:14px;margin:12px 0}
.grid{display:grid;grid-template-columns:180px 1fr;gap:6px 12px}
dt{font-weight:600;color:#333} dd{margin:0}
ul{margin:6px 0 0 18px}
.badge{display:inline-block;padding:4px 10px;border-radius:999px;background:#eee;font-weight:600}
</style></head><body>
<h1>RakshaCall Evidence Report</h1>
<p class="muted">Generated on ${escapeHtml(new Date().toLocaleString())}. Stored on device by the user.</p>
<div class="card"><span class="badge">${escapeHtml(riskLabel(call?.risk || 0))} (${Math.round(call?.risk || 0)}/100)</span>
<p><strong>Summary:</strong> ${escapeHtml(call?.headline || 'No summary saved.')}</p></div>
<div class="card"><dl class="grid">
<dt>Time</dt><dd>${escapeHtml(formatDateTime(call?.at) || 'Unknown')}</dd>
<dt>Claimed caller</dt><dd>${escapeHtml(name)}</dd>
<dt>Caller number</dt><dd>${escapeHtml(call?.callerNumber || 'Not provided')}</dd>
<dt>Number status</dt><dd>${call?.fromUnsavedNumber ? 'Unsaved/new number' : 'Not marked as unsaved'}</dd>
<dt>Voice check</dt><dd>${escapeHtml(verdictText(call?.verdict, name))}</dd>
<dt>Review status</dt><dd>${escapeHtml(statusLabel(call?.userStatus || 'needs_review'))}</dd>
<dt>Scam script score</dt><dd>${Math.round(call?.script || 0)}/100</dd>
<dt>Audio cues</dt><dd>${Math.round(call?.spoof || 0)}/100 (experimental)</dd>
<dt>User note</dt><dd>${escapeHtml(call?.note || 'None')}</dd>
</dl></div>
<div class="card"><strong>Reasons</strong>${reasons.length ? `<ul>${reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>` : '<p class="muted">No reasons saved.</p>'}</div>
<div class="card"><strong>Advice</strong>${advice.length ? `<ul>${advice.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>` : '<p class="muted">No advice saved.</p>'}</div>
<p class="muted">Report cyber fraud (India): 1930 / cybercrime.gov.in. Always verify by calling back on a saved number.</p>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rakshacall-evidence-${(call?.at || new Date().toISOString()).slice(0, 10)}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setActionMsg('Evidence report downloaded.');
  };

  return (
    <div className="stack">
      <div className="page-head page-head--compact">
        <div>
          <h1 className="page-title">History</h1>
          <p className="page-sub">Saved checks on this device. Tap one for details.</p>
        </div>
      </div>

      <div className="quick-stats">
        <div className="quick-stat quick-stat--static">
          <span className="quick-stat__value">{calls.length}</span>
          <span className="quick-stat__label">Total</span>
        </div>
        <div className="quick-stat quick-stat--static">
          <span className={`quick-stat__value ${highRisk ? 'is-danger' : ''}`.trim()}>{highRisk}</span>
          <span className="quick-stat__label">Scam likely</span>
        </div>
        <div className="quick-stat quick-stat--static">
          <span className={`quick-stat__value ${needsReview ? '' : ''}`.trim()}>{needsReview}</span>
          <span className="quick-stat__label">Needs review</span>
        </div>
      </div>

      <Card title="Saved checks" subtitle="Filter and search your saved results.">
        <div className="history-controls">
          <input
            type="search"
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, number, result, or reason"
            aria-label="Search saved checks"
          />
          <div className="history-tools">
            <div className="history-sort">
              <label className="muted-sm" htmlFor="historySort">Sort by</label>
              <select
                id="historySort"
                className="select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="risk">Highest risk</option>
              </select>
            </div>
            <button type="button" className="btn btn--sm" onClick={exportCsv} disabled={filtered.length === 0}>
              Export CSV
            </button>
          </div>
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
          {filter === 'needs_review' && filtered.length > 0 ? (
            <div className="bulk-review">
              <span className="muted-sm">{filtered.length} shown to review</span>
              <button type="button" className="btn btn--sm" onClick={() => setShownStatus('legit')}>
                Mark shown legit
              </button>
              <button type="button" className="btn btn--sm btn--danger-ghost" onClick={() => setShownStatus('unsure')}>
                Mark shown not sure
              </button>
            </div>
          ) : null}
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
                      {call.callerNumber && scamSet.has(normalizePhone(call.callerNumber)) ? <span className="muted-sm"> · Reported number</span> : null}
                      {call.callerNumber && !scamSet.has(normalizePhone(call.callerNumber)) && trustedSet.has(normalizePhone(call.callerNumber)) ? <span className="muted-sm"> · Trusted number</span> : null}
                      {call.callerNumber && (numberCounts.get(normalizePhone(call.callerNumber)) || 0) > 1 ? (
                        <span className="muted-sm"> · Repeat ×{numberCounts.get(normalizePhone(call.callerNumber))}</span>
                      ) : null}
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
                    <Badge tone={statusTone(call.userStatus || 'needs_review')}>{statusLabel(call.userStatus || 'needs_review')}</Badge>
                    <span className="call-list__open">Details ›</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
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
                  <div><dt>Caller number</dt><dd>{selected.callerNumber || 'Not provided'}</dd></div>
                  {selected.callerNumber ? (() => {
                    const normalized = cleanPhone(selected.callerNumber);
                    const trusted = (settings.trustedNumbers || []).some((t) => cleanPhone(t.phone) === normalized);
                    const scam = (settings.scamNumbers || []).find((t) => cleanPhone(t.phone) === normalized);
                    return (
                      <>
                        <div><dt>Number check</dt><dd>{scam ? `Reported scam${scam.label ? ` (${scam.label})` : ''}` : trusted ? 'In trusted list' : 'Not in trusted/scam list'}</dd></div>
                        {(numberCounts.get(normalized) || 0) > 1 ? (
                          <div><dt>Repeat caller</dt><dd>Appears in {numberCounts.get(normalized)} saved checks</dd></div>
                        ) : null}
                        <div><dt>Number actions</dt><dd style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn--ghost btn--sm" onClick={async () => { try { await navigator.clipboard?.writeText(normalized); notify?.('Caller number copied.'); } catch { window.prompt('Copy caller number:', normalized); } }}>Copy number</button>
                          {!trusted && !scam && <button type="button" className="btn btn--ghost btn--sm" onClick={() => { onChangeSettings?.({ trustedNumbers: [...(settings.trustedNumbers || []), { id: newId('tn'), label: selected.claimedName || 'Trusted caller', phone: normalized }], scamNumbers: (settings.scamNumbers || []).filter((x) => cleanPhone(x.phone) !== normalized) }); notify?.('Number added to trusted list.'); }}>Add to trusted</button>}
                          {!scam ? <button type="button" className="btn btn--danger-ghost btn--sm" onClick={() => { onChangeSettings?.({ scamNumbers: [...(settings.scamNumbers || []), { id: newId('sn'), label: selected.claimedName || 'Reported scam', phone: normalized }], trustedNumbers: (settings.trustedNumbers || []).filter((x) => cleanPhone(x.phone) !== normalized) }); notify?.('Number added to scam list.'); }}>Mark as scam number</button>
                          : <button type="button" className="btn btn--ghost btn--sm" onClick={() => { onChangeSettings?.({ scamNumbers: (settings.scamNumbers || []).filter((x) => cleanPhone(x.phone) !== normalized) }); notify?.('Removed from scam list.'); }}>Remove scam mark</button>}
                        </dd></div>
                      </>
                    );
                  })() : null}
                  <div><dt>From unsaved number</dt><dd>{selected.fromUnsavedNumber ? 'Yes' : 'No'}</dd></div>
                  <div><dt>Duration</dt><dd>{selected.durationSec ? `${selected.durationSec}s` : 'Not recorded'}</dd></div>
                  <div><dt>Checked at</dt><dd>{formatDateTime(selected.at)}</dd></div>
                  <div><dt>Review status</dt><dd>{statusLabel(selected.userStatus || 'needs_review')}</dd></div>
                  {selected.note ? <div><dt>Note</dt><dd>{selected.note}</dd></div> : null}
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

            <Card title="Review status" tone="muted" className="card--inset">
              <div className="row row--wrap" style={{ alignItems: 'center' }}>
                <label className="muted-sm" htmlFor="reviewStatus">Mark this check as:</label>
                <select
                  id="reviewStatus"
                  className="select"
                  value={selected.userStatus || 'needs_review'}
                  onChange={(e) => {
                    onUpdateCall?.(selected.id, { userStatus: e.target.value });
                    notify?.('Check status updated.');
                  }}
                >
                  {STATUS_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <Badge tone={statusTone(selected.userStatus || 'needs_review')}>{statusLabel(selected.userStatus || 'needs_review')}</Badge>
              </div>
              <label className="field" style={{ marginTop: 10 }}>
                <span className="field__label">Note (optional)</span>
                <textarea
                  className="textarea"
                  rows={2}
                  value={selected.note || ''}
                  placeholder="e.g. Called back on saved number. It was a scam / It was really Dad."
                  onChange={(e) => onUpdateCall?.(selected.id, { note: e.target.value })}
                />
              </label>
              <p className="note">Use this after you verify the call (call back / safe word) so your history is easier to review.</p>
            </Card>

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

            <Card title="Actions" tone="muted" className="card--inset">
              <div className="row row--wrap">
                <button type="button" className="btn btn--sm btn--primary" onClick={() => shareReport(selected)}>
                  Share report
                </button>
                <button type="button" className="btn btn--sm" onClick={() => copyReport(selected)}>
                  Copy report
                </button>
                <button type="button" className="btn btn--sm" onClick={() => downloadEvidence(selected)}>
                  Download evidence report
                </button>
                {selectedProfile?.phone && (
                  <a className="btn btn--sm" href={telHref(selectedProfile.phone)}>
                    Call saved number
                  </a>
                )}
                {settings?.guardianPhone && (
                  <a className="btn btn--sm" href={smsHref(settings.guardianPhone, buildReport(selected))}>
                    SMS guardian
                  </a>
                )}
                <a className="btn btn--sm btn--ghost" href="tel:1930">
                  Call 1930
                </a>
                <a className="btn btn--sm btn--ghost" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">
                  Report cybercrime
                </a>
                <button
                  type="button"
                  className="btn btn--sm btn--danger-ghost"
                  onClick={() => {
                    const ok = window.confirm('Delete this saved check? This will also remove its saved audio clip.');
                    if (!ok) return;
                    onDeleteCall?.(selected.id);
                    setSelected(null);
                    notify?.('Check deleted.');
                  }}
                >
                  Delete check
                </button>
              </div>
              {actionMsg && <p className="note">{actionMsg}</p>}
            </Card>
          </div>
        )}
      </Modal>
    </div>
  );
}

import { useState } from 'react';
import { ArrowRight, ChevronRight, Phone, MessageSquareText, Users, TriangleAlert, PhoneCall, History, ShieldPlus, UserPlus, Copy, ExternalLink, Siren, ScanText, LockKeyhole, PhoneIncoming } from 'lucide-react';
import VoiceShield from '../components/VoiceShield.jsx';
import { BookOpen, Download } from 'lucide-react';
import { Badge, Modal } from '../components/ui.jsx';
import { scoreTranscript, EXAMPLE_SCRIPTS } from '../lib/scamPhrases.js';
import { relativeTime, riskLabel, riskTone, verdictText, cleanPhone, safeExternalUrl, telHref } from '../lib/format.js';

const SAFETY_STEPS = [
  'Hang up the suspicious call.',
  'Call back on the saved family number.',
  'Ask the family safe word.',
  'Do not share OTP, PIN, or bank details.',
  'If money was asked, report to 1930 / cybercrime.gov.in.',
].join('\n');

export default function GuardScreen({ profiles, calls, onNavigate, settings, notify }) {
  const recent = [...calls].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 3);
  const highRisk = calls.filter((c) => c.risk >= 65).length;
  const [scanning, setScanning] = useState(false);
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
      await navigator.clipboard.writeText(SAFETY_STEPS);
      notify('Safety steps copied.');
    } catch {
      window.prompt('Copy safety steps:', SAFETY_STEPS);
    }
  };

  const stats = [
    [Users, 'Family voices', profiles.length, 'family', 'purple'],
    [PhoneCall, 'Saved checks', calls.length, 'history', 'mint'],
    [TriangleAlert, 'High risk', highRisk, 'history/high', 'coral'],
  ];

  return (
    <div className="dashboard">
      <section className="guard">
        <VoiceShield />
        <div className="guard-copy">
          <span className="privacy"><LockKeyhole size={15}/> On-device analysis</span>
          <h1>Check a suspicious call</h1>
          <p>Put the call on speaker to compare a familiar voice and check for common scam phrases.</p>
          <div className="guard-actions">
            <button className="btn btn--primary" onClick={() => onNavigate('call')}><Phone size={19}/> Start live check</button>
            <button className="btn" onClick={() => setScanning(true)}><ScanText size={20}/> Scan text</button>
          </div>
        </div>
      </section>

      <div className="guide-strip">
        <button className="text-action" onClick={() => onNavigate('guide')}><BookOpen size={19}/> User guide <ChevronRight size={16}/></button>
        <a href="./RakshaCall-Guide.pdf" download><Download size={16}/> Download PDF</a>
      </div>
      <div className="metrics">
        {stats.map(([Icon, title, count, route, tone]) => (
          <button key={title} className="metric" onClick={() => onNavigate(route)}>
            <span className={'symbol ' + tone}><Icon /></span>
            <span><strong>{count}</strong>{title}</span>
            <ChevronRight size={18}/>
          </button>
        ))}
      </div>

      <div className="home-columns">
        <section className="home-panel">
          <header><h2><History/> Recent checks</h2>
            <button className="text-action" onClick={() => onNavigate('history')}>View all <ArrowRight size={16}/></button>
          </header>
          {!recent.length ? (
            <div className="no-calls">
              <span className="phone-disc"><PhoneIncoming size={28}/></span>
              <h3>No checks yet</h3>
              {settings.autoSaveMode === 'off' ? (
                <>
                  <p>Auto Save is off. Choose which checks to keep.</p>
                  <button className="text-action" onClick={() => onNavigate('autosave')}>Set up Auto Save <ArrowRight size={16}/></button>
                </>
              ) : <p>Your saved call checks will appear here.</p>}
            </div>
          ) : recent.map(call => (
            <div className="home-result" key={call.id}>
              <div><strong>{call.claimedName || 'Unknown caller'}</strong>
                <p>{relativeTime(call.at)} · {verdictText(call.verdict, call.claimedName || 'this person')}</p>
              </div>
              <Badge tone={riskTone(call.risk)}>{riskLabel(call.risk)}</Badge>
            </div>
          ))}
        </section>
        <section className="home-panel tools">
          <header><h2><ShieldPlus/> Safety tools</h2></header>
          <button onClick={() => onNavigate('family')}><UserPlus className="purple"/>{profiles.length ? 'Manage family voices' : 'Add family voice'}<ChevronRight/></button>
          <button onClick={alertGuardian}><MessageSquareText className="mint"/>{hasGuardian ? 'SMS ' + (guardianName || guardianPhone) : 'Set up guardian alert'}<ChevronRight/></button>
          <button onClick={copySafetySteps}><Copy className="sky"/>Copy safety steps<ChevronRight/></button>
          <a href="tel:1930"><Siren className="coral"/>Call 1930 · Fraud helpline<Phone/></a>
          <a href={safeExternalUrl('https://cybercrime.gov.in/')} target="_blank" rel="noreferrer"><ExternalLink className="sky"/>Cybercrime portal<ExternalLink/></a>
        </section>
      </div>
      {profiles.some(p => cleanPhone(p.phone)) && (
        <section className="home-panel">
          <header><h2><Phone/> Call back family</h2></header>
          <div className="row row--wrap">
            {profiles.filter(p => cleanPhone(p.phone)).map(p => (
              <a key={p.id} className="btn" href={telHref(p.phone)}>{p.name}</a>
            ))}
          </div>
        </section>
      )}
      {scanning && <TextScanner onClose={() => setScanning(false)} />}
    </div>
  );
}

function TextScanner({ onClose }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  function edit(value) {
    setText(value);
    setResult(null);
  }
  return (
    <Modal open title="Scan text" subtitle="Check a message or transcript for scam phrases. Your text stays on this device and is discarded when you close this window." onClose={onClose}>
      <textarea autoFocus className="textarea" rows={5} aria-label="Message or transcript" placeholder="Paste a message or type what the caller said…" value={text} onChange={e => edit(e.target.value)} />
      <div className="row row--between row--wrap">
        <button className="text-action" onClick={() => edit(text ? '' : EXAMPLE_SCRIPTS[0].text)}>{text ? 'Clear text' : 'Try an example'}</button>
        <button className="btn btn--primary" disabled={!text.trim()} onClick={() => setResult(scoreTranscript(text))}>Check for scams</button>
      </div>
      <div role="status">
        {result && (result.categories.length ? (
          <div className="scan-result">
            <h3>Warning signs found</h3>
            <ul>{result.categories.map(({ category, label, phrase }) => (
              <li key={category}><strong>{label}</strong> · {phrase}</li>
            ))}</ul>
            <p>Verify the request using a number you already trust.</p>
          </div>
        ) : <p>No known scam phrases found. This cannot confirm who sent the message or whether it is safe.</p>)}
      </div>
    </Modal>
  );
}

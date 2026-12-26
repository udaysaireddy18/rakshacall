import { AudioLines, Mic, Square, Timer, HardDrive } from 'lucide-react';
import { Waveform, LevelMeter } from './ui.jsx';

function IdleSignal() {
  return (
    <div className="idle-signal" aria-hidden="true">
      <svg viewBox="0 0 520 140" preserveAspectRatio="none">
        <defs>
          <linearGradient id="voice-bars">
            <stop stopColor="#548dff" stopOpacity=".15"/>
            <stop offset=".35" stopColor="#49efe0"/>
            <stop offset=".65" stopColor="#49efe0"/>
            <stop offset="1" stopColor="#548dff" stopOpacity=".15"/>
          </linearGradient>
        </defs>
        <path stroke="url(#voice-bars)" strokeWidth="3.2" strokeLinecap="round" d={
          Array.from({length: 87}, (_, i) => {
            const x = 2 + i * 6;
            const h = 2 + (1 + Math.cos(x * .047)) * (6 + 16 * Math.sin(i * 4.2) ** 4) * Math.sin(i * Math.PI / 86);
            return `M${x} ${70 - h}v${2 * h}`;
          }).join(' ')
        }/>
      </svg>
      <span><Mic size={38} strokeWidth={1.7}/></span>
    </div>
  );
}

export default function CallMonitor({ status, running, elapsed, analyser, level, mode, onToggle, error, finished }) {
  const labels = {
    starting: 'Waiting for microphone',
    listening: 'Listening',
    'no-speech': 'Listening · No clear speech',
    idle: finished ? 'Check complete' : 'Not listening',
    error: 'Microphone error',
  };
  const time = [Math.floor(elapsed / 60), elapsed % 60].map(n => String(n).padStart(2, '0')).join(':');
  return (
    <section className="monitor" aria-label="Microphone">
      <header>
        <h2><AudioLines/> Voice monitor</h2>
        <span className="monitor-time"><Timer size={17}/>{time}</span>
      </header>
      <div className="monitor-signal">
        {analyser ? <>
          <Waveform analyser={analyser} height={120} color="#4ae6ce" />
          <LevelMeter level={level} tone="ok"/>
        </> : <IdleSignal/>}
      </div>
      <span role="status" className={'monitor-state ' + status}>{labels[status]}</span>
      <button className={'btn ' + (running ? 'btn--danger' : 'btn--primary')} onClick={onToggle}>
        {running ? <Square size={17} fill="currentColor"/> : <Mic size={20}/>}
        {running ? 'Stop check' : 'Start listening'}
      </button>
      {error && <p role="alert" className="notice notice--danger">{error}</p>}
      <p className="monitor-save"><HardDrive size={16}/>
        {mode === 'off' ? 'Auto Save is off' : mode === 'all' ? 'Auto Save · Up to 30 seconds of audio per check' :
          'Unsaved numbers · Up to 30 seconds of audio per check'}
      </p>
    </section>
  );
}

import { Card } from '../components/ui.jsx';

const OPTIONS = [
  ['off', 'Off', 'Do not save checks automatically. Good for testing.'],
  ['unsaved', 'Unsaved numbers only (Recommended)', 'Auto-save checks when the caller is marked as an unsaved/new number.'],
  ['all', 'All checks', 'Save every live call check when you tap Stop.'],
];

export default function AutoSaveScreen({ settings, onChange, onNavigate }) {
  const mode = settings.autoSaveMode || (settings.autoSaveAll ? 'all' : settings.autoSaveUnsaved ? 'unsaved' : 'off');

  const setMode = (value) => {
    onChange({
      autoSaveMode: value,
      autoSaveAll: value === 'all',
      autoSaveUnsaved: value === 'unsaved',
    });
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Auto Save</h1>
          <p className="page-sub">
            Choose when live call checks should be saved to History automatically.
          </p>
        </div>
        <button type="button" className="btn btn--ghost" onClick={() => onNavigate('history')}>
          View History
        </button>
      </div>

      <Card
        title="Save checks automatically"
        subtitle="Saved checks include the result, caller details and up to 30 seconds of microphone audio on this device."
      >
        <div className="radio-group">
          {OPTIONS.map(([value, label, hint]) => (
            <label key={value} className={`radio ${mode === value ? 'radio--active' : ''}`.trim()}>
              <input
                type="radio"
                name="autosave"
                value={value}
                checked={mode === value}
                onChange={() => setMode(value)}
              />
              <span className="radio__text">
                <span className="radio__label">{label}</span>
                <span className="radio__hint">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </Card>

      <Card title="How it works" tone="muted">
        <ul className="rules rules--plain">
          <li>Go to <strong>Live call</strong> and start a check (put the call on speaker).</li>
          <li>If the call is from an unknown number, tick <strong>“Call is from a number I have not saved”</strong>.</li>
          <li>Tap <strong>Stop check</strong> when done.</li>
          <li>
            {mode === 'all' && 'All checks will be saved to History.'}
            {mode === 'unsaved' && 'Only checks marked as unsaved/new number will be saved to History.'}
            {mode === 'off' && 'Checks will not be saved unless you change this setting.'}
          </li>
        </ul>
      </Card>

      <Card title="Tip">
        <p className="prose">
          For most people, <strong>Unsaved numbers only</strong> is best — it captures suspicious unknown calls without
          saving every test.
        </p>
      </Card>
    </div>
  );
}

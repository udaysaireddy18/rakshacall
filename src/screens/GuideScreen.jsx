import { Download, FileText } from 'lucide-react';

const steps = [
  ['Family', 'Save a familiar voice', 'With permission, choose Add family voice, enter a name and record 10 seconds of natural speech in a quiet room. Save the profile with a verified callback number.', 'family'],
  ['Live Check', 'Check a call on speaker', 'Choose the claimed family member or leave the caller unknown. Tap Start listening and allow microphone access. Type what you hear in Live transcript to check for scam phrases. Tap Stop check when finished.', 'call'],
  ['Home', 'Scan a message', 'Choose Scan text, paste a message and tap Check for scams. Try an example to see how the app flags secrecy, urgent requests and demands for money. Closing the scanner discards the text.', 'guard'],
  ['History', 'Review a warning', 'Scores of 65 or more indicate high risk. From 35 to 64, the result is unclear. A lower score means fewer warning signs were detected. Verify unexpected requests even if the voice matches.', 'history'],
  ['Settings', 'Choose what to save', 'Auto Save starts off. Under Call history, you can save completed checks for unsaved numbers or all callers, including up to 30 seconds of audio. Add a guardian if you want a shortcut to request help by SMS.', 'settings'],
];

export default function GuideScreen({ onNavigate }) {
  return (
    <article className="stack guide-page">
      <header>
        <h1>RakshaCall user guide</h1>
        <p>We built RakshaCall to help families check urgent requests from people who sound familiar. A caller can imitate a relative or use a cloned voice. If someone asks for money or a code, hang up and call the person on a number you already trust.</p>
        <div className="row row--wrap">
          <a className="btn btn--primary" href="./RakshaCall-Guide.pdf" download><Download size={18}/> Download PDF</a>
          <a className="btn" href="./RakshaCall-Guide.pdf" target="_blank" rel="noopener"><FileText size={18}/> Open PDF · 5 pages</a>
        </div>
      </header>
      <section className="card">
        {steps.map(([label,title,body,route], i) => (
          <section className="guide-step" key={route}>
            <strong>0{i+1}</strong>
            <div>
              <h2>{title}</h2>
              <p>{body}</p>
              <button className="text-action" onClick={() => onNavigate(route)}>Go to {label} →</button>
            </div>
          </section>
        ))}
      </section>
      <p>Voice comparison runs locally. Optional automatic transcription may send audio to your browser’s speech service. Leave it off and type for a local check.</p>
    </article>
  );
}

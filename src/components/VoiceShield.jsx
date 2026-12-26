// Decorative waveform only. No microphone access on the dashboard.
export default function VoiceShield() {
  const outline = 'M0 -101 C28 -81 56 -74 85 -69 L85 -11 Q85 65 0 108 Q-85 65 -85 -11 L-85 -69 Q-40 -76 0 -101Z';
  return (
    <svg className="voice-art" aria-hidden="true" viewBox="-300 -165 600 330" fill="none">
      <defs>
        <linearGradient id="rim" x2=".55" y2="1">
          <stop stopColor="#fff"/><stop offset=".35" stopColor="#67fff3"/>
          <stop offset=".7" stopColor="#12c7dc"/><stop offset="1" stopColor="#96fff7"/>
        </linearGradient>
        <linearGradient id="glass" x2=".3" y2="1">
          <stop stopColor="#1ae7cd"/><stop offset=".47" stopColor="#048b9e"/><stop offset="1" stopColor="#034166"/>
        </linearGradient>
        <linearGradient id="signal">
          <stop stopColor="#399cff" stopOpacity="0"/><stop offset=".28" stopColor="#29ebed"/>
          <stop offset=".7" stopColor="#4fffea"/><stop offset="1" stopColor="#399cff" stopOpacity="0"/>
        </linearGradient>
        <filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="8"/></filter>
        <path id="plate" d={outline}/>
        <path id="tick" d="M-35 0 L-10 25 L38 -26" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round"/>
      </defs>
      {[126,156,189,225].map((r,i) => <circle key={r} r={r} stroke="#46e6ee" strokeOpacity={.26-i*.055} strokeDasharray={i === 1 ? '3 6' : undefined}/>)}
      <g fill="#72fff7">
        {[[108,-65],[-141,67],[-97,-80],[185,39],[136,75],[-176,-69]].map(([x,y],i)=>
          <circle key={i} cx={x} cy={y} r={i%2 ? 2 : 3}/>)}
      </g>
      <g stroke="url(#signal)" strokeWidth="3" strokeLinecap="round">
        <path d={Array.from({length:99},(_,i)=>{
          const x = (i-49)*6;
          const h = 2 + (1+Math.cos(x*.041)) * (8+22*Math.sin(i*24)**4) * (1-Math.abs(x)/400);
          return `M${x} ${-h}V${h}`;
        }).join(' ')}/>
      </g>
      <use href="#plate" stroke="#13efed" strokeWidth="12" filter="url(#blur)" opacity=".72"/>
      <use href="#plate" fill="url(#glass)" stroke="url(#rim)" strokeWidth="5"/>
      <use href="#plate" transform="scale(.9)" stroke="#96ffff" opacity=".6" strokeWidth="1.6"/>
      <path d="M0 -90 Q30 -71 76 -62 V-11 Q76 57 0 97Z" fill="#002f53" opacity=".28"/>
      <use href="#tick" stroke="#39fff1" filter="url(#blur)"/>
      <use href="#tick" stroke="#ecffff"/>
    </svg>
  );
}

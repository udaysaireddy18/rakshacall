import { useEffect, useState } from 'react';

export default function SplashScreen({ onComplete }) {
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFadeOut(true);
      setTimeout(() => {
        onComplete();
      }, 800);
    }, 1500);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className={`splash ${fadeOut ? 'splash--fade-out' : ''}`}>
      <div className="splash__content">
        <div className="splash__logo">
          <span className="splash__mark">RC</span>
        </div>
        <h1 className="splash__title">RakshaCall</h1>
        <p className="splash__tagline">Family voice guard</p>
        <div className="splash__loader">
          <div className="splash__dot"></div>
          <div className="splash__dot"></div>
          <div className="splash__dot"></div>
        </div>
      </div>
      <div className="splash__bg">
        <div className="splash__orb splash__orb--1"></div>
        <div className="splash__orb splash__orb--2"></div>
        <div className="splash__orb splash__orb--3"></div>
      </div>
    </div>
  );
}

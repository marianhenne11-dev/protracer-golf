import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import PillButton from './PillButton';

export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    // Heading char reveal
    if (headingRef.current) {
      const chars = headingRef.current.querySelectorAll('.char');
      tl.fromTo(chars,
        { opacity: 0, y: 50, filter: 'blur(8px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.8, stagger: 0.03 },
        0.2
      );
    }

    // Subtitle scramble effect simulation
    tl.fromTo(subRef.current,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.6 },
      0.8
    );

    // CTA fade
    tl.fromTo(ctaRef.current,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.5 },
      1.0
    );

    return () => { tl.kill(); };
  }, []);

  const headingText = 'Analysiere deinen Schwung.';
  const chars = headingText.split('').map((char, i) => (
    <span key={i} className="char inline-block" style={{ opacity: 0 }}>
      {char === ' ' ? ' ' : char}
    </span>
  ));

  return (
    <section
      ref={sectionRef}
      className="relative min-h-screen flex items-center justify-center overflow-hidden"
    >
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0a] via-[#0f1a12] to-[#0a0a0a]" />

      {/* Animated grid */}
      <div className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'linear-gradient(rgba(0,255,136,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,136,0.1) 1px, transparent 1px)',
          backgroundSize: '60px 60px'
        }}
      />

      {/* Floating orbs */}
      <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-[#00ff88]/10 rounded-full blur-[100px] animate-float" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-[#00ccff]/10 rounded-full blur-[120px] animate-float" style={{ animationDelay: '-3s' }} />

      <div className="relative z-10 text-center px-6 max-w-4xl mx-auto">
        <h1
          ref={headingRef}
          className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight mb-8"
        >
          {chars}
        </h1>

        <p
          ref={subRef}
          className="text-lg md:text-xl text-white/60 max-w-2xl mx-auto mb-10 leading-relaxed"
          style={{ opacity: 0 }}
        >
          KI-gestützte Schwunganalyse in Echtzeit. Spiele auf prozedural generierten 3D-Golfplätzen. 
          Präzise Metriken. Echte Physik. Dein Spiel, neu definiert.
        </p>

        <div ref={ctaRef} className="flex flex-col sm:flex-row gap-4 justify-center" style={{ opacity: 0 }}>
          <PillButton variant="primary">Analysis starten</PillButton>
          <PillButton variant="inverse">3D Platz erkunden</PillButton>
        </div>

        {/* Stats */}
        <div className="mt-20 grid grid-cols-3 gap-8 max-w-lg mx-auto">
          <div>
            <div className="text-3xl font-bold text-[#00ff88]">33</div>
            <div className="text-white/40 text-xs mt-1">Körperpunkte</div>
          </div>
          <div>
            <div className="text-3xl font-bold text-[#00ff88]">60fps</div>
            <div className="text-white/40 text-xs mt-1">Echtzeit-Analyse</div>
          </div>
          <div>
            <div className="text-3xl font-bold text-[#00ff88]">∞</div>
            <div className="text-white/40 text-xs mt-1">Prozedurale Plätze</div>
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        <span className="text-white/30 text-xs uppercase tracking-widest">Scroll</span>
        <div className="w-6 h-10 rounded-full border border-white/20 flex items-start justify-center p-2">
          <div className="w-1 h-2 bg-white/60 rounded-full animate-bounce" />
        </div>
      </div>
    </section>
  );
}

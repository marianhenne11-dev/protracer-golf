import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import FeatureCard from './FeatureCard';

gsap.registerPlugin(ScrollTrigger);

const features = [
  {
    title: 'Echtzeit-Pose-Detection',
    description: 'MediaPipe AI erkennt 33 Körperpunkte in 3D. Analysiere Hüftrotation, Schulterwinkel und Schwunggeschwindigkeit in Echtzeit.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>
      </svg>
    )
  },
  {
    title: 'Physik-basierte Ballflugbahn',
    description: 'Authentische Aerodynamik mit Drag, Lift und Magnus-Effekt. Der Ball reagiert realistisch auf Wind, Spin und Terrain.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>
      </svg>
    )
  },
  {
    title: 'Prozedurale 3D-Plätze',
    description: 'Jeder Platz ist einzigartig. Simplex-Noise generiert realistische Fairways, Bunker, Grüns und Hazards in 4 Biomen.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
      </svg>
    )
  },
  {
    title: 'Schwung-Tipps & Coaching',
    description: 'Die KI identifiziert Schwächen in deinem Schwung und gibt personalisierte Tipps zur Verbesserung von Hüftrotation und Impact.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
      </svg>
    )
  },
  {
    title: 'Interaktive Scorekarte',
    description: 'Verfolge deine Schläge, Pars und Handicap-Entwicklung. Vergleiche dich mit Freunden auf dem Leaderboard.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>
      </svg>
    )
  },
  {
    title: 'Cross-Platform',
    description: 'Nutze deine Webcam auf Desktop, Tablet oder Smartphone. Die Analyse läuft direkt im Browser – keine Installation nötig.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="18" height="12" x="3" y="4" rx="2"/><line x1="2" y1="20" x2="22" y2="20"/>
      </svg>
    )
  }
];

export default function FeaturesSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!titleRef.current) return;

    gsap.fromTo(titleRef.current,
      { opacity: 0, y: 30 },
      {
        opacity: 1,
        y: 0,
        duration: 0.8,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: titleRef.current,
          start: 'top 80%'
        }
      }
    );
  }, []);

  return (
    <section
      id="features"
      ref={sectionRef}
      className="relative py-32 px-6"
    >
      <div className="max-w-6xl mx-auto">
        <h2
          ref={titleRef}
          className="text-4xl md:text-5xl font-bold text-center mb-4"
          style={{ opacity: 0 }}
        >
          Alles, was du brauchst
        </h2>
        <p className="text-white/50 text-center mb-16 max-w-xl mx-auto">
          Von der KI-Analyse bis zum spielbaren 3D-Platz – alles in einem Tool.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, i) => (
            <FeatureCard
              key={i}
              title={feature.title}
              description={feature.description}
              icon={feature.icon}
              index={i}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

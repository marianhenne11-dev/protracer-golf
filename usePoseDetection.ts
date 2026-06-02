import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import PillButton from './PillButton';

gsap.registerPlugin(ScrollTrigger);

export default function Nav() {
  const navRef = useRef<HTMLElement>(null);
  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY > lastScrollY.current && currentY > 100) {
        setHidden(true);
      } else {
        setHidden(false);
      }
      lastScrollY.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (navRef.current) {
      gsap.to(navRef.current, {
        y: hidden ? -100 : 0,
        duration: 0.4,
        ease: 'power3.out'
      });
    }
  }, [hidden]);

  return (
    <nav
      ref={navRef}
      className="fixed top-0 left-0 right-0 z-50 px-6 py-4 flex items-center justify-between"
      style={{ background: 'rgba(10,10,10,0.8)', backdropFilter: 'blur(12px)' }}
    >
      <div className="text-xl font-bold tracking-tight">
        <span className="text-white">Pro</span>
        <span className="text-[#00ff88]">Tracer</span>
      </div>

      <div className="hidden md:flex items-center gap-8">
        <a href="#features" className="text-white/60 text-sm hover:text-white transition-colors">Features</a>
        <a href="#analysis" className="text-white/60 text-sm hover:text-white transition-colors">AI Analyse</a>
        <a href="#course" className="text-white/60 text-sm hover:text-white transition-colors">3D Plätze</a>
      </div>

      <PillButton variant="primary">Jetzt starten</PillButton>
    </nav>
  );
}

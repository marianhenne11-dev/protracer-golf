import { useRef, useEffect, useState, useCallback } from 'react';
import { usePoseDetection } from '../hooks/usePoseDetection';
import gsap from 'gsap';
import type { PoseShotData } from '../types';

interface SwingAnalyzerProps {
  onSwingComplete?: (metrics: PoseShotData) => void;
}

export default function SwingAnalyzer({ onSwingComplete }: SwingAnalyzerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const { isLoading, error, currentPose, swingAnalysis, resetSwing } = usePoseDetection(videoRef);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 1280, height: 720 }
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
      }
      setIsAnalyzing(true);
      resetSwing();
    } catch (err) {
      console.error('Camera error:', err);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsAnalyzing(false);
    resetSwing();
  };

  useEffect(() => {
    if (!canvasRef.current || !videoRef.current || !currentPose) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d')!;
    const video = videoRef.current;

    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);

    const connections = [
      [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
      [11, 23], [12, 24], [23, 24], [23, 25], [25, 27],
      [24, 26], [26, 28], [15, 17], [16, 18]
    ];

    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';

    for (const [a, b] of connections) {
      const lmA = currentPose.landmarks[a];
      const lmB = currentPose.landmarks[b];
      if (lmA && lmB) {
        ctx.beginPath();
        ctx.moveTo(lmA.x * canvas.width, lmA.y * canvas.height);
        ctx.lineTo(lmB.x * canvas.width, lmB.y * canvas.height);
        ctx.stroke();
      }
    }

    for (const lm of currentPose.landmarks) {
      ctx.beginPath();
      ctx.arc(lm.x * canvas.width, lm.y * canvas.height, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#00ff88';
      ctx.fill();
    }

    const keyPoints = [15, 16, 11, 12, 23, 24];
    for (const idx of keyPoints) {
      const lm = currentPose.landmarks[idx];
      if (lm) {
        ctx.beginPath();
        ctx.arc(lm.x * canvas.width, lm.y * canvas.height, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#ff3366';
        ctx.fill();
      }
    }

    ctx.restore();
  }, [currentPose]);

  useEffect(() => {
    if (swingAnalysis?.phase === 'finish' && swingAnalysis.isSwinging === false) {
      if (onSwingComplete) {
        onSwingComplete({
          swingSpeed: swingAnalysis.metrics.swingSpeed,
          hipRotation: swingAnalysis.metrics.hipRotation,
          shoulderAngle: swingAnalysis.metrics.shoulderAngle,
          swingPlane: swingAnalysis.metrics.swingPlane,
          impactAngle: swingAnalysis.metrics.impactAngle,
          tempo: swingAnalysis.metrics.tempo
        });
      }
      gsap.to('.swing-complete-indicator', {
        opacity: 1,
        scale: 1,
        duration: 0.4,
        ease: 'back.out(2)'
      });
      setTimeout(() => {
        gsap.to('.swing-complete-indicator', {
          opacity: 0,
          scale: 0.8,
          duration: 0.3
        });
      }, 2000);
    }
  }, [swingAnalysis, onSwingComplete]);

  return (
    <div className="relative w-full h-full bg-black rounded-2xl overflow-hidden min-h-[500px]">
      {!isAnalyzing ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-6">
          <div className="text-white/60 text-sm uppercase tracking-widest">AI Swing Analysis</div>
          <button
            onClick={startCamera}
            className="px-8 py-4 bg-white text-black rounded-full font-medium text-sm hover:bg-white/90 transition-colors cursor-pointer"
          >
            Kamera aktivieren & Schwung analysieren
          </button>
          <p className="text-white/40 text-xs max-w-xs text-center">
            MediaPipe AI erkennt 33 Körperpunkte in 3D und berechnet Schwunggeschwindigkeit, Hüftrotation und Impact-Winkel in Echtzeit.
          </p>
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            className="absolute inset-0 w-full h-full object-cover"
            style={{ transform: 'scaleX(-1)' }}
            playsInline
            muted
          />
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full"
            style={{ transform: 'scaleX(-1)' }}
          />

          {swingAnalysis && (
            <div className="absolute bottom-6 left-6 right-6 grid grid-cols-3 gap-3">
              <MetricCard
                label="Schwunggeschwindigkeit"
                value={`${swingAnalysis.metrics.swingSpeed} mph`}
                active={swingAnalysis.phase === 'downswing' || swingAnalysis.phase === 'impact'}
              />
              <MetricCard
                label="Hüftrotation"
                value={`${swingAnalysis.metrics.hipRotation}°`}
                active={swingAnalysis.phase === 'backswing'}
              />
              <MetricCard
                label="Impact-Winkel"
                value={`${swingAnalysis.metrics.impactAngle}°`}
                active={swingAnalysis.phase === 'impact'}
              />
            </div>
          )}

          {swingAnalysis && (
            <div className="absolute top-6 left-6">
              <div className="px-4 py-2 bg-black/60 backdrop-blur-md rounded-full text-white text-xs font-medium border border-white/10">
                Phase: <span className="text-[#00ff88] uppercase">{swingAnalysis.phase}</span>
              </div>
            </div>
          )}

          <div className="swing-complete-indicator absolute inset-0 flex items-center justify-center opacity-0 pointer-events-none">
            <div className="px-6 py-3 bg-[#00ff88] text-black rounded-full font-bold text-lg">
              Schwung erfasst!
            </div>
          </div>

          <button
            onClick={stopCamera}
            className="absolute top-6 right-6 w-10 h-10 bg-white/10 backdrop-blur-md rounded-full flex items-center justify-center text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <rect x="3" y="3" width="10" height="10" rx="1" />
            </svg>
          </button>
        </>
      )}

      {isLoading && (
        <div className="absolute inset-0 bg-black/80 flex items-center justify-center">
          <div className="text-white text-sm">AI Model wird geladen...</div>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 bg-black/80 flex items-center justify-center">
          <div className="text-red-400 text-sm text-center max-w-xs">
            Fehler: {error}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({ label, value, active }: { label: string; value: string; active: boolean }) {
  return (
    <div className={`p-3 rounded-xl backdrop-blur-md border transition-colors ${
      active ? 'bg-[#00ff88]/20 border-[#00ff88]/40' : 'bg-black/40 border-white/10'
    }`}>
      <div className="text-white/50 text-[10px] uppercase tracking-wider mb-1">{label}</div>
      <div className={`text-lg font-mono font-bold ${active ? 'text-[#00ff88]' : 'text-white'}`}>
        {value}
      </div>
    </div>
  );
}

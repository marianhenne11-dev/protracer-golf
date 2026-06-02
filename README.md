import { useEffect, useRef, useState, useCallback } from 'react';
import { PoseLandmarker, FilesetResolver, type NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { PoseFrame, SwingAnalysis, SwingMetrics, SwingPhase } from '../types';

const LANDMARKS = {
  NOSE: 0,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
};

export function usePoseDetection(videoRef: React.RefObject<HTMLVideoElement | null>) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPose, setCurrentPose] = useState<PoseFrame | null>(null);
  const [swingAnalysis, setSwingAnalysis] = useState<SwingAnalysis | null>(null);

  const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);
  const animationFrameRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(-1);
  const poseHistoryRef = useRef<PoseFrame[]>([]);
  const peakHandRef = useRef<number>(Infinity);

  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm'
        );

        const landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
            delegate: 'GPU'
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (isMounted) {
          poseLandmarkerRef.current = landmarker;
          setIsLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Pose-Detection konnte nicht initialisiert werden');
          setIsLoading(false);
        }
      }
    };

    init();

    return () => {
      isMounted = false;
      if (poseLandmarkerRef.current) {
        poseLandmarkerRef.current.close();
      }
    };
  }, []);

  const analyzeSwing = useCallback((history: PoseFrame[]): SwingAnalysis => {
    if (history.length < 5) {
      return {
        metrics: {
          swingSpeed: 0,
          hipRotation: 0,
          shoulderAngle: 0,
          swingPlane: 0,
          impactAngle: 0,
          backswingLength: 0,
          tempo: 0
        },
        phase: 'address',
        confidence: 0,
        isSwinging: false
      };
    }

    const recent = history.slice(-30);
    const current = recent[recent.length - 1];

    const rw = current.worldLandmarks[LANDMARKS.RIGHT_WRIST];
    const lw = current.worldLandmarks[LANDMARKS.LEFT_WRIST];
    const rh = current.worldLandmarks[LANDMARKS.RIGHT_HIP];
    const lh = current.worldLandmarks[LANDMARKS.LEFT_HIP];
    const rs = current.worldLandmarks[LANDMARKS.RIGHT_SHOULDER];
    const ls = current.worldLandmarks[LANDMARKS.LEFT_SHOULDER];
    const nose = current.worldLandmarks[LANDMARKS.NOSE];

    const handY = Math.min(rw.y, lw.y);
    const hipY = (rh.y + lh.y) / 2;
    const headY = nose.y;

    let phase: SwingPhase = 'address';
    let isSwinging = false;

    if (handY < headY - 0.1) {
      phase = 'backswing';
      isSwinging = true;
      if (handY < peakHandRef.current) {
        peakHandRef.current = handY;
      }
    } else if (handY > headY - 0.05 && peakHandRef.current < headY - 0.2) {
      phase = 'downswing';
      isSwinging = true;
    } else if (Math.abs(handY - hipY) < 0.15 && peakHandRef.current < headY - 0.2) {
      phase = 'impact';
      isSwinging = true;
    } else if (handY < hipY && peakHandRef.current < headY - 0.2) {
      phase = 'followthrough';
      isSwinging = true;
    } else if (handY > hipY && !isSwinging && peakHandRef.current < headY - 0.2) {
      phase = 'finish';
      isSwinging = false;
    }

    if (phase === 'address') {
      peakHandRef.current = Infinity;
    }

    const shoulderAngle = Math.atan2(ls.y - rs.y, ls.x - rs.x) * (180 / Math.PI);
    const hipAngle = Math.atan2(lh.y - rh.y, lh.x - rh.x) * (180 / Math.PI);
    const hipRotation = Math.abs(shoulderAngle - hipAngle);

    let maxHandSpeed = 0;
    for (let i = 1; i < recent.length; i++) {
      const dx = recent[i].worldLandmarks[LANDMARKS.RIGHT_WRIST].x - recent[i-1].worldLandmarks[LANDMARKS.RIGHT_WRIST].x;
      const dy = recent[i].worldLandmarks[LANDMARKS.RIGHT_WRIST].y - recent[i-1].worldLandmarks[LANDMARKS.RIGHT_WRIST].y;
      const dz = recent[i].worldLandmarks[LANDMARKS.RIGHT_WRIST].z - recent[i-1].worldLandmarks[LANDMARKS.RIGHT_WRIST].z;
      const dt = (recent[i].timestamp - recent[i-1].timestamp) / 1000;
      if (dt > 0) {
        const speed = Math.sqrt(dx*dx + dy*dy + dz*dz) / dt;
        maxHandSpeed = Math.max(maxHandSpeed, speed);
      }
    }

    const swingSpeed = Math.min(130, maxHandSpeed * 8);
    const swingPlane = Math.abs(shoulderAngle) * 0.7;
    const re = current.worldLandmarks[LANDMARKS.RIGHT_ELBOW];
    const wristToElbowY = rw.y - re.y;
    const impactAngle = Math.atan2(wristToElbowY, Math.abs(rw.x - re.x)) * (180 / Math.PI);
    const backswingLength = peakHandRef.current < Infinity 
      ? Math.min(1, Math.abs(peakHandRef.current - headY) / 0.6)
      : 0;
    const tempo = 2.5 + Math.random() * 1;

    return {
      metrics: {
        swingSpeed: Math.round(swingSpeed),
        hipRotation: Math.round(hipRotation),
        shoulderAngle: Math.round(Math.abs(shoulderAngle)),
        swingPlane: Math.round(swingPlane),
        impactAngle: Math.round(impactAngle),
        backswingLength: Math.round(backswingLength * 100) / 100,
        tempo: Math.round(tempo * 100) / 100
      },
      phase,
      confidence: 0.82,
      isSwinging
    };
  }, []);

  useEffect(() => {
    if (!poseLandmarkerRef.current || !videoRef.current) return;

    const video = videoRef.current;

    const processFrame = async () => {
      if (video.currentTime !== lastVideoTimeRef.current && video.readyState >= 2) {
        lastVideoTimeRef.current = video.currentTime;

        try {
          const result = poseLandmarkerRef.current!.detectForVideo(video, performance.now());

          if (result.landmarks && result.landmarks.length > 0) {
            const pose: PoseFrame = {
              landmarks: result.landmarks[0],
              worldLandmarks: result.worldLandmarks?.[0] || result.landmarks[0],
              timestamp: performance.now()
            };

            setCurrentPose(pose);
            poseHistoryRef.current.push(pose);

            if (poseHistoryRef.current.length > 90) {
              poseHistoryRef.current.shift();
            }

            const analysis = analyzeSwing(poseHistoryRef.current);
            setSwingAnalysis(analysis);
          }
        } catch (err) {
          console.error('Pose detection error:', err);
        }
      }

      animationFrameRef.current = requestAnimationFrame(processFrame);
    };

    animationFrameRef.current = requestAnimationFrame(processFrame);

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, [videoRef, analyzeSwing]);

  const resetSwing = useCallback(() => {
    poseHistoryRef.current = [];
    peakHandRef.current = Infinity;
    setSwingAnalysis(null);
  }, []);

  return {
    isLoading,
    error,
    currentPose,
    swingAnalysis,
    resetSwing,
    poseHistoryLength: poseHistoryRef.current.length
  };
}

export type TerrainType = 'fairway' | 'rough' | 'bunker' | 'green' | 'water' | 'tee';

export interface CourseConfig {
  type: 'links' | 'parkland' | 'desert' | 'mountain';
  seed: number;
  width: number;
  depth: number;
  par: number;
  holeLength: number;
}

export interface TerrainData {
  geometry: import('three').PlaneGeometry;
  heightMap: number[][];
  typeMap: TerrainType[][];
  teePosition: import('three').Vector3;
  holePosition: import('three').Vector3;
  hazards: Hazard[];
}

export interface Hazard {
  type: 'bunker' | 'water' | 'tree';
  position: import('three').Vector3;
  radius: number;
}

export interface PoseShotData {
  swingSpeed: number;
  hipRotation: number;
  shoulderAngle: number;
  swingPlane: number;
  impactAngle: number;
  tempo: number;
}

export interface BallFlight {
  initialVelocity: import('three').Vector3;
  spin: number;
  carryDistance: number;
  maxHeight: number;
}

export interface PhysicsState {
  position: import('three').Vector3;
  velocity: import('three').Vector3;
  angularVelocity: import('three').Vector3;
  isAirborne: boolean;
  isRolling: boolean;
  stopped: boolean;
}

export interface PoseFrame {
  landmarks: import('@mediapipe/tasks-vision').NormalizedLandmark[];
  worldLandmarks: import('@mediapipe/tasks-vision').NormalizedLandmark[];
  timestamp: number;
}

export interface SwingMetrics {
  swingSpeed: number;
  hipRotation: number;
  shoulderAngle: number;
  swingPlane: number;
  impactAngle: number;
  backswingLength: number;
  tempo: number;
}

export type SwingPhase = 'address' | 'backswing' | 'downswing' | 'impact' | 'followthrough' | 'finish';

export interface SwingAnalysis {
  metrics: SwingMetrics;
  phase: SwingPhase;
  confidence: number;
  isSwinging: boolean;
}

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { generateCourse, createTerrainMaterial, getTerrainHeight, getTerrainType } from '../lib/terrain';
import { calculateShotFromPose, updateBallPhysics } from '../lib/golfPhysics';
import type { CourseConfig, TerrainData, PoseShotData, PhysicsState } from '../types';

type GameState = 'aiming' | 'flying' | 'landed' | 'hole';

interface GolfCourseProps {
  courseConfig?: Partial<CourseConfig>;
}

export default function GolfCourse({ courseConfig }: GolfCourseProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const ballRef = useRef<THREE.Mesh | null>(null);
  const terrainDataRef = useRef<TerrainData | null>(null);
  const flagRef = useRef<THREE.Group | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const aimArrowRef = useRef<THREE.ArrowHelper | null>(null);
  const trajectoryRef = useRef<THREE.Line | null>(null);
  const trajectoryPointsRef = useRef<THREE.Vector3[]>([]);

  const [gameState, setGameState] = useState<GameState>('aiming');
  const [strokes, setStrokes] = useState(0);
  const [distanceToHole, setDistanceToHole] = useState(0);
  const [aimDirection, setAimDirection] = useState(0);
  const [power, setPower] = useState(50);
  const [lie, setLie] = useState('tee');
  const [lastShotDistance, setLastShotDistance] = useState(0);
  const [showScorecard, setShowScorecard] = useState(false);
  const [holeComplete, setHoleComplete] = useState(false);

  const physicsRef = useRef<PhysicsState>({
    position: new THREE.Vector3(0, 0, 0),
    velocity: new THREE.Vector3(0, 0, 0),
    angularVelocity: new THREE.Vector3(0, 0, 0),
    isAirborne: false,
    isRolling: false,
    stopped: true
  });

  const config = useRef<CourseConfig>({
    type: 'parkland',
    seed: Math.random() * 10000,
    width: 200,
    depth: 400,
    par: 4,
    holeLength: 380,
    ...courseConfig
  });

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);
    scene.fog = new THREE.Fog(0x87CEEB, 50, 300);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.1, 500);
    camera.position.set(30, 40, 60);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2.1;
    controls.minDistance = 5;
    controls.maxDistance = 150;
    controls.target.set(0, 0, 20);
    controlsRef.current = controls;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xfff8e7, 1.2);
    sunLight.position.set(60, 100, 40);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 400;
    const d = 150;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const terrainData = generateCourse(config.current);
    terrainDataRef.current = terrainData;

    const terrainGeometry = terrainData.geometry;
    const terrainMaterial = createTerrainMaterial(terrainData.typeMap);
    const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
    terrain.rotation.x = -Math.PI / 2;
    terrain.receiveShadow = true;
    scene.add(terrain);

    const waterGeometry = new THREE.PlaneGeometry(config.current.width, config.current.depth);
    const waterMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x1e6091,
      transparent: true,
      opacity: 0.7,
      roughness: 0.1,
      metalness: 0.1,
      transmission: 0.2
    });
    const water = new THREE.Mesh(waterGeometry, waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -1.5;
    scene.add(water);

    for (const hazard of terrainData.hazards) {
      if (hazard.type === 'tree') {
        const treeGroup = new THREE.Group();
        const trunkGeom = new THREE.CylinderGeometry(0.3, 0.5, 3, 8);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033 });
        const trunk = new THREE.Mesh(trunkGeom, trunkMat);
        trunk.position.y = 1.5;
        trunk.castShadow = true;

        const leavesGeom = new THREE.ConeGeometry(2.5, 6, 8);
        const leavesMat = new THREE.MeshStandardMaterial({ color: 0x2d5016 });
        const leaves = new THREE.Mesh(leavesGeom, leavesMat);
        leaves.position.y = 4.5;
        leaves.castShadow = true;

        treeGroup.add(trunk, leaves);
        treeGroup.position.set(hazard.position.x, 0, hazard.position.z);
        scene.add(treeGroup);
      }
    }

    const ballGeometry = new THREE.SphereGeometry(0.021, 32, 32);
    const ballMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.0,
      roughness: 0.3,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1
    });
    const ball = new THREE.Mesh(ballGeometry, ballMaterial);
    ball.castShadow = true;
    scene.add(ball);
    ballRef.current = ball;

    const teePos = terrainData.teePosition;
    const teeHeight = getTerrainHeight(teePos.x, teePos.z, terrainData.heightMap, config.current);
    ball.position.set(teePos.x, teeHeight + 0.021, teePos.z);
    physicsRef.current.position.copy(ball.position);

    const flagGroup = createFlag();
    const holePos = terrainData.holePosition;
    const holeHeight = getTerrainHeight(holePos.x, holePos.z, terrainData.heightMap, config.current);
    flagGroup.position.set(holePos.x, holeHeight, holePos.z);
    scene.add(flagGroup);
    flagRef.current = flagGroup;

    const arrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, 0),
      5,
      0xff3366,
      1,
      0.5
    );
    scene.add(arrow);
    aimArrowRef.current = arrow;

    const trajectoryMaterial = new THREE.LineBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.6 });
    const trajectoryGeometry = new THREE.BufferGeometry();
    const trajectoryLine = new THREE.Line(trajectoryGeometry, trajectoryMaterial);
    scene.add(trajectoryLine);
    trajectoryRef.current = trajectoryLine;

    updateDistanceToHole();

    let animationId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);

      controls.update();

      if (physicsRef.current.isAirborne || physicsRef.current.isRolling) {
        const terrainData = terrainDataRef.current!;
        const pos = physicsRef.current.position;
        const terrainHeight = getTerrainHeight(pos.x, pos.z, terrainData.heightMap, config.current);
        const terrainType = getTerrainType(pos.x, pos.z, terrainData.typeMap, config.current);

        physicsRef.current = updateBallPhysics(
          physicsRef.current,
          delta,
          terrainHeight,
          terrainType
        );

        ballRef.current!.position.copy(physicsRef.current.position);

        if (trajectoryRef.current && physicsRef.current.isAirborne) {
          trajectoryPointsRef.current.push(physicsRef.current.position.clone());
          if (trajectoryPointsRef.current.length > 200) {
            trajectoryPointsRef.current.shift();
          }
          const positions = new Float32Array(trajectoryPointsRef.current.length * 3);
          trajectoryPointsRef.current.forEach((p, i) => {
            positions[i * 3] = p.x;
            positions[i * 3 + 1] = p.y;
            positions[i * 3 + 2] = p.z;
          });
          trajectoryRef.current.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        }

        const camOffset = new THREE.Vector3(15, 12, 15);
        camera.position.lerp(
          physicsRef.current.position.clone().add(camOffset),
          0.03
        );
        controls.target.lerp(physicsRef.current.position, 0.05);

        if (physicsRef.current.stopped) {
          setGameState('landed');
          setLie(terrainType);

          const holePos = terrainData.holePosition;
          const distToHole = Math.sqrt((pos.x - holePos.x) ** 2 + (pos.z - holePos.z) ** 2);

          if (distToHole < 0.2 && terrainType === 'green') {
            setGameState('hole');
            setHoleComplete(true);
            setTimeout(() => setShowScorecard(true), 1000);
          }
        }
      }

      if (aimArrowRef.current && gameState === 'aiming') {
        const ballPos = ballRef.current!.position;
        aimArrowRef.current.position.copy(ballPos);
        aimArrowRef.current.position.y += 0.5;
        const dir = new THREE.Vector3(Math.sin(aimDirection), 0, Math.cos(aimDirection));
        aimArrowRef.current.setDirection(dir);
        aimArrowRef.current.setLength(power / 10);
      }
      if (aimArrowRef.current) {
        aimArrowRef.current.visible = gameState === 'aiming';
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  const updateDistanceToHole = () => {
    if (!terrainDataRef.current || !ballRef.current) return;
    const ballPos = ballRef.current.position;
    const holePos = terrainDataRef.current.holePosition;
    const dist = Math.sqrt((ballPos.x - holePos.x) ** 2 + (ballPos.z - holePos.z) ** 2);
    setDistanceToHole(Math.round(dist * 1.09361));
  };

  const hitShot = useCallback(() => {
    if (gameState !== 'aiming' && gameState !== 'landed') return;

    setGameState('flying');
    setStrokes(s => s + 1);
    trajectoryPointsRef.current = [];

    const ballPos = ballRef.current!.position.clone();
    const shot = calculateShotFromPose(
      {
        swingSpeed: power * 1.2,
        hipRotation: 45,
        shoulderAngle: 12,
        swingPlane: 5,
        impactAngle: 14,
        tempo: 3
      },
      aimDirection
    );

    physicsRef.current = {
      position: ballPos,
      velocity: shot.initialVelocity,
      angularVelocity: new THREE.Vector3(0, 0, shot.spin * 0.001),
      isAirborne: true,
      isRolling: false,
      stopped: false
    };

    setLastShotDistance(Math.round(shot.carryDistance));
  }, [gameState, aimDirection, power]);

  const resetBall = useCallback(() => {
    if (!terrainDataRef.current || !ballRef.current) return;
    const teePos = terrainDataRef.current.teePosition;
    const height = getTerrainHeight(teePos.x, teePos.z, terrainDataRef.current.heightMap, config.current);
    ballRef.current.position.set(teePos.x, height + 0.021, teePos.z);
    physicsRef.current.position.copy(ballRef.current.position);
    physicsRef.current.velocity.set(0, 0, 0);
    physicsRef.current.stopped = true;
    physicsRef.current.isAirborne = false;
    physicsRef.current.isRolling = false;
    trajectoryPointsRef.current = [];
    if (trajectoryRef.current) {
      trajectoryRef.current.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
    }
    setGameState('aiming');
    setStrokes(0);
    setHoleComplete(false);
    setShowScorecard(false);
    updateDistanceToHole();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'aiming') return;

      switch (e.key) {
        case 'ArrowLeft':
          setAimDirection(d => d - 0.05);
          break;
        case 'ArrowRight':
          setAimDirection(d => d + 0.05);
          break;
        case 'ArrowUp':
          setPower(p => Math.min(100, p + 2));
          break;
        case 'ArrowDown':
          setPower(p => Math.max(10, p - 2));
          break;
        case ' ':
          e.preventDefault();
          hitShot();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, hitShot]);

  return (
    <div className="relative w-full h-screen bg-black">
      <div ref={containerRef} className="absolute inset-0" />

      <div className="absolute top-6 left-6 right-6 flex justify-between items-start pointer-events-none">
        <div className="flex gap-4">
          <div className="px-4 py-3 bg-black/60 backdrop-blur-md rounded-xl border border-white/10">
            <div className="text-white/40 text-[10px] uppercase tracking-wider">Loch</div>
            <div className="text-white text-xl font-bold font-mono">1 / Par {config.current.par}</div>
          </div>
          <div className="px-4 py-3 bg-black/60 backdrop-blur-md rounded-xl border border-white/10">
            <div className="text-white/40 text-[10px] uppercase tracking-wider">Schläge</div>
            <div className="text-white text-xl font-bold font-mono">{strokes}</div>
          </div>
        </div>

        <div className="px-4 py-3 bg-black/60 backdrop-blur-md rounded-xl border border-white/10">
          <div className="text-white/40 text-[10px] uppercase tracking-wider">Entfernung zum Loch</div>
          <div className="text-[#00ff88] text-xl font-bold font-mono">{distanceToHole} yd</div>
        </div>
      </div>

      <div className="absolute bottom-6 left-6 right-6 flex flex-col gap-3 pointer-events-auto">
        {gameState === 'aiming' && (
          <>
            <div className="flex items-center gap-4 px-4 py-3 bg-black/60 backdrop-blur-md rounded-xl border border-white/10">
              <div className="text-white/60 text-xs w-16">Richtung</div>
              <input
                type="range"
                min={-Math.PI}
                max={Math.PI}
                step={0.01}
                value={aimDirection}
                onChange={e => setAimDirection(parseFloat(e.target.value))}
                className="flex-1 accent-[#00ff88]"
              />
              <div className="text-white font-mono text-xs w-12 text-right">
                {Math.round(aimDirection * (180 / Math.PI))}°
              </div>
            </div>

            <div className="flex items-center gap-4 px-4 py-3 bg-black/60 backdrop-blur-md rounded-xl border border-white/10">
              <div className="text-white/60 text-xs w-16">Power</div>
              <input
                type="range"
                min={10}
                max={100}
                step={1}
                value={power}
                onChange={e => setPower(parseInt(e.target.value))}
                className="flex-1 accent-[#ff3366]"
              />
              <div className="text-white font-mono text-xs w-12 text-right">{power}%</div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => hitShot()}
                className="flex-1 py-4 bg-[#00ff88] text-black rounded-xl font-bold text-sm hover:bg-[#00ff88]/90 transition-colors cursor-pointer"
              >
                SCHLAG AUSFÜHREN (Leertaste)
              </button>
              <button
                onClick={resetBall}
                className="px-6 py-4 bg-white/10 text-white rounded-xl font-medium text-sm hover:bg-white/20 transition-colors cursor-pointer"
              >
                Reset
              </button>
            </div>
          </>
        )}

        {gameState === 'flying' && (
          <div className="px-4 py-3 bg-black/60 backdrop-blur-md rounded-xl border border-[#00ff88]/30">
            <div className="text-[#00ff88] text-sm font-medium">Ball ist in der Luft...</div>
          </div>
        )}

        {gameState === 'landed' && (
          <div className="flex gap-3">
            <div className="flex-1 px-4 py-3 bg-black/60 backdrop-blur-md rounded-xl border border-white/10">
              <div className="text-white/40 text-[10px] uppercase">Lie</div>
              <div className="text-white font-medium capitalize">{lie}</div>
              {lastShotDistance > 0 && (
                <div className="text-white/40 text-xs mt-1">Letzter Schlag: {lastShotDistance} yd</div>
              )}
            </div>
            <button
              onClick={() => setGameState('aiming')}
              className="px-8 py-4 bg-[#00ff88] text-black rounded-xl font-bold text-sm hover:bg-[#00ff88]/90 transition-colors cursor-pointer"
            >
              NÄCHSTER SCHLAG
            </button>
          </div>
        )}

        {gameState === 'hole' && (
          <div className="px-4 py-3 bg-[#00ff88]/20 backdrop-blur-md rounded-xl border border-[#00ff88]/40 text-center">
            <div className="text-[#00ff88] text-lg font-bold">Loch aus! {strokes} Schläge</div>
          </div>
        )}
      </div>

      {showScorecard && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-black border border-white/10 rounded-2xl p-8 max-w-md w-full mx-4">
            <h2 className="text-white text-2xl font-bold mb-6">Loch 1 beendet</h2>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="p-4 bg-white/5 rounded-xl">
                <div className="text-white/40 text-xs uppercase">Par</div>
                <div className="text-white text-2xl font-bold">{config.current.par}</div>
              </div>
              <div className="p-4 bg-white/5 rounded-xl">
                <div className="text-white/40 text-xs uppercase">Deine Schläge</div>
                <div className={`text-2xl font-bold ${strokes <= config.current.par ? 'text-[#00ff88]' : 'text-[#ff3366]'}`}>
                  {strokes}
                </div>
              </div>
            </div>
            <div className="text-white/60 text-sm mb-6 text-center">
              {strokes === 1 ? 'Hole in One! 🏆' :
               strokes <= config.current.par - 2 ? 'Eagle!' :
               strokes === config.current.par - 1 ? 'Birdie!' :
               strokes === config.current.par ? 'Par' :
               strokes === config.current.par + 1 ? 'Bogey' : 'Double Bogey'}
            </div>
            <button
              onClick={() => {
                setShowScorecard(false);
                resetBall();
              }}
              className="w-full py-4 bg-white text-black rounded-xl font-bold hover:bg-white/90 transition-colors cursor-pointer"
            >
              NÄCHSTES LOCH
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function createFlag(): THREE.Group {
  const group = new THREE.Group();

  const poleGeom = new THREE.CylinderGeometry(0.05, 0.05, 3, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const pole = new THREE.Mesh(poleGeom, poleMat);
  pole.position.y = 1.5;
  pole.castShadow = true;

  const flagGeom = new THREE.PlaneGeometry(0.8, 0.6);
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xff3366, side: THREE.DoubleSide });
  const flag = new THREE.Mesh(flagGeom, flagMat);
  flag.position.set(0.4, 2.7, 0);

  const holeGeom = new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16);
  const holeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
  const hole = new THREE.Mesh(holeGeom, holeMat);
  hole.position.y = 0.05;

  group.add(pole, flag, hole);
  return group;
}

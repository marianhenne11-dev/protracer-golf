import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import type { TerrainType, CourseConfig, TerrainData, Hazard } from '../types';

export function generateCourse(config: CourseConfig): TerrainData {
  const noise2D = createNoise2D(() => config.seed);
  const segments = 128;
  const geometry = new THREE.PlaneGeometry(config.width, config.depth, segments, segments);
  const positions = geometry.attributes.position.array as Float32Array;

  const heightMap: number[][] = Array(segments + 1).fill(null).map(() => Array(segments + 1).fill(0));
  const typeMap: TerrainType[][] = Array(segments + 1).fill(null).map(() => Array(segments + 1).fill('rough'));

  const fairwayPath = (z: number) => Math.sin(z * 0.015) * config.width * 0.15;
  const holeZ = config.depth * 0.4;
  const holeX = fairwayPath(holeZ);

  const teePosition = new THREE.Vector3(fairwayPath(-config.depth * 0.4), 0, -config.depth * 0.4);
  const holePosition = new THREE.Vector3(holeX, 0, holeZ);

  const hazards: Hazard[] = [];

  const bunkerCount = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < bunkerCount; i++) {
    const bz = -config.depth * 0.3 + (Math.random() * config.depth * 0.6);
    const bx = fairwayPath(bz) + (Math.random() > 0.5 ? 1 : -1) * (12 + Math.random() * 8);
    hazards.push({
      type: 'bunker',
      position: new THREE.Vector3(bx, 0, bz),
      radius: 4 + Math.random() * 3
    });
  }

  if (config.type === 'links' || config.type === 'parkland') {
    const wz = config.depth * 0.1;
    const wx = fairwayPath(wz) + 20;
    hazards.push({
      type: 'water',
      position: new THREE.Vector3(wx, -1, wz),
      radius: 15 + Math.random() * 10
    });
  }

  if (config.type === 'parkland' || config.type === 'mountain') {
    for (let i = 0; i < 40; i++) {
      const tz = (Math.random() - 0.5) * config.depth * 0.9;
      const tx = (Math.random() - 0.5) * config.width * 0.9;
      const distToPath = Math.abs(tx - fairwayPath(tz));
      if (distToPath > 20) {
        hazards.push({
          type: 'tree',
          position: new THREE.Vector3(tx, 0, tz),
          radius: 2 + Math.random() * 3
        });
      }
    }
  }

  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= segments; j++) {
      const idx = (i * (segments + 1) + j) * 3;
      const x = positions[idx];
      const z = positions[idx + 2];

      let height = noise2D(x * 0.02, z * 0.02) * 4;
      height += noise2D(x * 0.1, z * 0.1) * 0.8;
      height += noise2D(x * 0.005, z * 0.005) * 8;

      if (config.type === 'desert') {
        height = Math.abs(height) * 1.5;
      } else if (config.type === 'mountain') {
        height *= 2.5;
      } else if (config.type === 'links') {
        height *= 0.6;
      }

      const pathX = fairwayPath(z);
      const distToPath = Math.abs(x - pathX);

      let type: TerrainType = 'rough';
      const distToTee = Math.sqrt((x - teePosition.x) ** 2 + (z - teePosition.z) ** 2);
      if (distToTee < 5) {
        type = 'tee';
        height *= 0.05;
      } else if (distToPath < 12) {
        type = 'fairway';
        height *= 0.08;
      } else if (distToPath < 18) {
        type = 'rough';
        height *= 0.4;
      } else {
        type = 'rough';
        height *= 0.9;
      }

      const distToHole = Math.sqrt((x - holeX) ** 2 + (z - holeZ) ** 2);
      if (distToHole < 10) {
        type = 'green';
        height = height * 0.02 + 0.05;
      }

      for (const hazard of hazards) {
        if (hazard.type === 'bunker') {
          const dist = Math.sqrt((x - hazard.position.x) ** 2 + (z - hazard.position.z) ** 2);
          if (dist < hazard.radius) {
            type = 'bunker';
            const depth = (1 - dist / hazard.radius) * 2;
            height = -1.5 + depth * 0.3;
          }
        }
      }

      for (const hazard of hazards) {
        if (hazard.type === 'water') {
          const dist = Math.sqrt((x - hazard.position.x) ** 2 + (z - hazard.position.z) ** 2);
          if (dist < hazard.radius) {
            type = 'water';
            height = -2;
          }
        }
      }

      positions[idx + 1] = height;
      heightMap[i][j] = height;
      typeMap[i][j] = type;
    }
  }

  geometry.computeVertexNormals();

  return { geometry, heightMap, typeMap, teePosition, holePosition, hazards };
}

export function createTerrainMaterial(typeMap: TerrainType[][]): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  const size = 512;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const colors: Record<TerrainType, string> = {
    fairway: '#4a7c59',
    rough: '#2d5016',
    bunker: '#d4c4a8',
    green: '#3d8b37',
    water: '#1e6091',
    tee: '#5a8f6a'
  };

  const imgData = ctx.createImageData(size, size);
  const scale = typeMap.length / size;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ty = Math.min(Math.floor(y * scale), typeMap.length - 1);
      const tx = Math.min(Math.floor(x * scale), typeMap[0].length - 1);
      const type = typeMap[ty][tx];
      const hex = colors[type];
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);

      const idx = (y * size + x) * 4;
      imgData.data[idx] = r;
      imgData.data[idx + 1] = g;
      imgData.data[idx + 2] = b;
      imgData.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;

  return new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.8,
    metalness: 0.0
  });
}

export function getTerrainHeight(
  x: number, 
  z: number, 
  heightMap: number[][], 
  config: CourseConfig
): number {
  const segments = heightMap.length - 1;
  const halfWidth = config.width / 2;
  const halfDepth = config.depth / 2;

  const u = (x + halfWidth) / config.width;
  const v = (z + halfDepth) / config.depth;

  const i = Math.floor(u * segments);
  const j = Math.floor(v * segments);

  if (i < 0 || i >= segments || j < 0 || j >= segments) return 0;

  return heightMap[j][i];
}

export function getTerrainType(
  x: number,
  z: number,
  typeMap: TerrainType[][],
  config: CourseConfig
): TerrainType {
  const segments = typeMap.length - 1;
  const halfWidth = config.width / 2;
  const halfDepth = config.depth / 2;

  const u = (x + halfWidth) / config.width;
  const v = (z + halfDepth) / config.depth;

  const i = Math.max(0, Math.min(Math.floor(u * segments), segments));
  const j = Math.max(0, Math.min(Math.floor(v * segments), segments));

  return typeMap[j][i];
}

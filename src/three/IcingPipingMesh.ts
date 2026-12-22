import * as THREE from 'three';
import type { IcingStroke } from '../types/game';
import { SPRINKLE_PALETTE } from '../data/catalog';

const SHARED_GEOMETRIES = new WeakSet<THREE.BufferGeometry>();

let sharedPearlGeo: THREE.SphereGeometry | null = null;
let sharedCapGeo: THREE.SphereGeometry | null = null;
let sharedSprinkleGeo: THREE.CapsuleGeometry | null = null;
let sharedChipGeo: THREE.LatheGeometry | null = null;

export function isSharedGeometry(geo: THREE.BufferGeometry): boolean {
  return SHARED_GEOMETRIES.has(geo);
}

function getSharedPearlGeo(): THREE.SphereGeometry {
  if (!sharedPearlGeo) {
    sharedPearlGeo = new THREE.SphereGeometry(1, 10, 10);
    SHARED_GEOMETRIES.add(sharedPearlGeo);
  }
  return sharedPearlGeo;
}

function getSharedCapGeo(): THREE.SphereGeometry {
  if (!sharedCapGeo) {
    sharedCapGeo = new THREE.SphereGeometry(1, 8, 8);
    SHARED_GEOMETRIES.add(sharedCapGeo);
  }
  return sharedCapGeo;
}

function getSharedSprinkleGeo(): THREE.CapsuleGeometry {
  if (!sharedSprinkleGeo) {
    // Oriented along Y by default; we'll rotate instances to lie tangent on the icing
    sharedSprinkleGeo = new THREE.CapsuleGeometry(0.24, 0.85, 3, 6);
    SHARED_GEOMETRIES.add(sharedSprinkleGeo);
  }
  return sharedSprinkleGeo;
}

function getSharedChipGeo(): THREE.LatheGeometry {
  if (!sharedChipGeo) {
    const pts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.56, 0.0),
      new THREE.Vector2(0.59, 0.14),
      new THREE.Vector2(0.5, 0.35),
      new THREE.Vector2(0.28, 0.62),
      new THREE.Vector2(0.1, 0.82),
      new THREE.Vector2(0.001, 0.9),
    ];
    sharedChipGeo = new THREE.LatheGeometry(pts, 14);
    SHARED_GEOMETRIES.add(sharedChipGeo);
  }
  return sharedChipGeo;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createPrng(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const UP = new THREE.Vector3(0, 1, 0);

function interpolateNormal(
  normals: [number, number, number][],
  t: number,
  out: THREE.Vector3
): THREE.Vector3 {
  if (normals.length === 0) return out.set(0, 1, 0);
  if (normals.length === 1) return out.set(...normals[0]).normalize();
  const scaled = Math.max(0, Math.min(normals.length - 1, t * (normals.length - 1)));
  const i0 = Math.floor(scaled);
  const i1 = Math.min(normals.length - 1, i0 + 1);
  const frac = scaled - i0;
  const n0 = normals[i0];
  const n1 = normals[i1];
  out.set(
    n0[0] + (n1[0] - n0[0]) * frac,
    n0[1] + (n1[1] - n0[1]) * frac,
    n0[2] + (n1[2] - n0[2]) * frac
  );
  if (out.lengthSq() < 1e-6) out.set(0, 1, 0);
  else out.normalize();
  return out;
}

export function createIcingStrokeMesh(stroke: IcingStroke): THREE.Group {
  const group = new THREE.Group();
  group.userData.strokeId = stroke.id;
  if (!stroke.points || stroke.points.length === 0) return group;

  const mat = new THREE.MeshStandardMaterial({
    color: stroke.color || '#fffaf5',
    roughness: 0.28,
    metalness: 0.04,
  });

  // Loose chocolate-chip scatter mode (no icing tube, chips sit directly on house surfaces)
  if (stroke.style === 'chips') {
    const rand = createPrng(hashSeed(stroke.id || 'chips'));
    const pts = stroke.points;
    const norms = stroke.normals;
    const isTap =
      pts.length <= 2 &&
      Math.hypot(
        pts[pts.length - 1][0] - pts[0][0],
        pts[pts.length - 1][1] - pts[0][1],
        pts[pts.length - 1][2] - pts[0][2]
      ) < 0.025;

    const chipScaleBase = Math.max(0.048, stroke.width * 0.92);
    const placements: Array<{ pos: THREE.Vector3; norm: THREE.Vector3; yaw: number; tilt: number; scale: number; colorIdx: number }> = [];

    const tmpNorm = new THREE.Vector3();
    const tmpTan = new THREE.Vector3();
    const tmpBit = new THREE.Vector3();
    const fallbackAxis = new THREE.Vector3();

    const addClusterAt = (center: [number, number, number], nArr: [number, number, number], count: number, spread: number) => {
      tmpNorm.set(...nArr);
      if (tmpNorm.lengthSq() < 1e-6) tmpNorm.set(0, 1, 0);
      else tmpNorm.normalize();

      fallbackAxis.set(Math.abs(tmpNorm.y) > 0.9 ? 1 : 0, Math.abs(tmpNorm.y) > 0.9 ? 0 : 1, 0);
      tmpTan.crossVectors(fallbackAxis, tmpNorm).normalize();
      tmpBit.crossVectors(tmpNorm, tmpTan).normalize();

      for (let k = 0; k < count; k++) {
        const ang = rand() * Math.PI * 2;
        const r = k === 0 && isTap ? rand() * spread * 0.25 : Math.sqrt(rand()) * spread;
        const ox = Math.cos(ang) * r;
        const oz = Math.sin(ang) * r;
        const pos = new THREE.Vector3(
          center[0] + tmpTan.x * ox + tmpBit.x * oz + tmpNorm.x * 0.004,
          center[1] + tmpTan.y * ox + tmpBit.y * oz + tmpNorm.y * 0.004,
          center[2] + tmpTan.z * ox + tmpBit.z * oz + tmpNorm.z * 0.004
        );
        placements.push({
          pos,
          norm: tmpNorm.clone(),
          yaw: rand() * Math.PI * 2,
          tilt: (rand() - 0.5) * 0.16,
          scale: chipScaleBase * (0.82 + rand() * 0.38),
          colorIdx: Math.floor(rand() * SPRINKLE_PALETTE.length),
        });
      }
    };

    if (isTap) {
      addClusterAt(pts[0], norms[0] || [0, 1, 0], 3, stroke.width * 1.4);
    } else {
      const maxPts = Math.min(pts.length, 150);
      for (let i = 0; i < maxPts; i++) {
        addClusterAt(pts[i], norms[i] || [0, 1, 0], 2, stroke.width * 1.45);
      }
    }

    if (placements.length === 0) return group;

    const isMulticolor = stroke.sprinkleColor === 'multicolor';
    const chipMat = new THREE.MeshStandardMaterial({
      color: isMulticolor ? '#ffffff' : stroke.color || '#4a2515',
      roughness: 0.24,
      metalness: 0.06,
    });

    const inst = new THREE.InstancedMesh(getSharedChipGeo(), chipMat, placements.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const qNorm = new THREE.Quaternion();
    const qLocal = new THREE.Quaternion();
    const eul = new THREE.Euler();
    const c = new THREE.Color();

    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      qNorm.setFromUnitVectors(UP, p.norm);
      eul.set(p.tilt, p.yaw, 0, 'YXZ');
      qLocal.setFromEuler(eul);
      dummy.position.copy(p.pos);
      dummy.quaternion.copy(qNorm).multiply(qLocal);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      if (isMulticolor) {
        c.set(SPRINKLE_PALETTE[p.colorIdx % SPRINKLE_PALETTE.length]);
        inst.setColorAt(i, c);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (isMulticolor && inst.instanceColor) {
      inst.instanceColor.needsUpdate = true;
    }
    group.add(inst);
    return group;
  }

  // Offset points slightly outward along surface normal so icing sits cleanly above surfaces
  const liftedPoints = stroke.points.map((pt, idx) => {
    const n = stroke.normals[idx] || [0, 1, 0];
    const offset = stroke.width * 0.42;
    return new THREE.Vector3(pt[0] + n[0] * offset, pt[1] + n[1] * offset, pt[2] + n[2] * offset);
  });

  if (stroke.style === 'pearls' || liftedPoints.length === 1) {
    const inst = new THREE.InstancedMesh(getSharedPearlGeo(), mat, liftedPoints.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    const dummy = new THREE.Object3D();
    const r = stroke.width * 0.65;
    for (let i = 0; i < liftedPoints.length; i++) {
      dummy.position.copy(liftedPoints[i]);
      dummy.scale.setScalar(r);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
    return group;
  }

  const curve = new THREE.CatmullRomCurve3(liftedPoints);
  const segments = Math.min(180, Math.max(12, liftedPoints.length * 3));
  const radius = stroke.style === 'ribbon' ? stroke.width * 0.62 : stroke.width * 0.5;
  const tubeGeo = new THREE.TubeGeometry(curve, segments, radius, 8, false);
  const tube = new THREE.Mesh(tubeGeo, mat);
  tube.castShadow = true;
  tube.receiveShadow = true;
  group.add(tube);

  // Rounded start & end caps (using shared unit sphere geometry)
  const capGeo = getSharedCapGeo();
  const startCap = new THREE.Mesh(capGeo, mat);
  startCap.position.copy(liftedPoints[0]);
  startCap.scale.setScalar(radius);
  group.add(startCap);

  const endCap = new THREE.Mesh(capGeo, mat);
  endCap.position.copy(liftedPoints[liftedPoints.length - 1]);
  endCap.scale.setScalar(radius);
  group.add(endCap);

  // Add 3D Instanced Sprinkles seated on the outer surface of the icing
  if (stroke.style === 'sprinkles') {
    const totalLen = Math.max(0.05, curve.getLength());
    const spacing = Math.max(0.028, stroke.width * 0.42);
    const sprinkleCount = Math.min(340, Math.max(4, Math.floor(totalLen / spacing)));
    const isMulticolor = !stroke.sprinkleColor || stroke.sprinkleColor === 'multicolor';

    const sprinkleMat = new THREE.MeshStandardMaterial({
      color: isMulticolor ? '#ffffff' : stroke.sprinkleColor,
      roughness: 0.18,
      metalness: 0.05,
    });

    const inst = new THREE.InstancedMesh(getSharedSprinkleGeo(), sprinkleMat, sprinkleCount);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;

    const rand = createPrng(hashSeed(stroke.id || 'sprinkles'));
    const dummy = new THREE.Object3D();
    const pos = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const norm = new THREE.Vector3();
    const side = new THREE.Vector3();
    const outDir = new THREE.Vector3();
    const basisX = new THREE.Vector3();
    const basisZ = new THREE.Vector3();
    const rotMat = new THREE.Matrix4();
    const qBase = new THREE.Quaternion();
    const qSpin = new THREE.Quaternion();
    const col = new THREE.Color();

    const sprinkleScale = Math.max(0.015, stroke.width * 0.34);

    for (let i = 0; i < sprinkleCount; i++) {
      const t = (i + 0.5) / sprinkleCount;
      curve.getPointAt(t, pos);
      curve.getTangentAt(t, tan).normalize();
      interpolateNormal(stroke.normals, t, norm);

      // Build frame around the icing tube so sprinkles sit on the outer visible arc (-70 deg to +70 deg around normal)
      side.crossVectors(tan, norm);
      if (side.lengthSq() < 1e-6) {
        side.set(1, 0, 0).cross(tan);
      }
      side.normalize();

      const arcAngle = (rand() - 0.5) * 2.15; // outer top hemisphere of icing
      outDir
        .copy(norm)
        .multiplyScalar(Math.cos(arcAngle))
        .addScaledVector(side, Math.sin(arcAngle))
        .normalize();

      // Seat sprinkle slightly embedded on top of the tube radius
      dummy.position.copy(pos).addScaledVector(outDir, radius * 0.94);

      // Lie capsule along tangent plane of the tube surface (capsule axis is local Y -> map to surface tangent)
      const yawOnTube = rand() * Math.PI * 2;
      basisX.crossVectors(outDir, tan).normalize();
      basisZ.crossVectors(outDir, basisX).normalize();
      // Right-handed basis (det = +1): basisX x basisZ === outDir
      rotMat.makeBasis(basisX, basisZ, outDir);
      qBase.setFromRotationMatrix(rotMat);
      qSpin.setFromAxisAngle(outDir, yawOnTube);
      dummy.quaternion.copy(qSpin).multiply(qBase);

      dummy.scale.set(sprinkleScale, sprinkleScale * (0.9 + rand() * 0.35), sprinkleScale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      if (isMulticolor) {
        const idx = Math.floor(rand() * SPRINKLE_PALETTE.length);
        col.set(SPRINKLE_PALETTE[idx]);
        inst.setColorAt(i, col);
      }
    }

    inst.instanceMatrix.needsUpdate = true;
    if (isMulticolor && inst.instanceColor) {
      inst.instanceColor.needsUpdate = true;
    }
    group.add(inst);
  }

  return group;
}

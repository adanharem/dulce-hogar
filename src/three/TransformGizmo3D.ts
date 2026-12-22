import * as THREE from 'three';

export type GizmoHandleType = 'spinY' | 'tiltXZ' | 'scale' | 'depth';

function makeHandleMat(color: string, opacity = 0.92) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthTest: false,
    depthWrite: false,
  });
}

function makeHitProxyMat() {
  return new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
  });
}

function tagHandle(obj: THREE.Object3D, handle: GizmoHandleType) {
  obj.renderOrder = 999;
  obj.userData.gizmoHandle = handle;
  obj.traverse((child) => {
    child.renderOrder = 999;
    child.userData.gizmoHandle = handle;
  });
}

/**
 * Builds a sleek, touch-friendly 3D transform gizmo attached around the selected decoration:
 * - Gold horizontal ring: drag left/right to spin (Y)
 * - Rose vertical arc: drag to tilt/lean freely (X/Z)
 * - Mint diamond above: drag up/down to scale size
 * - Sky-blue arrow along surface normal: drag to pull out or tuck into wall/roof
 */
export function createTransformGizmo(): THREE.Group {
  const gizmo = new THREE.Group();
  gizmo.renderOrder = 999;

  // 1. Gold Spin Ring (horizontal around base)
  const spinGroup = new THREE.Group();
  const spinRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.022, 10, 42),
    makeHandleMat('#fbbf24')
  );
  spinRing.rotation.x = Math.PI / 2;
  const spinHit = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.13, 8, 28),
    makeHitProxyMat()
  );
  spinHit.rotation.x = Math.PI / 2;
  spinGroup.add(spinRing, spinHit);
  tagHandle(spinGroup, 'spinY');
  gizmo.add(spinGroup);

  // 2. Rose Tilt Arc (vertical ring for pitch/roll)
  const tiltGroup = new THREE.Group();
  const tiltRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.018, 10, 36, Math.PI * 1.15),
    makeHandleMat('#fb7185')
  );
  tiltRing.rotation.z = -Math.PI * 0.075;
  const tiltHit = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.125, 8, 24, Math.PI * 1.15),
    makeHitProxyMat()
  );
  tiltHit.rotation.z = -Math.PI * 0.075;
  // Little grip bead on top-right of tilt arc
  const tiltBead = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 12, 12),
    makeHandleMat('#fb7185', 1)
  );
  tiltBead.position.set(0.28, 0.28, 0);
  tiltGroup.add(tiltRing, tiltHit, tiltBead);
  tagHandle(tiltGroup, 'tiltXZ');
  gizmo.add(tiltGroup);

  // 3. Mint Scale Handle (diamond orb floating above)
  const scaleGroup = new THREE.Group();
  scaleGroup.position.set(0, 0.72, 0);
  const scaleStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8),
    makeHandleMat('#34d399', 0.75)
  );
  scaleStem.position.y = -0.15;
  const scaleGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.088, 0),
    makeHandleMat('#34d399', 1)
  );
  const scaleHit = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    makeHitProxyMat()
  );
  scaleGroup.add(scaleStem, scaleGem, scaleHit);
  tagHandle(scaleGroup, 'scale');
  gizmo.add(scaleGroup);

  // 4. Sky-Blue Depth Arrow (pulls along surface normal)
  const depthGroup = new THREE.Group();
  depthGroup.position.set(0, 0.2, 0.6);
  const depthShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.22, 8),
    makeHandleMat('#38bdf8', 0.85)
  );
  depthShaft.rotation.x = Math.PI / 2;
  depthShaft.position.z = -0.11;
  const depthCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.068, 0.14, 12),
    makeHandleMat('#38bdf8', 1)
  );
  depthCone.rotation.x = Math.PI / 2;
  const depthHit = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 10, 10),
    makeHitProxyMat()
  );
  depthGroup.add(depthShaft, depthCone, depthHit);
  tagHandle(depthGroup, 'depth');
  gizmo.add(depthGroup);

  return gizmo;
}

import * as THREE from 'three';
import type { DoorStyleId, HouseConfig, RoofStyleId, WindowStyleId } from '../types/game';
import { DOUGH_FLAVORS } from '../data/catalog';
import {
  createCandyStripeTexture,
  createCookieTexture,
  createSignTexture,
  createWaffleTexture,
} from './proceduralTextures';

export interface BuiltHouseResult {
  group: THREE.Group;
  surfaces: THREE.Object3D[];
  smokePuffs: THREE.Mesh[];
  lightBulbs: THREE.Mesh[];
  interiorLight: THREE.PointLight;
}

function makeCookieMaterial(wallColor: string) {
  return new THREE.MeshStandardMaterial({
    map: createCookieTexture(wallColor, false),
    bumpMap: createCookieTexture(wallColor, true),
    bumpScale: 0.025,
    roughness: 0.78,
    metalness: 0.02,
  });
}

function makeRoofMaterial(roofStyle: RoofStyleId, roofColor: string) {
  if (roofStyle === 'waffle') {
    return new THREE.MeshStandardMaterial({
      map: createWaffleTexture(roofColor),
      bumpMap: createWaffleTexture('#808080'),
      bumpScale: 0.03,
      roughness: 0.65,
    });
  }
  if (roofStyle === 'chocolate') {
    return new THREE.MeshStandardMaterial({
      color: roofColor === '#9c2d38' ? '#4a2515' : roofColor,
      roughness: 0.22,
      metalness: 0.08,
    });
  }
  if (roofStyle === 'frosting') {
    return new THREE.MeshStandardMaterial({
      color: roofColor,
      roughness: 0.28,
      metalness: 0.03,
    });
  }
  return new THREE.MeshStandardMaterial({
    map: createCookieTexture(roofColor, false),
    bumpMap: createCookieTexture(roofColor, true),
    bumpScale: 0.02,
    roughness: 0.55,
  });
}

function createWindowGroup(
  style: WindowStyleId,
  glowColor: string,
  isNight: boolean
): THREE.Group {
  const g = new THREE.Group();
  const icingMat = new THREE.MeshStandardMaterial({ color: '#fff8f0', roughness: 0.32 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: isNight ? 1.15 : 0.28,
    roughness: 0.12,
    metalness: 0.1,
  });

  if (style === 'round') {
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 10, 24), icingMat);
    g.add(frame);
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), glassMat);
    pane.position.z = -0.01;
    g.add(pane);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.03), icingMat);
    barH.position.z = 0.01;
    g.add(barH);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.03), icingMat);
    barV.position.z = 0.01;
    g.add(barV);
  } else if (style === 'heart') {
    const s = 0.24;
    const shape = new THREE.Shape();
    shape.moveTo(0, s * 0.3);
    shape.bezierCurveTo(s * 0.05, s * 0.85, s * 0.95, s * 0.9, s * 0.95, s * 0.28);
    shape.bezierCurveTo(s * 0.95, -s * 0.22, s * 0.3, -s * 0.55, 0, -s * 0.88);
    shape.bezierCurveTo(-s * 0.3, -s * 0.55, -s * 0.95, -s * 0.22, -s * 0.95, s * 0.28);
    shape.bezierCurveTo(-s * 0.95, s * 0.9, -s * 0.05, s * 0.85, 0, s * 0.3);

    const frameGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      bevelSegments: 2,
    });
    const frame = new THREE.Mesh(frameGeo, icingMat);
    frame.scale.setScalar(1.12);
    frame.position.z = -0.02;
    g.add(frame);

    const glassGeo = new THREE.ShapeGeometry(shape);
    const pane = new THREE.Mesh(glassGeo, glassMat);
    pane.position.z = 0.035;
    g.add(pane);
  } else {
    // Arched or Stained
    const w = 0.38;
    const h = 0.48;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, -h / 2);
    shape.lineTo(w / 2, -h / 2);
    shape.lineTo(w / 2, h * 0.12);
    shape.absarc(0, h * 0.12, w / 2, 0, Math.PI, false);
    shape.closePath();

    const glass = new THREE.Mesh(new THREE.ShapeGeometry(shape), glassMat);
    glass.position.z = 0.01;
    g.add(glass);

    const borderMat =
      style === 'stained'
        ? new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.25, metalness: 0.4 })
        : icingMat;

    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.06, 0.08), borderMat);
    sill.position.set(0, -h / 2 - 0.02, 0.03);
    g.add(sill);

    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.045, h * 0.65, 0.05), borderMat);
    sideL.position.set(-w / 2, -h * 0.18, 0.02);
    g.add(sideL);
    const sideR = sideL.clone();
    sideR.position.x = w / 2;
    g.add(sideR);

    const arch = new THREE.Mesh(new THREE.TorusGeometry(w / 2, 0.026, 8, 18, Math.PI), borderMat);
    arch.position.set(0, h * 0.12, 0.02);
    g.add(arch);

    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.026, h * 0.92, 0.035), borderMat);
    crossV.position.set(0, 0, 0.02);
    g.add(crossV);

    const crossH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.026, 0.035), borderMat);
    crossH.position.set(0, 0.02, 0.02);
    g.add(crossH);
  }

  return g;
}

function createDoorGroup(style: DoorStyleId, trimColor: string, surfaces: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  const doorMat = new THREE.MeshStandardMaterial({
    color: style === 'heart' ? '#a62639' : '#633219',
    roughness: 0.55,
  });
  const icingMat = new THREE.MeshStandardMaterial({ color: '#fff9f2', roughness: 0.32 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.22, metalness: 0.5 });

  const w = 0.62;
  const h = 0.96;

  if (style === 'candycane') {
    const caneMat = new THREE.MeshStandardMaterial({
      map: createCandyStripeTexture('#e11d48'),
      roughness: 0.2,
    });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, h, 12), caneMat);
    postL.position.set(-w / 2 - 0.03, h / 2, 0.03);
    g.add(postL);
    const postR = postL.clone();
    postR.position.x = w / 2 + 0.03;
    g.add(postR);
    const topArch = new THREE.Mesh(new THREE.TorusGeometry(w / 2 + 0.03, 0.045, 10, 20, Math.PI), caneMat);
    topArch.position.set(0, h, 0.03);
    g.add(topArch);
  }

  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2, h * 0.72);
  shape.absarc(0, h * 0.72, w / 2, 0, Math.PI, false);
  shape.closePath();

  const doorGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 });
  const door = new THREE.Mesh(doorGeo, doorMat);
  door.castShadow = true;
  door.receiveShadow = true;
  door.userData.isSurface = true;
  surfaces.push(door);
  g.add(door);

  if (style === 'double') {
    const split = new THREE.Mesh(new THREE.BoxGeometry(0.025, h * 0.95, 0.065), icingMat);
    split.position.set(0, h * 0.48, 0.02);
    g.add(split);
    for (const kx of [-0.07, 0.07]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), goldMat);
      knob.position.set(kx, h * 0.46, 0.065);
      g.add(knob);
    }
  } else {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), goldMat);
    knob.position.set(w * 0.28, h * 0.46, 0.065);
    g.add(knob);
  }

  if (style === 'heart') {
    const s = 0.14;
    const hShape = new THREE.Shape();
    hShape.moveTo(0, s * 0.3);
    hShape.bezierCurveTo(s * 0.05, s * 0.85, s * 0.9, s * 0.9, s * 0.9, s * 0.28);
    hShape.bezierCurveTo(s * 0.9, -s * 0.22, s * 0.3, -s * 0.55, 0, -s * 0.85);
    hShape.bezierCurveTo(-s * 0.3, -s * 0.55, -s * 0.9, -s * 0.22, -s * 0.9, s * 0.28);
    hShape.bezierCurveTo(-s * 0.9, s * 0.9, -s * 0.05, s * 0.85, 0, s * 0.3);
    const heart = new THREE.Mesh(
      new THREE.ExtrudeGeometry(hShape, { depth: 0.02, bevelEnabled: false }),
      icingMat
    );
    heart.position.set(0, h * 0.65, 0.055);
    g.add(heart);
  }

  if (style !== 'candycane') {
    const frameMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.45 });
    const step = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.06, 0.22), icingMat);
    step.position.set(0, 0.03, 0.09);
    g.add(step);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(w / 2 + 0.02, 0.03, 8, 18, Math.PI), frameMat);
    arch.position.set(0, h * 0.72, 0.03);
    g.add(arch);
  }

  return g;
}

function addRoofSurfaceDetails(
  parent: THREE.Group,
  surfaces: THREE.Object3D[],
  W: number,
  D: number,
  H: number,
  R: number,
  overhangX: number,
  overhangZ: number,
  config: HouseConfig,
  lightBulbs: THREE.Mesh[]
) {
  const halfW = W / 2;
  const slopeAngle = Math.atan2(R, halfW);
  const slopeBaseLen = Math.sqrt(halfW * halfW + R * R);
  const slabLen = slopeBaseLen + overhangX;
  const slabDepth = D + overhangZ * 2;
  const slabThickness = 0.12;

  const roofMat = makeRoofMaterial(config.roofStyle, config.roofColor);
  const snowMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.42 });
  const candyPalette = ['#ef4444', '#22c55e', '#fbbf24', '#ec4899', '#38bdf8', '#ffffff'];

  for (const side of [-1, 1]) {
    const roofGroup = new THREE.Group();
    // Ridge at (0, H + R, 0). Slab goes outward along slope by slabLen / 2
    const dirX = side * Math.cos(slopeAngle);
    const dirY = -Math.sin(slopeAngle);
    const cx = dirX * (slabLen / 2 - 0.02);
    const cy = H + R + dirY * (slabLen / 2 - 0.02) + slabThickness * 0.35;

    roofGroup.position.set(cx, cy, 0);
    roofGroup.rotation.z = -side * slopeAngle;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(slabLen, slabThickness, slabDepth), roofMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    slab.userData.isSurface = true;
    roofGroup.add(slab);
    surfaces.push(slab);

    // Roof texture toppings (shingles / candy scales / chocolate drips)
    if (config.roofStyle === 'shingles' || config.roofStyle === 'candyscales') {
      const rows = 4;
      const cols = Math.max(5, Math.round(slabDepth / 0.34));
      const discGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.035, 14);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lx = -slabLen / 2 + 0.22 + (r / Math.max(1, rows - 1)) * (slabLen - 0.42);
          const lz = -slabDepth / 2 + 0.25 + (c / Math.max(1, cols - 1)) * (slabDepth - 0.5) + (r % 2 === 0 ? 0.06 : -0.06);
          const mat =
            config.roofStyle === 'candyscales'
              ? new THREE.MeshStandardMaterial({
                color: candyPalette[(r + c) % candyPalette.length],
                roughness: 0.18,
              })
              : roofMat;
          const tile = new THREE.Mesh(discGeo, mat);
          tile.position.set(lx, slabThickness / 2 + 0.015, lz);
          tile.receiveShadow = true;
          tile.userData.isSurface = true;
          roofGroup.add(tile);
          surfaces.push(tile);
        }
      }
    }

    // Snow on roof
    if (config.snowLevel !== 'none') {
      const snowOpacity = config.snowLevel === 'light' ? 0.65 : 1;
      const sMat =
        snowOpacity < 1
          ? new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, transparent: true, opacity: 0.72 })
          : snowMat;
      const snowThick = config.snowLevel === 'light' ? 0.035 : 0.08;
      const snowSheet = new THREE.Mesh(
        new THREE.BoxGeometry(slabLen * 0.96, snowThick, slabDepth * 0.97),
        sMat
      );
      snowSheet.position.y = slabThickness / 2 + snowThick / 2 - 0.005;
      snowSheet.receiveShadow = true;
      snowSheet.userData.isSurface = true;
      roofGroup.add(snowSheet);
      surfaces.push(snowSheet);

      // Eave icing scallops + icicles
      if (config.snowLevel === 'cozy' || config.snowLevel === 'icicles') {
        const edgeX = side > 0 ? slabLen / 2 : -slabLen / 2;
        const count = Math.max(6, Math.round(slabDepth / 0.34));
        for (let i = 0; i < count; i++) {
          const z = -slabDepth / 2 + 0.16 + (i / (count - 1)) * (slabDepth - 0.32);
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), snowMat);
          puff.position.set(edgeX, 0.02, z);
          roofGroup.add(puff);

          if (config.snowLevel === 'icicles' && i % 2 === 0) {
            const icicleH = 0.18 + (i % 3) * 0.07;
            const icicle = new THREE.Mesh(
              new THREE.ConeGeometry(0.042, icicleH, 7),
              new THREE.MeshStandardMaterial({
                color: '#e0f2fe',
                roughness: 0.1,
                transparent: true,
                opacity: 0.88,
              })
            );
            icicle.rotation.x = Math.PI;
            icicle.rotation.z = side * slopeAngle;
            icicle.position.set(edgeX, -icicleH * 0.45, z);
            roofGroup.add(icicle);
          }
        }
      }
    }

    // Roof Fairy Lights along the outer eave
    if (config.hasRoofLights) {
      const edgeX = side > 0 ? slabLen / 2 + 0.02 : -slabLen / 2 - 0.02;
      const bulbCount = 9;
      const colors =
        config.roofLightsColorMode === 'warm'
          ? ['#fde68a', '#fbbf24']
          : config.roofLightsColorMode === 'rose'
            ? ['#fda4af', '#f43f5e', '#fbcfe8']
            : ['#ef4444', '#22c55e', '#fbbf24', '#38bdf8', '#ec4899'];

      for (let i = 0; i < bulbCount; i++) {
        const z = -slabDepth / 2 + 0.18 + (i / (bulbCount - 1)) * (slabDepth - 0.36);
        const col = colors[i % colors.length];
        const bulbMat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: config.lightingMode === 'night' ? 1.5 : 0.45,
          roughness: 0.15,
        });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), bulbMat);
        bulb.position.set(edgeX, -0.05, z);
        bulb.userData.phase = i * 0.7 + (side > 0 ? 0 : 1.5);
        roofGroup.add(bulb);
        lightBulbs.push(bulb);
      }
    }

    parent.add(roofGroup);
  }

  // Ridge frosting beam
  const ridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, slabDepth + 0.04, 12),
    snowMat
  );
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, H + R + 0.06, 0);
  ridge.userData.isSurface = true;
  parent.add(ridge);
  surfaces.push(ridge);
}

function buildYardBase(config: HouseConfig, surfaces: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  const radius = 3.9;

  if (config.yardBase === 'porcelain') {
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.92, 0.24, 48),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.18, metalness: 0.06 })
    );
    plate.position.y = -0.12;
    plate.receiveShadow = true;
    plate.userData.isSurface = true;
    g.add(plate);
    surfaces.push(plate);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.08, 12, 48),
      new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.25, metalness: 0.55 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.01;
    g.add(rim);
  } else if (config.yardBase === 'woodlog') {
    const bark = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.03, 0.34, 36),
      new THREE.MeshStandardMaterial({ color: '#4c2c17', roughness: 0.92 })
    );
    bark.position.y = -0.18;
    bark.receiveShadow = true;
    g.add(bark);

    const topWood = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.95, radius * 0.95, 0.05, 36),
      new THREE.MeshStandardMaterial({ color: '#b78552', roughness: 0.75 })
    );
    topWood.position.y = -0.025;
    topWood.receiveShadow = true;
    topWood.userData.isSurface = true;
    g.add(topWood);
    surfaces.push(topWood);
  } else if (config.yardBase === 'cookie') {
    const cookieDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.22, 48),
      makeCookieMaterial('#c27a3e')
    );
    cookieDisc.position.y = -0.11;
    cookieDisc.receiveShadow = true;
    cookieDisc.userData.isSurface = true;
    g.add(cookieDisc);
    surfaces.push(cookieDisc);

    const frostingEdge = new THREE.Mesh(
      new THREE.TorusGeometry(radius - 0.08, 0.11, 10, 48),
      new THREE.MeshStandardMaterial({ color: '#fff8f0', roughness: 0.35 })
    );
    frostingEdge.rotation.x = Math.PI / 2;
    frostingEdge.position.y = 0.02;
    g.add(frostingEdge);
  } else {
    // Cozy snow mound
    const snowGround = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.08, 0.32, 48),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.68 })
    );
    snowGround.position.y = -0.16;
    snowGround.receiveShadow = true;
    snowGround.userData.isSurface = true;
    g.add(snowGround);
    surfaces.push(snowGround);
  }

  // Stepping stone candy path in front of door
  const pathMat = new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.3 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#fff8f0', roughness: 0.35 });
  for (let i = 0; i < 4; i++) {
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 0.04, 16),
      i % 2 === 0 ? pathMat : whiteMat
    );
    stone.position.set(i % 2 === 0 ? -0.1 : 0.1, 0.02, 1.55 + i * 0.45);
    stone.receiveShadow = true;
    stone.userData.isSurface = true;
    g.add(stone);
    surfaces.push(stone);
  }

  return g;
}

export function buildGingerbreadHouse(config: HouseConfig): BuiltHouseResult {
  const group = new THREE.Group();
  const surfaces: THREE.Object3D[] = [];
  const smokePuffs: THREE.Mesh[] = [];
  const lightBulbs: THREE.Mesh[] = [];

  const flavor = DOUGH_FLAVORS.find((f) => f.id === config.doughFlavor) || DOUGH_FLAVORS[0];
  const cookieMat = makeCookieMaterial(flavor.wallColor);
  const icingMat = new THREE.MeshStandardMaterial({ color: '#fffaf5', roughness: 0.32 });
  const isNight = config.lightingMode === 'night';

  // Yard base
  group.add(buildYardBase(config, surfaces));

  // Style-dependent dimensions
  let W = 2.4;
  let D = 2.1;
  let H = 1.45;
  let R = 1.15;
  let overhangX = 0.42;
  let overhangZ = 0.28;

  if (config.houseStyle === 'alpine') {
    W = 2.3;
    D = 2.2;
    H = 1.05;
    R = 1.75;
    overhangX = 0.52;
  } else if (config.houseStyle === 'manor') {
    W = 3.0;
    D = 2.25;
    H = 1.6;
    R = 1.25;
  } else if (config.houseStyle === 'tower') {
    W = 2.25;
    D = 2.05;
    H = 1.45;
    R = 1.1;
  } else if (config.houseStyle === 'sweetheart') {
    W = 2.45;
    D = 2.15;
    H = 1.48;
    R = 1.2;
  } else if (config.houseStyle === 'woodland') {
    W = 2.35;
    D = 2.0;
    H = 1.45;
    R = 1.15;
    overhangZ = 0.65; // covered porch overhang
  }

  // Main body box
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), cookieMat);
  body.position.y = H / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData.isSurface = true;
  group.add(body);
  surfaces.push(body);

  // Front & back gable triangles
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-W / 2, 0);
  gableShape.lineTo(W / 2, 0);
  gableShape.lineTo(0, R);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: D,
    bevelEnabled: false,
  });
  gableGeo.translate(0, H, -D / 2);
  const gable = new THREE.Mesh(gableGeo, cookieMat);
  gable.castShadow = true;
  gable.receiveShadow = true;
  gable.userData.isSurface = true;
  group.add(gable);
  surfaces.push(gable);

  // Corner royal icing pillars + scalloped gable piping trim
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, H, 10), icingMat);
      pillar.position.set(sx * (W / 2), H / 2, sz * (D / 2));
      pillar.castShadow = true;
      group.add(pillar);
    }
  }

  // Artisanal scalloped icing beads along front & back gable rooflines
  const beadGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const beadsPerSlope = 8;
  for (const sz of [-1, 1]) {
    const zPos = sz * (D / 2 + 0.025);
    for (const side of [-1, 1]) {
      for (let i = 0; i <= beadsPerSlope; i++) {
        const t = i / beadsPerSlope;
        const bx = side * (W / 2) * (1 - t);
        const by = H + R * t;
        const bead = new THREE.Mesh(beadGeo, icingMat);
        bead.position.set(bx, by, zPos);
        group.add(bead);
      }
    }
  }

  // Roof slopes + snow + fairy lights
  addRoofSurfaceDetails(group, surfaces, W, D, H, R, overhangX, overhangZ, config, lightBulbs);

  // Front Door + Cozy Welcome Mat
  const door = createDoorGroup(config.doorStyle, flavor.trimColor, surfaces);
  door.position.set(0, 0, D / 2 + 0.01);
  group.add(door);

  const welcomeMat = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.03, 0.34),
    new THREE.MeshStandardMaterial({ color: '#9f1239', roughness: 0.75 })
  );
  welcomeMat.position.set(0, 0.015, D / 2 + 0.3);
  welcomeMat.receiveShadow = true;
  welcomeMat.userData.isSurface = true;
  group.add(welcomeMat);
  surfaces.push(welcomeMat);

  // Couple Signboard above the door or on porch
  if (config.coupleSignText && config.coupleSignText.trim().length > 0) {
    const signTex = createSignTexture(config.coupleSignText);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.34, 0.05),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
    );
    signBoard.position.set(0, H + 0.32, D / 2 + 0.04);
    group.add(signBoard);
  }

  // Front Windows (flanking door if wide enough, plus gable attic window)
  if (W >= 2.2) {
    for (const sx of [-1, 1]) {
      const win = createWindowGroup(config.windowStyle, config.windowGlowColor, isNight);
      win.position.set(sx * (W * 0.32), H * 0.56, D / 2 + 0.02);
      win.scale.setScalar(0.82);
      group.add(win);
    }
  }
  // Attic window
  const atticWin = createWindowGroup(
    config.houseStyle === 'sweetheart' ? 'heart' : 'round',
    config.windowGlowColor,
    isNight
  );
  atticWin.position.set(0, H + R * 0.62, D / 2 + 0.02);
  atticWin.scale.setScalar(0.65);
  group.add(atticWin);

  // Side Windows (2 per side)
  for (const sx of [-1, 1]) {
    for (const sz of [-D * 0.22, D * 0.22]) {
      const sideWin = createWindowGroup(config.windowStyle, config.windowGlowColor, isNight);
      sideWin.position.set(sx * (W / 2 + 0.02), H * 0.56, sz);
      sideWin.rotation.y = sx * (Math.PI / 2);
      sideWin.scale.setScalar(0.88);
      group.add(sideWin);
    }
  }

  // Back Window
  const backWin = createWindowGroup(config.windowStyle, config.windowGlowColor, isNight);
  backWin.position.set(0, H * 0.58, -D / 2 - 0.02);
  backWin.rotation.y = Math.PI;
  group.add(backWin);

  // Style-specific architectural features!
  if (config.houseStyle === 'tower') {
    const towerX = W / 2 + 0.42;
    const towerZ = -0.1;
    const towerH = H + 0.95;
    const towerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, towerH, 20), cookieMat);
    towerBody.position.set(towerX, towerH / 2, towerZ);
    towerBody.castShadow = true;
    towerBody.receiveShadow = true;
    towerBody.userData.isSurface = true;
    group.add(towerBody);
    surfaces.push(towerBody);

    const coneRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.72, 1.05, 22),
      makeRoofMaterial(config.roofStyle, config.roofColor)
    );
    coneRoof.position.set(towerX, towerH + 0.5, towerZ);
    coneRoof.castShadow = true;
    coneRoof.userData.isSurface = true;
    group.add(coneRoof);
    surfaces.push(coneRoof);

    if (config.snowLevel !== 'none') {
      const snowCap = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 0.58, 22),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.42 })
      );
      snowCap.position.set(towerX, towerH + 0.74, towerZ);
      snowCap.userData.isSurface = true;
      group.add(snowCap);
      surfaces.push(snowCap);
    }

    const towerWin = createWindowGroup('arched', config.windowGlowColor, isNight);
    towerWin.position.set(towerX, towerH * 0.72, towerZ + 0.56);
    towerWin.scale.setScalar(0.68);
    group.add(towerWin);
  }

  if (config.houseStyle === 'alpine') {
    // Upper cute balcony
    const balc = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.45), cookieMat);
    balc.position.set(0, H + 0.08, D / 2 + 0.22);
    balc.userData.isSurface = true;
    group.add(balc);
    surfaces.push(balc);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.05), icingMat);
    rail.position.set(0, H + 0.34, D / 2 + 0.42);
    group.add(rail);
    for (const bx of [-0.5, -0.25, 0, 0.25, 0.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8), icingMat);
      post.position.set(bx, H + 0.22, D / 2 + 0.42);
      group.add(post);
    }
  }

  if (config.houseStyle === 'manor') {
    // Front gabled portico vestibule
    const portW = 1.15;
    const portD = 0.55;
    const portBody = new THREE.Mesh(new THREE.BoxGeometry(portW, H * 0.92, portD), cookieMat);
    portBody.position.set(0, (H * 0.92) / 2, D / 2 + portD / 2 - 0.04);
    portBody.userData.isSurface = true;
    group.add(portBody);
    surfaces.push(portBody);
    door.position.z = D / 2 + portD - 0.02;
  }

  if (config.houseStyle === 'woodland') {
    // Candy cane porch columns
    const caneMat = new THREE.MeshStandardMaterial({
      map: createCandyStripeTexture('#dc2626'),
      roughness: 0.22,
    });
    for (const sx of [-W / 2 + 0.15, W / 2 - 0.15]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, H, 12), caneMat);
      col.position.set(sx, H / 2, D / 2 + overhangZ - 0.15);
      col.castShadow = true;
      group.add(col);
    }
  }

  if (config.houseStyle === 'sweetheart') {
    // Glowing heart marquee on top of ridge
    const hMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#f43f5e',
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), hMat);
    heart.scale.set(1.1, 1.1, 0.45);
    heart.position.set(0, H + R + 0.28, D / 2 - 0.1);
    group.add(heart);
  }

  // Chimney + Smoke
  const chimX = -W * 0.26;
  const chimZ = -D * 0.16;
  const chimY = H + R * 0.72;
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.85, 0.42),
    makeCookieMaterial('#7b341e')
  );
  chimney.position.set(chimX, chimY, chimZ);
  chimney.castShadow = true;
  chimney.userData.isSurface = true;
  group.add(chimney);
  surfaces.push(chimney);

  const chimRim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), icingMat);
  chimRim.position.set(chimX, chimY + 0.42, chimZ);
  chimRim.userData.isSurface = true;
  group.add(chimRim);
  surfaces.push(chimRim);

  if (config.hasSmoke) {
    const puffMat = new THREE.MeshStandardMaterial({
      color: '#fff8fb',
      emissive: '#ffffff',
      emissiveIntensity: 0.16,
      roughness: 0.9,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.1 + i * 0.018, 10, 10), puffMat);
      puff.position.set(chimX, chimY + 0.56 + i * 0.26, chimZ);
      puff.userData.baseX = chimX;
      puff.userData.baseY = chimY + 0.55;
      puff.userData.baseZ = chimZ;
      puff.userData.offset = i / 6;
      group.add(puff);
      smokePuffs.push(puff);
    }
  }

  // Warm interior fireplace glow
  const interiorLight = new THREE.PointLight(
    config.windowGlowColor || '#ffbe55',
    isNight ? 3.2 : 0.9,
    7.5,
    1.8
  );
  interiorLight.position.set(0, H * 0.7, D / 2 + 0.65);
  group.add(interiorLight);

  return {
    group,
    surfaces,
    smokePuffs,
    lightBulbs,
    interiorLight,
  };
}

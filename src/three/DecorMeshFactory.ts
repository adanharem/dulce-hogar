import * as THREE from 'three';
import type { PlacedDecorItem } from '../types/game';
import { createCandyStripeTexture } from './proceduralTextures';

function makeHeartGeometry(size = 0.22, depth = 0.08): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const s = size;
  shape.moveTo(0, s * 0.35);
  shape.bezierCurveTo(s * 0.05, s * 0.85, s * 0.9, s * 0.9, s * 0.9, s * 0.3);
  shape.bezierCurveTo(s * 0.9, -s * 0.2, s * 0.3, -s * 0.55, 0, -s * 0.85);
  shape.bezierCurveTo(-s * 0.3, -s * 0.55, -s * 0.9, -s * 0.2, -s * 0.9, s * 0.3);
  shape.bezierCurveTo(-s * 0.9, s * 0.9, -s * 0.05, s * 0.85, 0, s * 0.35);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: depth * 0.35,
    bevelThickness: depth * 0.35,
  });
  geo.center();
  return geo;
}

function makeStarGeometry(outerR = 0.22, innerR = 0.095, depth = 0.06): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.015,
    bevelThickness: 0.015,
  });
  geo.center();
  return geo;
}

function glossyMat(color: string, roughness = 0.22, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
  });
}

function icingMat(color = '#fffaf5') {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.35,
    metalness: 0.02,
  });
}

function buildGingerFigure(scarfColor: string, height = 0.55, isGirl = false): THREE.Group {
  const g = new THREE.Group();
  const cookie = new THREE.MeshStandardMaterial({ color: '#b86832', roughness: 0.78 });
  const cream = icingMat('#fffaf5');
  const scarf = glossyMat(scarfColor, 0.45);

  // Body
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.16, 6, 12), cookie);
  body.position.y = 0.24;
  body.scale.set(1, 1, 0.55);
  g.add(body);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), cookie);
  head.position.y = 0.47;
  head.scale.set(1, 0.95, 0.65);
  g.add(head);

  // Legs
  for (const sx of [-0.06, 0.06]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.1, 4, 8), cookie);
    leg.position.set(sx, 0.08, 0);
    leg.scale.set(1, 1, 0.7);
    g.add(leg);
  }

  // Arms
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.12, 4, 8), cookie);
    arm.position.set(sx * 0.14, 0.28, 0);
    arm.rotation.z = sx * 0.6;
    arm.scale.set(1, 1, 0.7);
    g.add(arm);
  }

  // Eyes & smile
  const dark = glossyMat('#2a150b', 0.3);
  for (const sx of [-0.038, 0.038]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), dark);
    eye.position.set(sx, 0.49, 0.072);
    g.add(eye);
  }

  // Scarf / Bow
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.025, 8, 16), scarf);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.365;
  g.add(collar);

  // Buttons
  for (const by of [0.27, 0.2]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), cream);
    btn.position.set(0, by, 0.062);
    g.add(btn);
  }

  if (isGirl) {
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.03), scarf);
    bow.position.set(0.06, 0.56, 0.03);
    bow.rotation.z = -0.35;
    g.add(bow);
  }

  const factor = height / 0.58;
  g.scale.setScalar(factor);
  return g;
}

export function createDecorMesh(item: PlacedDecorItem): THREE.Group {
  const group = new THREE.Group();
  const color = item.color || '#f43f5e';

  switch (item.type) {
    case 'candycane': {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(0, 0.48, 0),
        new THREE.Vector3(0.05, 0.6, 0),
        new THREE.Vector3(0.16, 0.6, 0),
        new THREE.Vector3(0.2, 0.5, 0),
      ]);
      const geo = new THREE.TubeGeometry(curve, 24, 0.048, 12, false);
      const mat = new THREE.MeshStandardMaterial({
        map: createCandyStripeTexture(color),
        roughness: 0.18,
      });
      const cane = new THREE.Mesh(geo, mat);
      cane.position.x = -0.06;
      group.add(cane);
      break;
    }

    case 'gumdrop': {
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.38,
        emissive: color,
        emissiveIntensity: 0.08,
      });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.145, 0.2, 16), mat);
      base.position.y = 0.1;
      group.add(base);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 12), mat);
      top.position.y = 0.2;
      group.add(top);
      // Sugar crystal sparkle ring
      const crystal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.148, 0.04, 16),
        icingMat('#ffffff')
      );
      crystal.position.y = 0.02;
      group.add(crystal);
      break;
    }

    case 'peppermint': {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.17, 0.055, 24),
        new THREE.MeshStandardMaterial({
          map: createCandyStripeTexture(color),
          roughness: 0.16,
        })
      );
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 0.17;
      group.add(disc);
      break;
    }

    case 'buttoncandy': {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12), glossyMat(color, 0.14));
      btn.scale.set(1, 0.48, 1);
      btn.position.y = 0.062;
      group.add(btn);
      break;
    }

    case 'chocokiss': {
      const mat = glossyMat(color === '#4e291b' ? '#4a2515' : color, 0.24, 0.08);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 20), mat);
      cone.position.y = 0.12;
      group.add(cone);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.14, 0.04, 20), mat);
      base.position.y = 0.02;
      group.add(base);
      const tag = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, 0.09, 0.008),
        icingMat('#fff7ed')
      );
      tag.position.set(0.02, 0.25, 0);
      tag.rotation.z = -0.35;
      group.add(tag);
      break;
    }

    case 'marshmallow': {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 18), mat);
      cyl.position.y = 0.1;
      group.add(cyl);
      const cap = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 8, 18), mat);
      cap.rotation.x = Math.PI / 2;
      cap.position.y = 0.19;
      group.add(cap);
      break;
    }

    case 'lollipop': {
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8),
        icingMat('#ffffff')
      );
      stick.position.y = 0.21;
      group.add(stick);
      const head = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.055, 24),
        new THREE.MeshStandardMaterial({
          map: createCandyStripeTexture(color),
          roughness: 0.15,
        })
      );
      head.rotation.x = Math.PI / 2;
      head.position.y = 0.5;
      group.add(head);
      break;
    }

    case 'gummybear': {
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.15,
        transparent: true,
        opacity: 0.9,
      });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.1, 6, 12), mat);
      body.position.y = 0.15;
      group.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), mat);
      head.position.y = 0.31;
      group.add(head);
      for (const sx of [-0.065, 0.065]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), mat);
        ear.position.set(sx, 0.39, 0);
        group.add(ear);
        const leg = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), mat);
        leg.position.set(sx * 0.9, 0.045, 0.055);
        group.add(leg);
        const arm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), mat);
        arm.position.set(sx * 1.4, 0.2, 0.04);
        group.add(arm);
      }
      break;
    }

    case 'donut': {
      const dough = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.058, 14, 24),
        new THREE.MeshStandardMaterial({ color: '#c98042', roughness: 0.72 })
      );
      dough.rotation.x = Math.PI / 2;
      dough.position.y = 0.06;
      group.add(dough);
      const glaze = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.052, 14, 24),
        glossyMat(color, 0.18)
      );
      glaze.rotation.x = Math.PI / 2;
      glaze.position.y = 0.075;
      group.add(glaze);
      break;
    }

    case 'pretzel': {
      const mat = new THREE.MeshStandardMaterial({ color: '#7c3f1d', roughness: 0.55 });
      const loop = new THREE.Mesh(new THREE.TorusKnotGeometry(0.11, 0.026, 48, 8, 2, 3), mat);
      loop.position.y = 0.14;
      loop.scale.set(1, 0.85, 0.45);
      group.add(loop);
      break;
    }

    case 'sugarstar': {
      const star = new THREE.Mesh(
        makeStarGeometry(0.2, 0.085, 0.05),
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.25,
          metalness: 0.25,
          emissive: color,
          emissiveIntensity: 0.18,
        })
      );
      star.position.y = 0.2;
      group.add(star);
      break;
    }

    case 'cupcake': {
      const wrapper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.085, 0.14, 16),
        glossyMat('#f43f5e', 0.5)
      );
      wrapper.position.y = 0.07;
      group.add(wrapper);
      const swirl1 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), icingMat(color));
      swirl1.scale.set(1, 0.75, 1);
      swirl1.position.y = 0.16;
      group.add(swirl1);
      const swirl2 = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.12, 14), icingMat(color));
      swirl2.position.y = 0.25;
      group.add(swirl2);
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), glossyMat('#dc2626', 0.12));
      cherry.position.y = 0.32;
      group.add(cherry);
      break;
    }

    case 'christmastree': {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.16, 10),
        new THREE.MeshStandardMaterial({ color: '#5c3419', roughness: 0.85 })
      );
      trunk.position.y = 0.08;
      group.add(trunk);

      const leafMat = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
      const snowMat = icingMat('#ffffff');
      const tiers = [
        { r: 0.34, h: 0.36, y: 0.32 },
        { r: 0.26, h: 0.32, y: 0.54 },
        { r: 0.18, h: 0.28, y: 0.74 },
      ];
      tiers.forEach((t) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 14), leafMat);
        cone.position.y = t.y;
        group.add(cone);
        const snowCap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.65, t.h * 0.42, 14), snowMat);
        snowCap.position.y = t.y + t.h * 0.3;
        group.add(snowCap);
      });

      const star = new THREE.Mesh(
        makeStarGeometry(0.085, 0.038, 0.02),
        new THREE.MeshStandardMaterial({
          color: '#fbbf24',
          emissive: '#fbbf24',
          emissiveIntensity: 0.45,
          roughness: 0.2,
        })
      );
      star.position.y = 0.93;
      group.add(star);

      // Tiny ornaments
      const ornColors = ['#ef4444', '#fbbf24', '#38bdf8', '#f472b6'];
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI * 2) / 6;
        const r = i % 2 === 0 ? 0.24 : 0.17;
        const y = i % 2 === 0 ? 0.25 : 0.47;
        const orn = new THREE.Mesh(
          new THREE.SphereGeometry(0.032, 8, 8),
          glossyMat(ornColors[i % ornColors.length], 0.15, 0.25)
        );
        orn.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
        group.add(orn);
      }
      break;
    }

    case 'snowman': {
      const snow = icingMat('#ffffff');
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), snow);
      b1.position.y = 0.16;
      group.add(b1);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 14), snow);
      b2.position.y = 0.38;
      group.add(b2);
      const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), snow);
      b3.position.y = 0.56;
      group.add(b3);

      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.026, 8, 16), glossyMat(color, 0.5));
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.47;
      group.add(scarf);

      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.08, 8), glossyMat('#f97316', 0.4));
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 0.56, 0.11);
      group.add(nose);

      const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), glossyMat('#1e293b', 0.5));
      hatBrim.position.y = 0.64;
      group.add(hatBrim);
      const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.11, 16), glossyMat('#1e293b', 0.5));
      hatTop.position.y = 0.7;
      group.add(hatTop);
      break;
    }

    case 'wreath': {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.17, 0.055, 12, 24),
        new THREE.MeshStandardMaterial({ color, roughness: 0.72 })
      );
      ring.position.y = 0.2;
      group.add(ring);

      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.04), glossyMat('#e11d48', 0.3));
      bow.position.set(0, 0.36, 0.04);
      group.add(bow);

      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), glossyMat('#dc2626', 0.2));
        berry.position.set(Math.cos(a) * 0.17, 0.2 + Math.sin(a) * 0.17, 0.05);
        group.add(berry);
      }
      break;
    }

    case 'giftbox': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), glossyMat(color, 0.35));
      box.position.y = 0.12;
      group.add(box);
      const ribbonMat = glossyMat('#fbbf24', 0.2, 0.35);
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.05), ribbonMat);
      r1.position.y = 0.12;
      group.add(r1);
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.25, 0.3), ribbonMat);
      r2.position.y = 0.12;
      group.add(r2);
      const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.055, 0.015, 24, 6, 2, 3), ribbonMat);
      bow.position.y = 0.27;
      group.add(bow);
      break;
    }

    case 'stocking': {
      const sock = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.16, 6, 12), glossyMat(color, 0.6));
      sock.position.y = 0.18;
      group.add(sock);
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.1, 6, 12), glossyMat(color, 0.6));
      foot.rotation.z = Math.PI / 2;
      foot.position.set(0.06, 0.07, 0);
      group.add(foot);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.06, 14), icingMat('#ffffff'));
      cuff.position.y = 0.3;
      group.add(cuff);
      break;
    }

    case 'sled': {
      const mat = glossyMat(color, 0.45);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.44), mat);
      deck.position.y = 0.11;
      group.add(deck);
      const runnerMat = glossyMat('#e2e8f0', 0.25, 0.55);
      for (const sx of [-0.11, 0.11]) {
        const runner = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 0.48), runnerMat);
        runner.position.set(sx, 0.02, 0);
        group.add(runner);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.025), runnerMat);
        post.position.set(sx, 0.065, 0.12);
        group.add(post);
        const post2 = post.clone();
        post2.position.z = -0.12;
        group.add(post2);
      }
      break;
    }

    case 'bell': {
      const mat = glossyMat(color, 0.2, 0.55);
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.15, 0.2, 18), mat);
      dome.position.y = 0.12;
      group.add(dome);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 10), mat);
      top.position.y = 0.22;
      group.add(top);
      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), glossyMat('#fef08a', 0.2));
      clapper.position.y = 0.03;
      group.add(clapper);
      break;
    }

    case 'iciclecluster': {
      const iceMat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.1,
        metalness: 0.1,
        transparent: true,
        opacity: 0.85,
      });
      for (let i = 0; i < 4; i++) {
        const h = 0.18 + (i % 2) * 0.12;
        const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.045, h, 6), iceMat);
        crystal.position.set((i - 1.5) * 0.075, h / 2, (i % 2) * 0.03);
        group.add(crystal);
      }
      break;
    }

    case 'gingercouple': {
      const p1 = buildGingerFigure(color, 0.52, false);
      p1.position.x = -0.13;
      p1.rotation.y = 0.18;
      group.add(p1);

      const p2 = buildGingerFigure('#fb7185', 0.5, true);
      p2.position.x = 0.13;
      p2.rotation.y = -0.18;
      group.add(p2);

      const miniHeart = new THREE.Mesh(
        makeHeartGeometry(0.11, 0.04),
        new THREE.MeshStandardMaterial({
          color: '#f43f5e',
          emissive: '#f43f5e',
          emissiveIntensity: 0.35,
          roughness: 0.2,
        })
      );
      miniHeart.position.set(0, 0.62, 0.02);
      group.add(miniHeart);
      break;
    }

    case 'candyheart': {
      const heart = new THREE.Mesh(
        makeHeartGeometry(0.22, 0.08),
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.18,
          emissive: color,
          emissiveIntensity: 0.16,
        })
      );
      heart.position.y = 0.21;
      group.add(heart);
      break;
    }

    case 'sugarrose': {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.018, 0.24, 8),
        glossyMat('#16a34a', 0.5)
      );
      stem.position.y = 0.12;
      group.add(stem);
      const roseMat = glossyMat(color, 0.35);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), roseMat);
        petal.scale.set(1, 1.3, 0.5);
        petal.position.set(Math.cos(a) * 0.045, 0.26, Math.sin(a) * 0.045);
        group.add(petal);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), roseMat);
      center.position.y = 0.27;
      group.add(center);
      break;
    }

    case 'heartarch': {
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.34, 0, 0),
        new THREE.Vector3(-0.32, 0.45, 0),
        new THREE.Vector3(0, 0.68, 0),
        new THREE.Vector3(0.32, 0.45, 0),
        new THREE.Vector3(0.34, 0, 0),
      ]);
      const arch = new THREE.Mesh(
        new THREE.TubeGeometry(archCurve, 28, 0.038, 10, false),
        new THREE.MeshStandardMaterial({ map: createCandyStripeTexture(color), roughness: 0.22 })
      );
      group.add(arch);
      const topHeart = new THREE.Mesh(
        makeHeartGeometry(0.13, 0.05),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.28,
          roughness: 0.2,
        })
      );
      topHeart.position.set(0, 0.72, 0);
      group.add(topHeart);
      break;
    }

    case 'lovelock': {
      const shackle = new THREE.Mesh(
        new THREE.TorusGeometry(0.085, 0.022, 8, 18, Math.PI),
        glossyMat('#e2e8f0', 0.2, 0.7)
      );
      shackle.position.y = 0.21;
      group.add(shackle);
      const body = new THREE.Mesh(
        makeHeartGeometry(0.16, 0.065),
        glossyMat(color, 0.22, 0.45)
      );
      body.position.y = 0.13;
      group.add(body);
      break;
    }

    case 'lantern': {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.045, 0.56, 10),
        glossyMat(color, 0.5, 0.3)
      );
      post.position.y = 0.28;
      group.add(post);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 12, 12),
        new THREE.MeshStandardMaterial({
          color: '#fde68a',
          emissive: '#fbbf24',
          emissiveIntensity: 1.25,
          roughness: 0.15,
        })
      );
      bulb.position.y = 0.62;
      group.add(bulb);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 6), glossyMat(color, 0.4));
      cap.position.y = 0.72;
      group.add(cap);
      break;
    }

    case 'candyfence': {
      const railMat = icingMat('#fffaf5');
      const postMat = new THREE.MeshStandardMaterial({
        map: createCandyStripeTexture('#e11d48'),
        roughness: 0.25,
      });
      for (const sx of [-0.22, 0, 0.22]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.32, 10), postMat);
        post.position.set(sx, 0.16, 0);
        group.add(post);
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), glossyMat(color, 0.3));
        top.position.set(sx, 0.33, 0);
        group.add(top);
      }
      for (const ry of [0.1, 0.23]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.032, 0.025), railMat);
        rail.position.y = ry;
        group.add(rail);
      }
      break;
    }

    case 'mailbox': {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.032, 0.36, 10),
        icingMat('#fff7ed')
      );
      post.position.y = 0.18;
      group.add(post);
      const box = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.085, 0.12, 6, 12),
        glossyMat(color, 0.35)
      );
      box.rotation.x = Math.PI / 2;
      box.position.y = 0.4;
      group.add(box);
      const letter = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.02), icingMat('#ffffff'));
      letter.position.set(0, 0.42, 0.12);
      group.add(letter);
      break;
    }

    case 'frostedberry': {
      const bushMat = new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), bushMat);
      b1.position.y = 0.13;
      group.add(b1);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), bushMat);
      b2.position.set(0.11, 0.1, 0.05);
      group.add(b2);
      const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bushMat);
      b3.position.set(-0.1, 0.09, -0.04);
      group.add(b3);
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI * 2) / 6;
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), glossyMat('#e11d48', 0.2));
        berry.position.set(Math.cos(ang) * 0.13, 0.18 + (i % 2) * 0.04, Math.sin(ang) * 0.13);
        group.add(berry);
      }
      break;
    }

    case 'snowbunny': {
      const fur = icingMat(color);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), fur);
      body.scale.set(1, 0.9, 1.15);
      body.position.y = 0.11;
      group.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), fur);
      head.position.set(0, 0.24, 0.06);
      group.add(head);
      for (const sx of [-0.04, 0.04]) {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.09, 4, 8), fur);
        ear.position.set(sx, 0.36, 0.05);
        ear.rotation.z = sx * -1.4;
        group.add(ear);
      }
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), glossyMat('#fb7185', 0.3));
      nose.position.set(0, 0.24, 0.155);
      group.add(nose);
      break;
    }

    case 'strawberry': {
      // Plump tapered strawberry body (lathe profile from pointed bottom tip to rounded shoulder)
      const pts = [
        new THREE.Vector2(0.001, 0.0),
        new THREE.Vector2(0.055, 0.05),
        new THREE.Vector2(0.115, 0.14),
        new THREE.Vector2(0.145, 0.24),
        new THREE.Vector2(0.125, 0.31),
        new THREE.Vector2(0.05, 0.34),
        new THREE.Vector2(0.001, 0.345),
      ];
      const berryGeo = new THREE.LatheGeometry(pts, 20);
      const berry = new THREE.Mesh(berryGeo, glossyMat(color, 0.22, 0.04));
      group.add(berry);

      // Tiny golden sugar seeds
      const seedMat = glossyMat('#fde68a', 0.35);
      const seedGeo = new THREE.SphereGeometry(0.012, 6, 6);
      for (let row = 0; row < 3; row++) {
        const y = 0.1 + row * 0.075;
        const r = row === 0 ? 0.088 : row === 1 ? 0.132 : 0.142;
        const count = row === 0 ? 6 : 8;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + row * 0.4;
          const seed = new THREE.Mesh(seedGeo, seedMat);
          seed.scale.set(0.7, 1.3, 0.6);
          seed.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
          group.add(seed);
        }
      }

      // Leafy green crown (5 petals) + stem
      const leafMat = glossyMat('#16a34a', 0.45);
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 6), leafMat);
        leaf.position.set(Math.cos(ang) * 0.065, 0.345, Math.sin(ang) * 0.065);
        leaf.rotation.z = -Math.cos(ang) * 1.15;
        leaf.rotation.x = Math.sin(ang) * 1.15;
        group.add(leaf);
      }
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.08, 8), leafMat);
      stem.position.y = 0.38;
      group.add(stem);
      break;
    }

    case 'chocochip': {
      // Classic sculpted baking chocolate chip (flat base, plump body, swirled tapered tip)
      const chipPts = [
        new THREE.Vector2(0.001, 0.0),
        new THREE.Vector2(0.088, 0.0),
        new THREE.Vector2(0.092, 0.022),
        new THREE.Vector2(0.078, 0.055),
        new THREE.Vector2(0.044, 0.095),
        new THREE.Vector2(0.016, 0.125),
        new THREE.Vector2(0.001, 0.138),
      ];
      const chipGeo = new THREE.LatheGeometry(chipPts, 16);
      const chipMat = glossyMat(color, 0.24, 0.06);
      const chip = new THREE.Mesh(chipGeo, chipMat);
      group.add(chip);
      break;
    }
  }

  // Tag every child mesh for raycast selection and enable shadows
  group.userData.decorId = item.id;
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.userData.decorId = item.id;
    }
  });

  applyDecorTransform(group, item);
  return group;
}

export function applyDecorTransform(
  group: THREE.Object3D,
  item: Pick<
    PlacedDecorItem,
    'position' | 'normal' | 'rotationX' | 'rotationY' | 'rotationZ' | 'orientationMode' | 'scale'
  >
) {
  const normal = new THREE.Vector3(...item.normal).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const rx = item.rotationX || 0;
  const ry = item.rotationY || 0;
  const rz = item.rotationZ || 0;
  const mode = item.orientationMode || 'surface';

  let px = item.position[0];
  let py = item.position[1];
  let pz = item.position[2];

  if (mode === 'upright') {
    const horizLen = Math.hypot(normal.x, normal.z);
    const baseYaw = horizLen > 0.05 ? Math.atan2(normal.x, normal.z) : 0;
    const freeEuler = new THREE.Euler(rx, baseYaw + ry, rz, 'YXZ');
    group.quaternion.setFromEuler(freeEuler);

    if (normal.y < 0.75) {
      const nudge = 0.065 * (item.scale || 1);
      px += normal.x * nudge;
      py += normal.y * nudge;
      pz += normal.z * nudge;
    }
  } else {
    const baseQuat = new THREE.Quaternion().setFromUnitVectors(up, normal);
    const localQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    group.quaternion.copy(baseQuat).multiply(localQuat);
  }

  group.position.set(px, py, pz);
  group.scale.setScalar(item.scale || 1);
}

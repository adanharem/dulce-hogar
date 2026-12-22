import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  ActiveToolMode,
  DecorOrientationMode,
  DecorTypeId,
  HouseConfig,
  IcingStroke,
  ParticipantProfile,
  PipingTipStyle,
  PlacedDecorItem,
} from '../types/game';
import { ATMOSPHERES, DECOR_CATALOG } from '../data/catalog';
import { buildGingerbreadHouse, type BuiltHouseResult } from './GingerbreadHouseBuilder';
import { applyDecorTransform, createDecorMesh } from './DecorMeshFactory';
import { createIcingStrokeMesh, isSharedGeometry } from './IcingPipingMesh';
import { createSnowflakeTexture } from './proceduralTextures';
import { createTransformGizmo, type GizmoHandleType } from './TransformGizmo3D';

export interface GingerbreadCanvasHandle {
  captureSnapshot: (width?: number, height?: number) => string;
  setCameraPreset: (preset: 'front' | 'angle' | 'top' | 'closeup') => void;
  resetCamera: () => void;
  previewDecorTransform: (
    id: string,
    patch: Partial<
      Pick<
        PlacedDecorItem,
        'position' | 'normal' | 'rotationX' | 'rotationY' | 'rotationZ' | 'orientationMode' | 'scale'
      >
    >
  ) => void;
  nudgeDecor: (
    id: string,
    dirX: number,
    dirY: number,
    step?: number
  ) => { position: [number, number, number]; normal: [number, number, number] } | null;
}

interface GingerbreadCanvasProps {
  houseConfig: HouseConfig;
  decorations: PlacedDecorItem[];
  icingStrokes: IcingStroke[];
  participants: ParticipantProfile[];
  myId: string;
  toolMode: ActiveToolMode;
  selectedDecorType: DecorTypeId;
  selectedDecorColor: string;
  selectedItemId: string | null;
  icingColor: string;
  sprinkleColor: string;
  icingWidth: number;
  icingStyle: PipingTipStyle;
  isLobbyOpen?: boolean;
  isCelebrating?: boolean;
  onPlaceDecor: (position: [number, number, number], normal: [number, number, number]) => void;
  onTransformDecor?: (
    id: string,
    patch: Partial<
      Pick<
        PlacedDecorItem,
        'position' | 'normal' | 'rotationX' | 'rotationY' | 'rotationZ' | 'scale'
      >
    >
  ) => void;
  onSelectItem: (id: string | null) => void;
  onAddIcingStroke: (
    points: [number, number, number][],
    normals: [number, number, number][]
  ) => void;
  onCursorMove?: (pos: [number, number, number] | null) => void;
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !isSharedGeometry(mesh.geometry)) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        m.dispose();
      }
    }
  });
}

export const GingerbreadCanvas = React.forwardRef<GingerbreadCanvasHandle, GingerbreadCanvasProps>(
  function GingerbreadCanvas(
    {
      houseConfig,
      decorations,
      icingStrokes,
      participants,
      myId,
      toolMode,
      selectedDecorType,
      selectedDecorColor,
      selectedItemId,
      icingColor,
      sprinkleColor,
      icingWidth,
      icingStyle,
      isLobbyOpen = false,
      isCelebrating = false,
      onPlaceDecor,
      onTransformDecor,
      onSelectItem,
      onAddIcingStroke,
      onCursorMove,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [webglError, setWebglError] = useState<string | null>(null);
    const cameraAnimRef = useRef<{
      active: boolean;
      targetPos: THREE.Vector3;
      targetLook: THREE.Vector3;
    }>({
      active: false,
      targetPos: new THREE.Vector3(4.2, 2.7, 5.2),
      targetLook: new THREE.Vector3(0, 1.25, 0),
    });

    const propsRef = useRef({
      decorations,
      toolMode,
      selectedDecorType,
      selectedItemId,
      icingColor,
      sprinkleColor,
      icingWidth,
      icingStyle,
      isLobbyOpen,
      isCelebrating,
      onPlaceDecor,
      onTransformDecor,
      onSelectItem,
      onAddIcingStroke,
      onCursorMove,
    });
    propsRef.current = {
      decorations,
      toolMode,
      selectedDecorType,
      selectedItemId,
      icingColor,
      sprinkleColor,
      icingWidth,
      icingStyle,
      isLobbyOpen,
      isCelebrating,
      onPlaceDecor,
      onTransformDecor,
      onSelectItem,
      onAddIcingStroke,
      onCursorMove,
    };

    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const houseResultRef = useRef<BuiltHouseResult | null>(null);
    const houseConfigSigRef = useRef<string>('');
    const decorGroupRef = useRef<THREE.Group | null>(null);
    const decorCacheRef = useRef<Map<string, { sig: string; group: THREE.Group }>>(new Map());
    const strokeGroupRef = useRef<THREE.Group | null>(null);
    const strokeCacheRef = useRef<Map<string, { sig: string; group: THREE.Group }>>(new Map());
    const previewStrokeGroupRef = useRef<THREE.Group | null>(null);
    const ghostPreviewRef = useRef<THREE.Group | null>(null);
    const gizmoRef = useRef<THREE.Group | null>(null);
    const partnerMarkerRef = useRef<THREE.Group | null>(null);
    const snowSystemRef = useRef<THREE.Points | null>(null);
    const snowCountRef = useRef<number>(280);
    const ambientLightRef = useRef<THREE.HemisphereLight | null>(null);
    const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
    const skyMatRef = useRef<THREE.ShaderMaterial | null>(null);
    const moonGroupRef = useRef<THREE.Group | null>(null);
    const valleyGroundMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
    const seenDecorIdsRef = useRef<Set<string>>(new Set());
    const sparkleBurstsRef = useRef<
      Array<{
        group: THREE.Group;
        velocities: THREE.Vector3[];
        age: number;
      }>
    >([]);

    useImperativeHandle(ref, () => ({
      captureSnapshot(width = 1600, height = 1200) {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return '';

        const prevPixelRatio = renderer.getPixelRatio();
        const prevSize = new THREE.Vector2();
        renderer.getSize(prevSize);
        const prevAspect = camera.aspect;

        const gizmo = gizmoRef.current;
        const marker = partnerMarkerRef.current;
        const ghost = ghostPreviewRef.current;
        const prevGizmoVis = gizmo?.visible ?? false;
        const prevMarkerVis = marker?.visible ?? false;
        if (gizmo) gizmo.visible = false;
        if (marker) marker.visible = false;
        if (ghost) ghost.visible = false;

        renderer.setPixelRatio(1);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);

        const dataUrl = renderer.domElement.toDataURL('image/png');

        renderer.setPixelRatio(prevPixelRatio);
        renderer.setSize(prevSize.x, prevSize.y, false);
        camera.aspect = prevAspect;
        camera.updateProjectionMatrix();
        if (gizmo) gizmo.visible = prevGizmoVis;
        if (marker) marker.visible = prevMarkerVis;
        renderer.render(scene, camera);

        return dataUrl;
      },

      setCameraPreset(preset) {
        const anim = cameraAnimRef.current;
        anim.targetLook.set(0, 1.25, 0);
        if (preset === 'front') {
          anim.targetPos.set(0, 1.85, 6.2);
        } else if (preset === 'angle') {
          anim.targetPos.set(4.5, 2.75, 5.1);
        } else if (preset === 'top') {
          anim.targetPos.set(0.2, 6.4, 3.3);
        } else if (preset === 'closeup') {
          anim.targetPos.set(1.6, 1.65, 3.6);
        }
        anim.active = true;
      },

      resetCamera() {
        const anim = cameraAnimRef.current;
        anim.targetLook.set(0, 1.25, 0);
        anim.targetPos.set(4.2, 2.7, 5.2);
        anim.active = true;
      },

      previewDecorTransform(id, patch) {
        const entry = decorCacheRef.current.get(id);
        const base = propsRef.current.decorations.find((d) => d.id === id);
        if (!entry || !base) return;
        const merged: PlacedDecorItem = { ...base, ...patch };
        applyDecorTransform(entry.group, merged);
        const gizmo = gizmoRef.current;
        if (gizmo && propsRef.current.selectedItemId === id) {
          gizmo.visible = true;
          gizmo.position.copy(entry.group.position);
          const cam = cameraRef.current;
          const distScale = cam ? Math.max(0.85, Math.min(1.55, cam.position.distanceTo(entry.group.position) * 0.17)) : 1;
          gizmo.scale.setScalar(Math.max(distScale, merged.scale || 1));
          const n = new THREE.Vector3(...merged.normal).normalize();
          if ((merged.orientationMode || 'surface') === 'upright') {
            const horizLen = Math.hypot(n.x, n.z);
            const baseYaw = horizLen > 0.05 ? Math.atan2(n.x, n.z) : 0;
            gizmo.quaternion.setFromEuler(new THREE.Euler(0, baseYaw, 0, 'YXZ'));
          } else {
            gizmo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
          }
        }
      },

      nudgeDecor(id, dirX, dirY, step = 0.08) {
        const camera = cameraRef.current;
        const base = propsRef.current.decorations.find((d) => d.id === id);
        if (!camera || !base) return null;

        const n = new THREE.Vector3(...base.normal);
        if (n.lengthSq() < 1e-6) n.set(0, 1, 0);
        else n.normalize();

        const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);

        const tanRight = camRight.clone().addScaledVector(n, -camRight.dot(n));
        if (tanRight.lengthSq() < 1e-5) {
          tanRight.crossVectors(camUp, n);
        }
        tanRight.normalize();

        const tanUp = n.clone().cross(tanRight).normalize();
        if (tanUp.dot(camUp) < 0) tanUp.negate();

        const nextPos: [number, number, number] = [
          Number((base.position[0] + tanRight.x * dirX * step + tanUp.x * dirY * step).toFixed(4)),
          Number((base.position[1] + tanRight.y * dirX * step + tanUp.y * dirY * step).toFixed(4)),
          Number((base.position[2] + tanRight.z * dirX * step + tanUp.z * dirY * step).toFixed(4)),
        ];

        const entry = decorCacheRef.current.get(id);
        if (entry) {
          const merged: PlacedDecorItem = { ...base, position: nextPos };
          applyDecorTransform(entry.group, merged);
          const gizmo = gizmoRef.current;
          if (gizmo && propsRef.current.selectedItemId === id) {
            gizmo.position.copy(entry.group.position);
          }
        }

        return { position: nextPos, normal: base.normal };
      },
    }));

    // Initialize WebGL Scene once
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#131d38');
      scene.fog = new THREE.FogExp2('#192242', 0.042);
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(
        45,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.1,
        100
      );
      camera.position.set(4.2, 2.7, 5.2);
      cameraRef.current = camera;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglError('Tu navegador no tiene WebGL activo para mostrar la casita 3D.');
        return;
      }
      const isSmallScreen = window.innerWidth < 768;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmallScreen ? 1.5 : 1.75));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const onContextLost = (e: Event) => {
        e.preventDefault();
        setWebglError('Se pausó la vista 3D por ahorro de energía del dispositivo.');
      };
      const onContextRestored = () => {
        setWebglError(null);
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.target.set(0, 1.25, 0);
      controls.minDistance = 2.4;
      controls.maxDistance = 12;
      controls.maxPolarAngle = Math.PI * 0.49;
      controlsRef.current = controls;

      // Lights
      const hemi = new THREE.HemisphereLight('#b9ccff', '#3a2216', 0.95);
      scene.add(hemi);
      ambientLightRef.current = hemi;

      const dirLight = new THREE.DirectionalLight('#fff2df', 1.6);
      dirLight.position.set(5, 8, 6);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.width = isSmallScreen ? 512 : 1024;
      dirLight.shadow.mapSize.height = isSmallScreen ? 512 : 1024;
      dirLight.shadow.camera.near = 1;
      dirLight.shadow.camera.far = 22;
      const d = 5;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;
      dirLight.shadow.bias = -0.001;
      scene.add(dirLight);
      dirLightRef.current = dirLight;

      const fillLight = new THREE.DirectionalLight('#fda4af', 0.45);
      fillLight.position.set(-5, 3, -4);
      scene.add(fillLight);

      // Gradient Sky Dome
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTopColor: { value: new THREE.Color('#0b1026') },
          uBottomColor: { value: new THREE.Color('#1f2c52') },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uBottomColor;
          varying vec3 vWorldPos;
          void main() {
            float h = clamp((vWorldPos.y + 4.0) / 34.0, 0.0, 1.0);
            vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.0, 1.0, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      const skyDome = new THREE.Mesh(new THREE.SphereGeometry(42, 32, 20), skyMat);
      scene.add(skyDome);
      skyMatRef.current = skyMat;

      // Soft Crescent/Full Moon with Warm Halo
      const moonGroup = new THREE.Group();
      moonGroup.position.set(-12, 11.5, -20);
      const moonDisc = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 20, 16),
        new THREE.MeshBasicMaterial({ color: '#fff8dc', fog: false })
      );
      const moonHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createSnowflakeTexture(),
          color: '#fde68a',
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      );
      moonHalo.scale.set(7.5, 7.5, 1);
      moonGroup.add(moonDisc, moonHalo);
      scene.add(moonGroup);
      moonGroupRef.current = moonGroup;

      // Snowy Winter Valley Horizon + Distant Pine Silhouettes
      const valleyGroup = new THREE.Group();
      const valleyGroundMat = new THREE.MeshStandardMaterial({
        color: '#dce8f7',
        roughness: 0.92,
      });
      const valleyGround = new THREE.Mesh(new THREE.CircleGeometry(38, 48), valleyGroundMat);
      valleyGround.rotation.x = -Math.PI / 2;
      valleyGround.position.y = -0.34;
      valleyGround.receiveShadow = true;
      valleyGroup.add(valleyGround);
      valleyGroundMatRef.current = valleyGroundMat;

      const pineLeafMat = new THREE.MeshStandardMaterial({ color: '#1b3b36', roughness: 0.9 });
      const pineSnowMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.7 });
      const pineConeGeo1 = new THREE.ConeGeometry(0.65, 1.4, 7);
      const pineConeGeo2 = new THREE.ConeGeometry(0.45, 1.0, 7);
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2 + (i % 2) * 0.14;
        const dist = 12.5 + (i % 3) * 2.4;
        const scale = 0.85 + (i % 4) * 0.28;
        const pine = new THREE.Group();
        const c1 = new THREE.Mesh(pineConeGeo1, pineLeafMat);
        c1.position.y = 0.6;
        const c2 = new THREE.Mesh(pineConeGeo2, pineSnowMat);
        c2.position.y = 1.25;
        pine.add(c1, c2);
        pine.position.set(Math.cos(angle) * dist, -0.34, Math.sin(angle) * dist);
        pine.scale.setScalar(scale);
        valleyGroup.add(pine);
      }
      scene.add(valleyGroup);

      const decorGroup = new THREE.Group();
      scene.add(decorGroup);
      decorGroupRef.current = decorGroup;

      const strokeGroup = new THREE.Group();
      scene.add(strokeGroup);
      strokeGroupRef.current = strokeGroup;

      const previewStrokeGroup = new THREE.Group();
      scene.add(previewStrokeGroup);
      previewStrokeGroupRef.current = previewStrokeGroup;

      const ghostGroup = new THREE.Group();
      ghostGroup.visible = false;
      scene.add(ghostGroup);
      ghostPreviewRef.current = ghostGroup;

      const gizmo = createTransformGizmo();
      gizmo.visible = false;
      scene.add(gizmo);
      gizmoRef.current = gizmo;

      const pMarker = new THREE.Group();
      const pOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 14, 14),
        new THREE.MeshBasicMaterial({ color: '#fb7185' })
      );
      const pHalo = new THREE.Mesh(
        new THREE.RingGeometry(0.11, 0.16, 20),
        new THREE.MeshBasicMaterial({
          color: '#fda4af',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        })
      );
      pHalo.rotation.x = Math.PI / 2;
      pMarker.add(pOrb, pHalo);
      pMarker.visible = false;
      scene.add(pMarker);
      partnerMarkerRef.current = pMarker;

      // Starry sky
      const starGeo = new THREE.BufferGeometry();
      const starCount = 240;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.45;
        const r = 24 + Math.random() * 10;
        starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = 2 + r * Math.cos(phi);
        starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const stars = new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({ color: '#fff8e7', size: 0.14, transparent: true, opacity: 0.8 })
      );
      scene.add(stars);

      // Snowfall particle system (IMPORTANT: initialize bounded drawRange immediately)
      const maxFlakes = 420;
      const snowGeo = new THREE.BufferGeometry();
      const snowPositions = new Float32Array(maxFlakes * 3);
      for (let i = 0; i < maxFlakes; i++) {
        snowPositions[i * 3] = (Math.random() - 0.5) * 14;
        snowPositions[i * 3 + 1] = Math.random() * 8;
        snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
      }
      snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
      snowGeo.setDrawRange(0, snowCountRef.current);
      const snowPoints = new THREE.Points(
        snowGeo,
        new THREE.PointsMaterial({
          map: createSnowflakeTexture(),
          size: 0.18,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      scene.add(snowPoints);
      snowSystemRef.current = snowPoints;

      // Pointer interactions
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downPos = { x: 0, y: 0 };
      let isPiping = false;
      type ActiveTransformDrag = {
        mode: 'move' | GizmoHandleType;
        itemId: string;
        startItem: PlacedDecorItem;
        workingItem: PlacedDecorItem;
        lastX: number;
        lastY: number;
        didChange: boolean;
      };
      let activeDrag: ActiveTransformDrag | null = null;
      let currentStrokePts: [number, number, number][] = [];
      let currentStrokeNorms: [number, number, number][] = [];
      let lastCursorSend = 0;
      let lastPreviewRebuild = 0;
      let lastSentPos: [number, number, number] | null = null;

      const updatePointer = (ev: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const raycastSurfaces = () => {
        const houseRes = houseResultRef.current;
        if (!houseRes) return null;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(houseRes.surfaces, false);
        return hits.length > 0 ? hits[0] : null;
      };

      const raycastDecor = () => {
        const dg = decorGroupRef.current;
        if (!dg) return null;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(dg.children, true);
        for (const h of hits) {
          if (h.object.userData?.decorId) {
            return String(h.object.userData.decorId);
          }
        }
        return null;
      };

      const raycastGizmo = (): GizmoHandleType | null => {
        const gizmo = gizmoRef.current;
        if (!gizmo || !gizmo.visible) return null;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(gizmo.children, true);
        for (const h of hits) {
          if (h.object.userData?.gizmoHandle) {
            return h.object.userData.gizmoHandle as GizmoHandleType;
          }
        }
        return null;
      };

      const findNearestDecorByScreenPos = (
        clientX: number,
        clientY: number,
        maxPx: number,
        onlyId?: string
      ): string | null => {
        const dg = decorGroupRef.current;
        if (!dg) return null;
        const rect = renderer.domElement.getBoundingClientRect();
        const proj = new THREE.Vector3();
        let bestId: string | null = null;
        let bestDist = maxPx;
        for (const child of dg.children) {
          const id = child.userData?.decorId ? String(child.userData.decorId) : null;
          if (!id) continue;
          if (onlyId && id !== onlyId) continue;
          proj.copy(child.position).project(camera);
          if (proj.z > 1) continue;
          const sx = rect.left + ((proj.x + 1) * 0.5) * rect.width;
          const sy = rect.top + ((-proj.y + 1) * 0.5) * rect.height;
          const dist = Math.hypot(sx - clientX, sy - clientY);
          if (dist < bestDist) {
            bestDist = dist;
            bestId = id;
          }
        }
        return bestId;
      };

      const syncGizmoToObj = (obj: THREE.Object3D, item: PlacedDecorItem) => {
        const gizmo = gizmoRef.current;
        if (!gizmo) return;
        gizmo.visible = true;
        gizmo.position.copy(obj.position);
        const distScale = Math.max(0.85, Math.min(1.55, camera.position.distanceTo(obj.position) * 0.17));
        gizmo.scale.setScalar(Math.max(distScale, item.scale || 1));
        const n = new THREE.Vector3(...item.normal).normalize();
        if ((item.orientationMode || 'surface') === 'upright') {
          const horizLen = Math.hypot(n.x, n.z);
          const baseYaw = horizLen > 0.05 ? Math.atan2(n.x, n.z) : 0;
          gizmo.quaternion.setFromEuler(new THREE.Euler(0, baseYaw, 0, 'YXZ'));
        } else {
          gizmo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
        }
      };

      const handlePointerDown = (ev: PointerEvent) => {
        cameraAnimRef.current.active = false;
        if (propsRef.current.isLobbyOpen) return;
        downPos = { x: ev.clientX, y: ev.clientY };
        updatePointer(ev);

        if (propsRef.current.selectedItemId) {
          const selItem = propsRef.current.decorations.find(
            (d) => d.id === propsRef.current.selectedItemId
          );
          if (selItem) {
            const gizmoHandle = raycastGizmo();
            if (gizmoHandle) {
              activeDrag = {
                mode: gizmoHandle,
                itemId: selItem.id,
                startItem: { ...selItem, position: [...selItem.position], normal: [...selItem.normal] },
                workingItem: { ...selItem, position: [...selItem.position], normal: [...selItem.normal] },
                lastX: ev.clientX,
                lastY: ev.clientY,
                didChange: false,
              };
              controls.enabled = false;
              return;
            }
            if (propsRef.current.toolMode === 'select' || propsRef.current.toolMode === 'orbit') {
              let hitId = raycastDecor();
              if (hitId !== selItem.id && ev.pointerType !== 'mouse') {
                hitId = findNearestDecorByScreenPos(ev.clientX, ev.clientY, 46, selItem.id);
              }
              if (hitId && hitId === selItem.id) {
                activeDrag = {
                  mode: 'move',
                  itemId: selItem.id,
                  startItem: { ...selItem, position: [...selItem.position], normal: [...selItem.normal] },
                  workingItem: { ...selItem, position: [...selItem.position], normal: [...selItem.normal] },
                  lastX: ev.clientX,
                  lastY: ev.clientY,
                  didChange: false,
                };
                controls.enabled = false;
                return;
              }
            }
          }
        }

        if (propsRef.current.toolMode === 'piping') {
          const hit = raycastSurfaces();
          if (hit && hit.face) {
            isPiping = true;
            controls.enabled = false;
            const n = hit.face.normal
              .clone()
              .transformDirection(hit.object.matrixWorld)
              .normalize();
            currentStrokePts = [[hit.point.x, hit.point.y, hit.point.z]];
            currentStrokeNorms = [[n.x, n.y, n.z]];
            if (propsRef.current.icingStyle === 'chips' && previewStrokeGroupRef.current) {
              const previewGrp = previewStrokeGroupRef.current;
              disposeObjectTree(previewGrp);
              previewGrp.clear();
              previewGrp.add(
                createIcingStrokeMesh({
                  id: 'preview_chips',
                  points: [
                    currentStrokePts[0],
                    [
                      currentStrokePts[0][0] + 0.002,
                      currentStrokePts[0][1] + 0.002,
                      currentStrokePts[0][2] + 0.002,
                    ],
                  ],
                  normals: [currentStrokeNorms[0], currentStrokeNorms[0]],
                  color: propsRef.current.icingColor,
                  sprinkleColor: propsRef.current.sprinkleColor,
                  width: propsRef.current.icingWidth,
                  style: 'chips',
                  drawnBy: '',
                  createdAt: 0,
                })
              );
            }
          }
        }
      };

      const handlePointerMove = (ev: PointerEvent) => {
        if (propsRef.current.isLobbyOpen) return;
        updatePointer(ev);
        const now = performance.now();
        const needsSurfaceHit =
          activeDrag?.mode === 'move' ||
          (isPiping && propsRef.current.toolMode === 'piping') ||
          (propsRef.current.toolMode === 'place' && ev.pointerType === 'mouse') ||
          (Boolean(propsRef.current.onCursorMove) && now - lastCursorSend > 1200);
        const hit = needsSurfaceHit ? raycastSurfaces() : null;

        // Live 60 FPS Direct 3D Gizmo / Drag Transformation
        if (activeDrag) {
          const dx = ev.clientX - activeDrag.lastX;
          const dy = ev.clientY - activeDrag.lastY;
          activeDrag.lastX = ev.clientX;
          activeDrag.lastY = ev.clientY;
          const w = activeDrag.workingItem;

          if (activeDrag.mode === 'move') {
            if (hit && hit.face) {
              const n = hit.face.normal
                .clone()
                .transformDirection(hit.object.matrixWorld)
                .normalize();
              w.position = [hit.point.x, hit.point.y, hit.point.z];
              w.normal = [n.x, n.y, n.z];
              activeDrag.didChange = true;
            }
          } else if (activeDrag.mode === 'spinY') {
            w.rotationY = (w.rotationY || 0) + dx * 0.016;
            activeDrag.didChange = true;
          } else if (activeDrag.mode === 'tiltXZ') {
            w.rotationX = (w.rotationX || 0) + dy * 0.014;
            w.rotationZ = (w.rotationZ || 0) + dx * 0.014;
            activeDrag.didChange = true;
          } else if (activeDrag.mode === 'scale') {
            w.scale = Math.max(0.4, Math.min(2.4, (w.scale || 1) - dy * 0.008));
            activeDrag.didChange = true;
          } else if (activeDrag.mode === 'depth') {
            const step = -dy * 0.0045;
            w.position = [
              w.position[0] + w.normal[0] * step,
              w.position[1] + w.normal[1] * step,
              w.position[2] + w.normal[2] * step,
            ];
            activeDrag.didChange = true;
          }

          const dg = decorGroupRef.current;
          const obj = dg?.children.find((c) => c.userData?.decorId === activeDrag!.itemId);
          if (obj) {
            applyDecorTransform(obj, w);
            syncGizmoToObj(obj, w);
          }
          return;
        }

        // Update ghost placement marker in place mode (pointer hover)
        const ghost = ghostPreviewRef.current;
        if (ghost) {
          if (propsRef.current.toolMode === 'place' && hit && hit.face && ev.pointerType === 'mouse') {
            const n = hit.face.normal
              .clone()
              .transformDirection(hit.object.matrixWorld)
              .normalize();
            const meta = DECOR_CATALOG.find((d) => d.type === propsRef.current.selectedDecorType);
            const ori: DecorOrientationMode = meta?.defaultOrientation || 'upright';
            ghost.visible = true;
            ghost.position.copy(hit.point);
            if (ori === 'upright') {
              const horizLen = Math.hypot(n.x, n.z);
              const baseYaw = horizLen > 0.05 ? Math.atan2(n.x, n.z) : 0;
              ghost.quaternion.setFromEuler(new THREE.Euler(0, baseYaw, 0, 'YXZ'));
            } else {
              ghost.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
            }
          } else {
            ghost.visible = false;
          }
        }

        if (now - lastCursorSend > 1200 && propsRef.current.onCursorMove) {
          const nextPos: [number, number, number] | null = hit
            ? [hit.point.x, hit.point.y, hit.point.z]
            : null;
          const movedEnough =
            (nextPos === null && lastSentPos !== null) ||
            (nextPos !== null &&
              (lastSentPos === null ||
                Math.hypot(
                  nextPos[0] - lastSentPos[0],
                  nextPos[1] - lastSentPos[1],
                  nextPos[2] - lastSentPos[2]
                ) > 0.25));
          if (movedEnough) {
            lastCursorSend = now;
            lastSentPos = nextPos;
            propsRef.current.onCursorMove(nextPos);
          }
        }

        if (isPiping && propsRef.current.toolMode === 'piping' && hit && hit.face) {
          const lastPt = currentStrokePts[currentStrokePts.length - 1];
          const dist = Math.hypot(
            hit.point.x - lastPt[0],
            hit.point.y - lastPt[1],
            hit.point.z - lastPt[2]
          );
          const minStep = propsRef.current.icingStyle === 'chips' ? 0.095 : 0.065;
          if (dist >= minStep) {
            const n = hit.face.normal
              .clone()
              .transformDirection(hit.object.matrixWorld)
              .normalize();
            currentStrokePts.push([hit.point.x, hit.point.y, hit.point.z]);
            currentStrokeNorms.push([n.x, n.y, n.z]);

            const previewGrp = previewStrokeGroupRef.current;
            if (previewGrp && now - lastPreviewRebuild >= 32) {
              lastPreviewRebuild = now;
              disposeObjectTree(previewGrp);
              previewGrp.clear();
              previewGrp.add(
                createIcingStrokeMesh({
                  id: 'preview',
                  points: currentStrokePts,
                  normals: currentStrokeNorms,
                  color: propsRef.current.icingColor,
                  sprinkleColor: propsRef.current.sprinkleColor,
                  width: propsRef.current.icingWidth,
                  style: propsRef.current.icingStyle,
                  drawnBy: '',
                  createdAt: 0,
                })
              );
            }
          }
        }
      };

      const handlePointerUp = (ev: PointerEvent) => {
        if (propsRef.current.isLobbyOpen) return;
        if (activeDrag) {
          const finished = activeDrag;
          activeDrag = null;
          controls.enabled = true;
          if (finished.didChange && propsRef.current.onTransformDecor) {
            const w = finished.workingItem;
            propsRef.current.onTransformDecor(finished.itemId, {
              position: w.position,
              normal: w.normal,
              rotationX: w.rotationX,
              rotationY: w.rotationY,
              rotationZ: w.rotationZ,
              scale: Number((w.scale || 1).toFixed(2)),
            });
          }
          return;
        }
        if (isPiping) {
          isPiping = false;
          controls.enabled = true;
          if (previewStrokeGroupRef.current) {
            disposeObjectTree(previewStrokeGroupRef.current);
            previewStrokeGroupRef.current.clear();
          }
          if (currentStrokePts.length === 1 && propsRef.current.icingStyle === 'chips') {
            const p = currentStrokePts[0];
            currentStrokePts.push([p[0] + 0.002, p[1] + 0.002, p[2] + 0.002]);
            currentStrokeNorms.push(currentStrokeNorms[0]);
          }
          if (currentStrokePts.length >= 2) {
            propsRef.current.onAddIcingStroke(currentStrokePts, currentStrokeNorms);
          }
          currentStrokePts = [];
          currentStrokeNorms = [];
          return;
        }

        const moved = Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y);
        if (moved > 8) return;

        // Only process taps that ended on the canvas element itself
        if (ev.target !== renderer.domElement) return;

        updatePointer(ev);
        const mode = propsRef.current.toolMode;

        if (mode === 'select' || mode === 'orbit') {
          let hitId = raycastDecor();
          if (!hitId && ev.pointerType !== 'mouse') {
            hitId = findNearestDecorByScreenPos(ev.clientX, ev.clientY, 36);
          }
          propsRef.current.onSelectItem(hitId);
          return;
        }

        if (mode === 'place') {
          const hit = raycastSurfaces();
          if (hit && hit.face) {
            const n = hit.face.normal
              .clone()
              .transformDirection(hit.object.matrixWorld)
              .normalize();
            propsRef.current.onPlaceDecor(
              [hit.point.x, hit.point.y, hit.point.z],
              [n.x, n.y, n.z]
            );
          }
        }
      };

      const dom = renderer.domElement;
      dom.addEventListener('pointerdown', handlePointerDown);
      dom.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);

      const resizeObserver = new ResizeObserver(() => {
        if (!container) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      let rafId = 0;
      const clock = new THREE.Clock();
      let prevTime = 0;
      const animate = () => {
        rafId = requestAnimationFrame(animate);
        if (document.hidden) return;

        const elapsed = clock.getElapsedTime();
        const dt = Math.min(0.05, Math.max(0.001, elapsed - prevTime));
        prevTime = elapsed;

        // Smooth camera preset interpolation
        const camAnim = cameraAnimRef.current;
        if (camAnim.active) {
          camera.position.lerp(camAnim.targetPos, 0.14);
          controls.target.lerp(camAnim.targetLook, 0.14);
          if (
            camera.position.distanceTo(camAnim.targetPos) < 0.02 &&
            controls.target.distanceTo(camAnim.targetLook) < 0.02
          ) {
            camera.position.copy(camAnim.targetPos);
            controls.target.copy(camAnim.targetLook);
            camAnim.active = false;
          }
        }

        // Gentle showcase turntable & smart framing while lobby modal is open or celebrating
        const isWide = renderer.domElement.clientWidth >= 768;
        if (propsRef.current.isLobbyOpen) {
          const desiredTarget = isWide
            ? new THREE.Vector3(0.45, 1.35, 0)
            : new THREE.Vector3(0, -0.45, 0);
          controls.target.lerp(desiredTarget, 0.08);
          // Frame house nicely further back on mobile/desktop during welcome screen
          const desiredRadius = isWide ? 8.2 : 9.4;
          const offset = camera.position.clone().sub(controls.target);
          const curRadius = offset.length();
          if (Math.abs(curRadius - desiredRadius) > 0.15) {
            offset.setLength(THREE.MathUtils.lerp(curRadius, desiredRadius, 0.08));
            camera.position.copy(controls.target).add(offset);
          }
          controls.autoRotate = true;
          controls.autoRotateSpeed = 0.75;
        } else if (propsRef.current.isCelebrating) {
          controls.target.lerp(new THREE.Vector3(0, 1.25, 0), 0.08);
          const desiredRadius = isWide ? 6.4 : 7.6;
          const offset = camera.position.clone().sub(controls.target);
          const curRadius = offset.length();
          if (Math.abs(curRadius - desiredRadius) > 0.15) {
            offset.setLength(THREE.MathUtils.lerp(curRadius, desiredRadius, 0.08));
            camera.position.copy(controls.target).add(offset);
          }
          controls.autoRotate = true;
          controls.autoRotateSpeed = 2.4;
        } else {
          controls.autoRotate = false;
        }
        controls.update();

        const hRes = houseResultRef.current;
        if (hRes) {
          for (const puff of hRes.smokePuffs) {
            const t = (elapsed * 0.28 + (puff.userData.offset || 0)) % 1;
            puff.position.y = puff.userData.baseY + t * 1.5;
            puff.position.x = puff.userData.baseX + Math.sin(elapsed * 1.4 + t * 5) * 0.14;
            puff.position.z = puff.userData.baseZ + Math.cos(elapsed * 1.1 + t * 4) * 0.08;
            puff.scale.setScalar(0.7 + t * 1.35);
          }

          for (const bulb of hRes.lightBulbs) {
            const mat = bulb.material as THREE.MeshStandardMaterial;
            const phase = bulb.userData.phase || 0;
            mat.emissiveIntensity = 0.7 + Math.sin(elapsed * 3.2 + phase) * 0.55;
          }

          hRes.interiorLight.intensity =
            (hRes.interiorLight.intensity > 1.5 ? 2.9 : 0.85) + Math.sin(elapsed * 7.5) * 0.22;
        }

        if (snowSystemRef.current && snowSystemRef.current.visible) {
          const posAttr = snowSystemRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
          const activeCount = Math.min(posAttr.count, snowCountRef.current);
          for (let i = 0; i < activeCount; i++) {
            let y = posAttr.getY(i) - 0.018;
            let x = posAttr.getX(i) + Math.sin(elapsed + i) * 0.003;
            if (y < 0) {
              y = 7.8;
              x = (Math.random() - 0.5) * 14;
            }
            posAttr.setXY(i, x, y);
          }
          posAttr.needsUpdate = true;
        }

        if (partnerMarkerRef.current && partnerMarkerRef.current.visible) {
          partnerMarkerRef.current.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.18);
        }

        // Animate 3D placement sparkle bursts
        const bursts = sparkleBurstsRef.current;
        for (let b = bursts.length - 1; b >= 0; b--) {
          const burst = bursts[b];
          burst.age += dt;
          const progress = burst.age / 0.55;
          if (progress >= 1) {
            scene.remove(burst.group);
            disposeObjectTree(burst.group);
            bursts.splice(b, 1);
          } else {
            burst.group.children.forEach((child, idx) => {
              const v = burst.velocities[idx];
              child.position.addScaledVector(v, dt);
              child.scale.setScalar(Math.max(0.01, (1 - progress) * 1.1));
            });
          }
        }

        renderer.render(scene, camera);
      };
      rafId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        dom.removeEventListener('webglcontextlost', onContextLost);
        dom.removeEventListener('webglcontextrestored', onContextRestored);
        dom.removeEventListener('pointerdown', handlePointerDown);
        dom.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        controls.dispose();
        decorCacheRef.current.clear();
        strokeCacheRef.current.clear();
        houseConfigSigRef.current = '';
        disposeObjectTree(scene);
        renderer.dispose();
        if (dom.parentNode === container) {
          container.removeChild(dom);
        }
      };
    }, []);

    // Smoothly re-center camera when leaving lobby into the studio
    useEffect(() => {
      if (!isLobbyOpen) {
        cameraAnimRef.current.targetLook.set(0, 1.25, 0);
        cameraAnimRef.current.targetPos.set(4.2, 2.7, 5.2);
        cameraAnimRef.current.active = true;
      }
    }, [isLobbyOpen]);

    // Update ghost mesh when selected candy/color changes
    useEffect(() => {
      const ghost = ghostPreviewRef.current;
      if (!ghost) return;
      disposeObjectTree(ghost);
      ghost.clear();

      const previewMesh = createDecorMesh({
        id: 'ghost',
        type: selectedDecorType,
        position: [0, 0, 0],
        normal: [0, 1, 0],
        rotationY: 0,
        scale: 1,
        color: selectedDecorColor,
        placedBy: '',
        createdAt: 0,
      });
      previewMesh.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh && m.material) {
          const mat = (m.material as THREE.MeshStandardMaterial).clone();
          mat.transparent = true;
          mat.opacity = 0.55;
          m.material = mat;
          m.castShadow = false;
        }
      });
      ghost.add(previewMesh);
    }, [selectedDecorType, selectedDecorColor]);

    // Rebuild house ONLY when houseConfig values actually change (prevents freezes on icing/decor sync!)
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      const nextSig = JSON.stringify(houseConfig);
      if (houseConfigSigRef.current === nextSig) return;
      houseConfigSigRef.current = nextSig;

      if (houseResultRef.current) {
        scene.remove(houseResultRef.current.group);
        disposeObjectTree(houseResultRef.current.group);
      }

      const built = buildGingerbreadHouse(houseConfig);
      scene.add(built.group);
      houseResultRef.current = built;

      const atmo = ATMOSPHERES.find((a) => a.id === houseConfig.atmosphere) || ATMOSPHERES[0];
      const isNight = houseConfig.lightingMode === 'night';
      scene.background = new THREE.Color(isNight ? atmo.skyTop : '#9bc5e8');
      scene.fog = new THREE.FogExp2(isNight ? atmo.fogColor : '#c7e0f4', 0.032);

      if (skyMatRef.current) {
        skyMatRef.current.uniforms.uTopColor.value.set(isNight ? atmo.skyTop : '#6caee3');
        skyMatRef.current.uniforms.uBottomColor.value.set(isNight ? atmo.skyBottom : '#d7ecfb');
      }
      if (moonGroupRef.current) {
        moonGroupRef.current.visible = isNight;
      }
      if (valleyGroundMatRef.current) {
        valleyGroundMatRef.current.color.set(isNight ? '#c8d6eb' : '#f1f5f9');
      }

      if (ambientLightRef.current) {
        ambientLightRef.current.color.set(isNight ? atmo.ambientColor : '#ffffff');
        ambientLightRef.current.intensity = isNight ? 0.95 : 1.55;
      }
      if (dirLightRef.current) {
        dirLightRef.current.intensity = isNight ? 1.55 : 2.3;
        dirLightRef.current.color.set(isNight ? '#ffe9cc' : '#fffaf0');
      }

      if (snowSystemRef.current) {
        const posAttr = snowSystemRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
        const count = Math.round((houseConfig.snowfallIntensity / 100) * posAttr.count);
        snowCountRef.current = count;
        snowSystemRef.current.visible = count > 0;
        snowSystemRef.current.geometry.setDrawRange(0, count);
      }
    }, [houseConfig]);

    // Incrementally sync placed decorations (avoids full rebuilds during icing/polling updates)
    useEffect(() => {
      const dg = decorGroupRef.current;
      const gizmo = gizmoRef.current;
      const scene = sceneRef.current;
      if (!dg) return;

      const cache = decorCacheRef.current;
      const hadInitial = seenDecorIdsRef.current.size > 0;
      const activeIds = new Set<string>();
      let selectedObj: THREE.Object3D | null = null;
      let selectedItemData: PlacedDecorItem | null = null;

      for (const item of decorations) {
        activeIds.add(item.id);
        const sig = `${item.type}|${item.color}|${item.scale}|${item.orientationMode || 'surface'}|${item.rotationX || 0}|${item.rotationY || 0}|${item.rotationZ || 0}|${item.position.join(',')}|${item.normal.join(',')}`;
        const existing = cache.get(item.id);
        let meshGroup: THREE.Group;

        if (existing && existing.sig === sig) {
          meshGroup = existing.group;
        } else {
          if (existing) {
            dg.remove(existing.group);
            disposeObjectTree(existing.group);
          }
          meshGroup = createDecorMesh(item);
          dg.add(meshGroup);
          cache.set(item.id, { sig, group: meshGroup });
        }

        if (item.id === selectedItemId) {
          selectedObj = meshGroup;
          selectedItemData = item;
        }
        if (!seenDecorIdsRef.current.has(item.id)) {
          seenDecorIdsRef.current.add(item.id);
          if (hadInitial && scene && Date.now() - item.createdAt < 10000) {
            const burstGrp = new THREE.Group();
            burstGrp.position.set(...item.position);
            const velocities: THREE.Vector3[] = [];
            const sparkGeo = new THREE.OctahedronGeometry(0.045, 0);
            for (let i = 0; i < 8; i++) {
              const ang = (i / 8) * Math.PI * 2;
              const spark = new THREE.Mesh(
                sparkGeo,
                new THREE.MeshBasicMaterial({
                  color: i % 2 === 0 ? '#fde68a' : '#fda4af',
                })
              );
              burstGrp.add(spark);
              velocities.push(
                new THREE.Vector3(
                  Math.cos(ang) * 0.85,
                  0.6 + (i % 3) * 0.35,
                  Math.sin(ang) * 0.85
                )
              );
            }
            scene.add(burstGrp);
            sparkleBurstsRef.current.push({ group: burstGrp, velocities, age: 0 });
          }
        }
      }

      for (const [id, entry] of cache.entries()) {
        if (!activeIds.has(id)) {
          dg.remove(entry.group);
          disposeObjectTree(entry.group);
          cache.delete(id);
        }
      }

      if (gizmo) {
        if (selectedObj && selectedItemData) {
          const cam = cameraRef.current;
          const distScale = cam
            ? Math.max(0.85, Math.min(1.55, cam.position.distanceTo(selectedObj.position) * 0.17))
            : 1;
          gizmo.visible = true;
          gizmo.position.copy(selectedObj.position);
          gizmo.scale.setScalar(Math.max(distScale, selectedItemData.scale || 1));
          const n = new THREE.Vector3(...selectedItemData.normal).normalize();
          if ((selectedItemData.orientationMode || 'surface') === 'upright') {
            const horizLen = Math.hypot(n.x, n.z);
            const baseYaw = horizLen > 0.05 ? Math.atan2(n.x, n.z) : 0;
            gizmo.quaternion.setFromEuler(new THREE.Euler(0, baseYaw, 0, 'YXZ'));
          } else {
            gizmo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
          }
        } else {
          gizmo.visible = false;
        }
      }
    }, [decorations, selectedItemId]);

    // Rebuild 3D icing strokes incrementally (only creates/disposes changed strokes)
    useEffect(() => {
      const sg = strokeGroupRef.current;
      if (!sg) return;
      const cache = strokeCacheRef.current;
      const activeIds = new Set<string>();

      for (const stroke of icingStrokes) {
        activeIds.add(stroke.id);
        const sig = `${stroke.style}|${stroke.color}|${stroke.sprinkleColor || ''}|${stroke.width}|${stroke.points.length}`;
        const existing = cache.get(stroke.id);
        if (!existing || existing.sig !== sig) {
          if (existing) {
            sg.remove(existing.group);
            disposeObjectTree(existing.group);
          }
          const grp = createIcingStrokeMesh(stroke);
          sg.add(grp);
          cache.set(stroke.id, { sig, group: grp });
        }
      }

      for (const [id, entry] of cache.entries()) {
        if (!activeIds.has(id)) {
          sg.remove(entry.group);
          disposeObjectTree(entry.group);
          cache.delete(id);
        }
      }
    }, [icingStrokes]);

    // Show partner 3D cursor marker tinted with their accent color
    useEffect(() => {
      const marker = partnerMarkerRef.current;
      if (!marker) return;
      const now = Date.now();
      const partner = participants.find(
        (p) => p.id !== myId && p.cursorPos && now - p.lastSeen < 25000
      );
      if (partner && partner.cursorPos) {
        marker.visible = true;
        marker.position.set(...partner.cursorPos);
        const orb = marker.children[0] as THREE.Mesh | undefined;
        if (orb && partner.accentColor) {
          (orb.material as THREE.MeshBasicMaterial).color.set(partner.accentColor);
        }
      } else {
        marker.visible = false;
      }
    }, [participants, myId]);

    const cursorClass =
      toolMode === 'place'
        ? 'cursor-crosshair'
        : toolMode === 'piping'
        ? 'cursor-cell'
        : toolMode === 'select'
        ? 'cursor-pointer'
        : 'cursor-grab active:cursor-grabbing';

    return (
      <div
        ref={containerRef}
        className={`relative h-full w-full touch-none select-none ${cursorClass}`}
      >
        {webglError && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#1b0d12]/90 p-6 text-center">
            <div className="max-w-xs rounded-3xl border border-white/15 bg-white/5 p-5">
              <p className="text-sm font-bold text-rose-100">{webglError}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-3 rounded-full bg-rose-500 px-4 py-2 text-xs font-extrabold text-white"
              >
                Recargar vista 3D
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
);

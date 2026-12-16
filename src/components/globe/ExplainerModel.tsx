import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';

/**
 * Small 3D teaching models (scripts/globe/blender/build_explainers.py, TASK_087) shown inside a
 * glossary entry: the air cells over one meridian, the Japan subduction wedge, and the Indian
 * monsoon block in July and January. The model turns slowly and its air and wind tubes carry
 * a gentle moving glow, so the direction of flow is something you watch rather than read.
 */

type ModelKey = 'circulation' | 'subduction' | 'monsoon';

const MODEL_FOR: Record<string, ModelKey> = {
  'hadley-cell': 'circulation',
  'subtropical-high': 'circulation',
  'trade-winds': 'circulation',
  westerlies: 'circulation',
  'polar-easterlies': 'circulation',
  'polar-front': 'circulation',
  coriolis: 'circulation',
  subduction: 'subduction',
  'ring-of-fire': 'subduction',
  convergent: 'subduction',
  'plate-PA': 'subduction',
  'plate-OK': 'subduction',
  tsunami: 'subduction',
  monsoon: 'monsoon',
  itcz: 'monsoon',
  'orographic-rain': 'monsoon',
  'rain-shadow': 'monsoon',
};

const FILES: Record<ModelKey, string> = {
  circulation: '/assets/globe/explain_circulation.glb',
  subduction: '/assets/globe/explain_subduction_japan.glb',
  monsoon: '/assets/globe/explain_monsoon_india.glb',
};

const CAPTION: Record<ModelKey, string> = {
  circulation: 'A slice of the atmosphere from pole to pole along 20° E. Height is stretched so the cells show.',
  subduction: 'A cut across the Japan Trench at 38° N: the Pacific Plate dives west under Japan. Height ×40.',
  monsoon: 'India in July and January: the winds reverse with the seasons. Height ×15.',
};

const LABELS: Record<string, string> = {
  Label_Anchor_0: 'Equator: air rises',
  Label_Anchor_30N: '30° N: air sinks',
  Label_Anchor_30S: '30° S: air sinks',
  Label_Anchor_60N: '60° N: polar front',
  Label_Anchor_60S: '60° S: polar front',
  Label_Anchor_Trench: 'Japan Trench',
  Label_Anchor_Arc: 'Volcanoes',
  Label_Anchor_Slab100km: 'Slab ~100 km down',
  Label_Anchor_Ghats: 'Western Ghats',
  Label_Anchor_Deccan: 'Rain shadow',
  Label_Anchor_Tibet: 'Tibetan Plateau',
  Label_Anchor_ITCZ_July: 'Rain belt, July',
  Label_Anchor_ITCZ_Jan: 'Rain belt, January',
};

export function explainerFor(conceptId: string): ModelKey | null {
  return MODEL_FOR[conceptId] ?? null;
}

const FLOW_NAME = /^(Flow_|Arrow_|Cell_)/;
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Adds a soft travelling glow along a tube's length (its u coordinate runs 0 → 1). */
function flowMaterial(base: THREE.MeshStandardMaterial, time: { value: number }, phase: number) {
  const m = base.clone();
  m.transparent = true;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFlowTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlowUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlowUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlowTime;\nvarying vec2 vFlowUv;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float fw = fract(vFlowUv.x * 4.0 - uFlowTime * 0.22 + ${phase.toFixed(3)});
        float glow = smoothstep(0.0, 0.18, fw) * (1.0 - smoothstep(0.18, 0.55, fw));
        totalEmissiveRadiance += diffuseColor.rgb * glow * 0.9;`
      );
  };
  m.customProgramCacheKey = () => 'tark-explainer-flow';
  return m;
}

function Model({
  model,
  season,
  overlay,
}: {
  model: ModelKey;
  season: 'july' | 'january';
  overlay: React.RefObject<HTMLDivElement | null>;
}) {
  const gltf = useGLTF(FILES[model]);
  const time = useRef({ value: 0 });
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);

  const { scene, anchors, fades } = useMemo(() => {
    const root = gltf.scene.clone(true);
    const anchors: { name: string; pos: THREE.Vector3 }[] = [];
    const fades: { group: THREE.Object3D; season: 'july' | 'january' }[] = [];
    let k = 0;
    root.traverse((o) => {
      if (o.name === 'Monsoon_July') fades.push({ group: o, season: 'july' });
      if (o.name === 'Monsoon_January') fades.push({ group: o, season: 'january' });
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        const base = mesh.material as THREE.MeshStandardMaterial;
        if (o.name === 'Exaggeration_Note') {
          o.visible = false; // the caption states it in readable type
          return;
        }
        mesh.material = FLOW_NAME.test(o.name) ? flowMaterial(base, time.current, (k++ * 0.37) % 1) : (() => {
          const m = base.clone();
          m.transparent = true;
          return m;
        })();
      }
    });
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (LABELS[o.name]) anchors.push({ name: o.name, pos: o.getWorldPosition(new THREE.Vector3()) });
    });
    return { scene: root, anchors, fades };
  }, [gltf]);

  // Frame the model. The circulation slice is a flat cut through the globe, so it is viewed
  // face on (from the east); the two blocks are viewed from above their own patch of ground.
  const { group, view } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const centre = box.getCenter(new THREE.Vector3());
    const out = centre.clone().normalize();
    const east = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), out).normalize();
    const north = new THREE.Vector3().crossVectors(out, east).normalize();
    // Circulation: face on to the slice. Subduction: from the south, looking at the cut face,
    // so the slab is seen diving. Monsoon: from above and a little south of India.
    const eye =
      model === 'circulation'
        ? east
        : model === 'subduction'
        ? north.clone().multiplyScalar(-1).addScaledVector(out, 0.45).normalize()
        : out.clone().add(new THREE.Vector3(0, -0.55, 0)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(eye, new THREE.Vector3(0, 0, 1));
    const g = new THREE.Group();
    g.quaternion.copy(q);
    g.position.copy(centre.clone().applyQuaternion(q).multiplyScalar(-1));
    const size = box.getSize(new THREE.Vector3()).length();
    return { group: g, view: size };
  }, [scene, model]);

  useEffect(() => {
    camera.position.set(0, 0, view * (model === 'monsoon' ? 1.35 : 1.0));
    camera.near = view / 100;
    camera.far = view * 10;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, view, model]);

  // Labels are plain DOM placed every frame (no portals, so switching entries cannot race React)
  const labelEls = useRef<HTMLSpanElement[]>([]);
  useEffect(() => {
    const host = overlay.current;
    if (!host) return;
    labelEls.current = anchors.map((a) => {
      const el = document.createElement('span');
      el.textContent = LABELS[a.name];
      el.className =
        'absolute left-0 top-0 whitespace-nowrap rounded-[5px] bg-[rgba(5,11,26,0.78)] px-1.5 py-0.5 font-sans text-[11px] text-[#f4ecd8] transition-opacity duration-300';
      host.appendChild(el);
      return el;
    });
    return () => {
      for (const el of labelEls.current) el.remove();
      labelEls.current = [];
    };
  }, [anchors, overlay]);
  const v = useMemo(() => new THREE.Vector3(), []);

  const opacity = useRef<Record<string, number>>({ july: 1, january: 0 });
  useFrame((_, dt) => {
    group.updateMatrixWorld();
    anchors.forEach((a, i) => {
      const el = labelEls.current[i];
      if (!el) return;
      const hidden = model === 'monsoon' && a.name === (season === 'july' ? 'Label_Anchor_ITCZ_Jan' : 'Label_Anchor_ITCZ_July');
      v.copy(a.pos).applyMatrix4(group.matrixWorld).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.opacity = hidden ? '0' : '1';
    });
    const step = Math.min(dt, 0.1);
    if (!prefersReducedMotion()) time.current.value += step;
    for (const f of fades) {
      const target = f.season === season ? 1 : 0;
      const cur = opacity.current[f.season] ?? target;
      const next = cur + (target - cur) * Math.min(1, step * 4);
      opacity.current[f.season] = next;
      f.group.visible = next > 0.02;
      f.group.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m) m.opacity = next;
      });
    }
  });

  return (
    <primitive object={group}>
      <primitive object={scene} />
    </primitive>
  );
}

export default function ExplainerModel({ conceptId }: { conceptId: string }) {
  const model = explainerFor(conceptId);
  const [season, setSeason] = useState<'july' | 'january'>('july');
  const overlay = useRef<HTMLDivElement | null>(null);
  if (!model) return null;
  return (
    <figure data-testid="concept-explainer" className="mt-5 rounded-[10px] border border-[rgba(224,208,171,0.14)] bg-[#050b1a] overflow-hidden">
      <div className="relative h-[230px]">
        <Canvas dpr={[1, 1.5]} camera={{ fov: 32 }} gl={{ antialias: true, alpha: true }}>
          <hemisphereLight args={['#dfe9ff', '#1a1208', 0.9]} />
          <directionalLight position={[2, 3, 4]} intensity={1.6} />
          <Suspense fallback={null}>
            <Model model={model} season={season} overlay={overlay} />
          </Suspense>
          <OrbitControls enablePan={false} enableZoom={false} autoRotate={!prefersReducedMotion()} autoRotateSpeed={0.5} minPolarAngle={Math.PI * 0.25} maxPolarAngle={Math.PI * 0.75} minAzimuthAngle={-0.6} maxAzimuthAngle={0.6} />
        </Canvas>
        <div ref={overlay} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />
        {model === 'monsoon' && (
          <div role="group" aria-label="Season" className="absolute top-2 right-2 flex gap-1 p-1 rounded-[8px] bg-[rgba(5,11,26,0.85)]">
            {(['july', 'january'] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={season === s}
                onClick={() => setSeason(s)}
                className={`h-8 px-2.5 rounded-[6px] font-sans text-[13px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e0d0ab] ${
                  season === s ? 'bg-[#e0d0ab] text-[#050b1a] font-semibold' : 'text-[#b5c1d1] hover:text-[#f4ecd8]'
                }`}
              >
                {s === 'july' ? 'July' : 'January'}
              </button>
            ))}
          </div>
        )}
      </div>
      <figcaption className="px-3 py-2 font-sans text-[13px] leading-[1.45] text-[#8fa0b8]">{CAPTION[model]}</figcaption>
    </figure>
  );
}

import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { haloFragment, haloVertex, orbFragment, orbVertex, particleFragment, particleVertex } from './orbShaders';
import type { OrbMood } from '../../state/ui';

/**
 * The RE:START Pulse — a translucent, breathing orb with flowing energy,
 * layered rings and drifting particles. Colour and energy follow the
 * person's progress: calm mint, brighter after wins, warm while adapting,
 * and a gentle pulse for comebacks. It never turns red.
 */

const PALETTE: Record<OrbMood, { core: string; rim: string; accent: string; intensity: number; amp: number; speed: number }> = {
  calm: { core: '#123029', rim: '#B8F3D2', accent: '#D5FF78', intensity: 0.9, amp: 0.085, speed: 1 },
  bright: { core: '#1a4536', rim: '#D5FF78', accent: '#F5F4ED', intensity: 1.45, amp: 0.1, speed: 1.4 },
  warm: { core: '#3a2b22', rim: '#F4B99D', accent: '#F5F4ED', intensity: 1.15, amp: 0.095, speed: 1.15 },
  pulse: { core: '#1b4a3a', rim: '#B8F3D2', accent: '#D5FF78', intensity: 1.6, amp: 0.11, speed: 1.3 },
};

/** Window-wide pointer so the orb reacts even when the cursor is over text. */
const pointer = { x: 0, y: 0 };
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    },
    { passive: true },
  );
}

interface SceneProps {
  mood: OrbMood;
  still: boolean;
  hovered: React.MutableRefObject<boolean>;
  detail: number;
  particles: number;
}

function Scene({ mood, still, hovered, detail, particles }: SceneProps) {
  const group = useRef<THREE.Group>(null);
  const orb = useRef<THREE.Mesh>(null);
  const rings = useRef<THREE.Group>(null);
  const target = PALETTE[mood];

  const orbUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAmp: { value: 0.085 },
      uPulse: { value: 0 },
      uCore: { value: new THREE.Color(PALETTE.calm.core) },
      uRim: { value: new THREE.Color(PALETTE.calm.rim) },
      uAccent: { value: new THREE.Color(PALETTE.calm.accent) },
      uIntensity: { value: 0.9 },
    }),
    [],
  );
  const haloUniforms = useMemo(() => ({ uColor: { value: new THREE.Color('#B8F3D2') }, uIntensity: { value: 0.55 } }), []);
  const particleUniforms = useMemo(() => ({ uTime: { value: 0 }, uSize: { value: 2.2 * Math.min(2, window.devicePixelRatio || 1) }, uColor: { value: new THREE.Color('#D5FF78') } }), []);

  const particleGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(particles * 3);
    const seed = new Float32Array(particles);
    for (let i = 0; i < particles; i++) {
      const r = 1.3 + Math.pow(Math.random(), 1.4) * 1.1;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.75;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      seed[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    return g;
  }, [particles]);

  const tmpCore = useMemo(() => new THREE.Color(), []);
  const tmpRim = useMemo(() => new THREE.Color(), []);
  const tmpAccent = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const speed = still ? 0.15 : target.speed;
    orbUniforms.uTime.value += dt * speed;
    particleUniforms.uTime.value += dt * (still ? 0.1 : 1);

    // ease colours toward the current mood
    const k = 1 - Math.pow(0.02, dt);
    tmpCore.set(target.core);
    tmpRim.set(target.rim);
    tmpAccent.set(target.accent);
    orbUniforms.uCore.value.lerp(tmpCore, k);
    orbUniforms.uRim.value.lerp(tmpRim, k);
    orbUniforms.uAccent.value.lerp(tmpAccent, k);
    haloUniforms.uColor.value.lerp(tmpRim, k);
    particleUniforms.uColor.value.lerp(mood === 'warm' ? tmpRim : tmpAccent, k * 0.5);

    const pulse = mood === 'pulse' && !still ? 0.5 + 0.5 * Math.sin(t * 2.4) : 0;
    const hover = hovered.current ? 1 : 0;
    orbUniforms.uPulse.value = pulse;
    orbUniforms.uIntensity.value += (target.intensity + hover * 0.35 + pulse * 0.3 - orbUniforms.uIntensity.value) * k;
    orbUniforms.uAmp.value += (target.amp + hover * 0.03 - orbUniforms.uAmp.value) * k;
    haloUniforms.uIntensity.value += (0.5 + target.intensity * 0.25 + pulse * 0.35 + hover * 0.15 - haloUniforms.uIntensity.value) * k;

    if (group.current) {
      const g = group.current;
      const px = still ? 0 : pointer.x;
      const py = still ? 0 : pointer.y;
      g.rotation.y += (px * 0.45 - g.rotation.y) * k * 0.6;
      g.rotation.x += (-py * 0.3 - g.rotation.x) * k * 0.6;
      g.position.y = still ? 0 : Math.sin(t * 0.7) * 0.07;
      g.position.x += (px * 0.12 - g.position.x) * k * 0.4;
      const s = 1 + hover * 0.05 + pulse * 0.03;
      g.scale.setScalar(g.scale.x + (s - g.scale.x) * k);
    }
    if (orb.current) orb.current.rotation.y += dt * 0.12 * speed;
    if (rings.current) {
      rings.current.children.forEach((c, i) => {
        c.rotation.z += dt * (0.05 + i * 0.03) * (i % 2 ? -1 : 1) * speed;
      });
    }
  });

  return (
    <group ref={group}>
      <mesh position={[0, 0, -1.2]} renderOrder={0}>
        <planeGeometry args={[7.5, 7.5]} />
        <shaderMaterial
          vertexShader={haloVertex}
          fragmentShader={haloFragment}
          uniforms={haloUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <mesh
        ref={orb}
        onPointerOver={() => (hovered.current = true)}
        onPointerOut={() => (hovered.current = false)}
        renderOrder={2}
      >
        <icosahedronGeometry args={[1, detail]} />
        <shaderMaterial vertexShader={orbVertex} fragmentShader={orbFragment} uniforms={orbUniforms} transparent depthWrite={false} />
      </mesh>

      {/* inner luminous core */}
      <mesh renderOrder={1}>
        <sphereGeometry args={[0.42, 32, 32]} />
        <meshBasicMaterial color="#D5FF78" transparent opacity={0.16} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>

      <group ref={rings}>
        {[
          { r: 1.45, tilt: [1.25, 0.2, 0], o: 0.34 },
          { r: 1.68, tilt: [1.05, -0.5, 0.3], o: 0.2 },
          { r: 1.92, tilt: [1.45, 0.6, -0.2], o: 0.12 },
        ].map((ring, i) => (
          <mesh key={i} rotation={ring.tilt as [number, number, number]}>
            <torusGeometry args={[ring.r, 0.0045, 8, 220]} />
            <meshBasicMaterial color="#B8F3D2" transparent opacity={ring.o} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        ))}
      </group>

      <points geometry={particleGeo} renderOrder={3}>
        <shaderMaterial
          vertexShader={particleVertex}
          fragmentShader={particleFragment}
          uniforms={particleUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}

export interface WellnessOrb3DProps {
  mood?: OrbMood;
  still?: boolean;
  quality?: 'high' | 'low';
  className?: string;
}

export default function WellnessOrb3D({ mood = 'calm', still = false, quality = 'high', className }: WellnessOrb3DProps) {
  const hovered = useRef(false);
  const mobile = typeof window !== 'undefined' && window.innerWidth < 720;
  const low = quality === 'low' || mobile;
  return (
    <div className={className} aria-hidden="true">
      <Canvas
        dpr={[1, low ? 1.5 : 1.8]}
        camera={{ position: [0, 0, 5.2], fov: 38 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ width: '100%', height: '100%' }}
      >
        <Scene mood={mood} still={still} hovered={hovered} detail={low ? 28 : 56} particles={low ? 160 : 340} />
      </Canvas>
    </div>
  );
}

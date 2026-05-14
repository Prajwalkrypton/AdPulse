import { useRef, Suspense, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Stars, MeshDistortMaterial } from "@react-three/drei";
import * as THREE from "three";

// ── Neural Orb — overview hero ────────────────────────────────────────────────

function DistortSphere() {
  const mesh  = useRef<THREE.Mesh>(null);
  const ring1 = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (mesh.current)  mesh.current.rotation.y  = t * 0.12;
    if (ring1.current) ring1.current.rotation.z = t * 0.25;
    if (ring2.current) ring2.current.rotation.z = -t * 0.18;
  });

  return (
    <Float speed={1.8} rotationIntensity={0.3} floatIntensity={0.7}>
      {/* Core sphere */}
      <mesh ref={mesh}>
        <sphereGeometry args={[1.5, 64, 64]} />
        <MeshDistortMaterial
          color="#10b981"
          distort={0.42}
          speed={2.2}
          roughness={0.08}
          metalness={0.75}
          emissive="#064e3b"
          emissiveIntensity={0.45}
        />
      </mesh>

      {/* Orbit ring 1 */}
      <mesh ref={ring1} rotation-x={Math.PI / 2.6}>
        <torusGeometry args={[2.2, 0.014, 16, 120]} />
        <meshStandardMaterial
          color="#34d399"
          emissive="#34d399"
          emissiveIntensity={2.8}
          transparent
          opacity={0.75}
        />
      </mesh>

      {/* Orbit ring 2 — tilted differently */}
      <mesh ref={ring2} rotation-x={Math.PI / 1.5} rotation-y={Math.PI / 4}>
        <torusGeometry args={[2.5, 0.008, 16, 120]} />
        <meshStandardMaterial
          color="#6366f1"
          emissive="#6366f1"
          emissiveIntensity={2}
          transparent
          opacity={0.45}
        />
      </mesh>
    </Float>
  );
}

export function NeuralOrb({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas
        gl={{ antialias: true, alpha: true }}
        camera={{ position: [0, 0, 5.5], fov: 42 }}
        dpr={[1, 2]}
      >
        <ambientLight intensity={0.25} />
        <spotLight position={[6, 5, 5]}  intensity={3}   color="#10b981" />
        <spotLight position={[-4, -3, 4]} intensity={0.9} color="#6366f1" />
        <pointLight  position={[0, 0, 3]}  intensity={1.2} color="#a7f3d0" />
        <Suspense fallback={null}>
          <DistortSphere />
          <Stars radius={28} depth={14} count={600} factor={1.6} fade speed={0.4} />
        </Suspense>
      </Canvas>
    </div>
  );
}

// ── Floating Crystal — billing pro card ───────────────────────────────────────

function CrystalMesh() {
  const outer = useRef<THREE.Mesh>(null);
  const inner = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (outer.current) {
      outer.current.rotation.y = t * 0.5;
      outer.current.rotation.x = Math.sin(t * 0.4) * 0.22;
    }
    if (inner.current) inner.current.rotation.y = -t * 0.9;
  });

  return (
    <Float speed={3} floatIntensity={1.1} rotationIntensity={0.15}>
      {/* Outer shell */}
      <mesh ref={outer}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#10b981"
          emissive="#065f46"
          emissiveIntensity={0.55}
          roughness={0.05}
          metalness={0.85}
          transparent
          opacity={0.82}
          wireframe={false}
        />
      </mesh>

      {/* Inner glowing core */}
      <mesh ref={inner} scale={0.52}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#34d399"
          emissive="#34d399"
          emissiveIntensity={3}
          transparent
          opacity={0.95}
        />
      </mesh>

      {/* Halo ring */}
      <mesh rotation-x={Math.PI / 2}>
        <torusGeometry args={[1.5, 0.018, 16, 80]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#fbbf24"
          emissiveIntensity={1.5}
          transparent
          opacity={0.55}
        />
      </mesh>
    </Float>
  );
}

export function FloatingCrystal({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas
        gl={{ antialias: true, alpha: true }}
        camera={{ position: [0, 0, 4.5], fov: 42 }}
        dpr={[1, 2]}
      >
        <ambientLight intensity={0.4} />
        <spotLight position={[3, 4, 3]}   intensity={5}   color="#10b981" />
        <spotLight position={[-2, -2, 3]}  intensity={1.5} color="#34d399" />
        <pointLight  position={[0, 0, 2]}  intensity={2}   color="#fbbf24" />
        <Suspense fallback={null}>
          <CrystalMesh />
        </Suspense>
      </Canvas>
    </div>
  );
}

// ── Data Particles — background accent ───────────────────────────────────────

function ParticlesMesh() {
  const pts = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const count = 280;
    const arr   = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3]     = (Math.random() - 0.5) * 12;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 12;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    if (!pts.current) return;
    pts.current.rotation.y = clock.elapsedTime * 0.025;
    pts.current.rotation.x = clock.elapsedTime * 0.012;
  });

  return (
    <points ref={pts}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.055} color="#34d399" transparent opacity={0.45} sizeAttenuation />
    </points>
  );
}

export function DataParticles({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas
        gl={{ antialias: true, alpha: true }}
        camera={{ position: [0, 0, 6], fov: 50 }}
        dpr={[1, 2]}
      >
        <Suspense fallback={null}>
          <ParticlesMesh />
        </Suspense>
      </Canvas>
    </div>
  );
}

// ── AI Chip — workflow / ads ──────────────────────────────────────────────────

function ChipMesh() {
  const group = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!group.current) return;
    group.current.rotation.y = clock.elapsedTime * 0.35;
    group.current.rotation.x = Math.sin(clock.elapsedTime * 0.5) * 0.15;
  });

  return (
    <Float speed={2} floatIntensity={0.6}>
      <group ref={group}>
        {/* Main chip body */}
        <mesh>
          <boxGeometry args={[2, 0.25, 2]} />
          <meshStandardMaterial
            color="#1a1a2e"
            emissive="#10b981"
            emissiveIntensity={0.15}
            roughness={0.2}
            metalness={0.95}
          />
        </mesh>
        {/* Circuit traces — top */}
        {[[-0.6, 0.14, 0], [0, 0.14, -0.6], [0.6, 0.14, 0], [0, 0.14, 0.6]].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]}>
            <boxGeometry args={[0.08, 0.04, 0.8]} />
            <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={3} />
          </mesh>
        ))}
        {/* Corner pins */}
        {[[-0.85, 0, -0.85], [0.85, 0, -0.85], [0.85, 0, 0.85], [-0.85, 0, 0.85]].map(([x, y, z], i) => (
          <mesh key={`pin-${i}`} position={[x, y, z]}>
            <cylinderGeometry args={[0.06, 0.06, 0.4, 8]} />
            <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={1.5} metalness={1} roughness={0} />
          </mesh>
        ))}
        {/* Center glow dot */}
        <mesh>
          <sphereGeometry args={[0.25, 16, 16]} />
          <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={4} transparent opacity={0.9} />
        </mesh>
      </group>
    </Float>
  );
}

export function AIChip({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas
        gl={{ antialias: true, alpha: true }}
        camera={{ position: [0, 2.5, 4], fov: 40 }}
        dpr={[1, 2]}
      >
        <ambientLight intensity={0.4} />
        <spotLight position={[4, 6, 4]}  intensity={3}   color="#10b981" />
        <spotLight position={[-3, -3, 3]} intensity={1.2} color="#6366f1" />
        <pointLight  position={[0, 2, 2]}  intensity={1.5} color="#a7f3d0" />
        <Suspense fallback={null}>
          <ChipMesh />
          <Stars radius={15} depth={8} count={200} factor={1} fade speed={0.3} />
        </Suspense>
      </Canvas>
    </div>
  );
}

// ── Product Cube — products page ──────────────────────────────────────────────

function ProductCubeMesh() {
  const box   = useRef<THREE.Mesh>(null);
  const ring  = useRef<THREE.Mesh>(null);
  const group = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (box.current) {
      box.current.rotation.y = t * 0.3;
      box.current.rotation.x = Math.sin(t * 0.25) * 0.2;
    }
    if (ring.current)  ring.current.rotation.z = t * 0.4;
    if (group.current) group.current.rotation.y = t * 0.08;
  });

  const orbitPositions: [number, number, number][] = [
    [2, 0, 0], [-2, 0, 0], [0, 2, 0], [0, -2, 0],
    [1.4, 1.4, 0], [-1.4, 1.4, 0],
  ];
  const orbitColors = ["#10b981","#fbbf24","#6366f1","#ec4899","#34d399","#f97316"];

  return (
    <Float speed={1.5} floatIntensity={0.5}>
      <group ref={group}>
        {/* Central box */}
        <mesh ref={box}>
          <boxGeometry args={[1.6, 1.6, 1.6]} />
          <meshStandardMaterial
            color="#10b981"
            emissive="#064e3b"
            emissiveIntensity={0.4}
            roughness={0.1}
            metalness={0.9}
          />
        </mesh>

        {/* Edge glow ring */}
        <mesh ref={ring} rotation-x={Math.PI / 2}>
          <torusGeometry args={[2.0, 0.012, 16, 100]} />
          <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={3} transparent opacity={0.7} />
        </mesh>

        {/* Orbiting feature spheres */}
        {orbitPositions.map((pos, i) => (
          <mesh key={i} position={pos}>
            <sphereGeometry args={[0.18, 16, 16]} />
            <meshStandardMaterial color={orbitColors[i]} emissive={orbitColors[i]} emissiveIntensity={1.8} transparent opacity={0.85} />
          </mesh>
        ))}
      </group>
    </Float>
  );
}

export function ProductCube({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas gl={{ antialias: true, alpha: true }} camera={{ position: [0, 1.5, 5], fov: 42 }} dpr={[1, 2]}>
        <ambientLight intensity={0.3} />
        <spotLight position={[5, 6, 5]}   intensity={3}   color="#10b981" />
        <spotLight position={[-4, -3, 3]}  intensity={1}   color="#6366f1" />
        <pointLight  position={[0, 0, 3]}  intensity={1.5} color="#fbbf24" />
        <Suspense fallback={null}>
          <ProductCubeMesh />
          <Stars radius={20} depth={10} count={300} factor={1.2} fade speed={0.4} />
        </Suspense>
      </Canvas>
    </div>
  );
}

// ── Hologram Screen — ad studio ───────────────────────────────────────────────

function HologramMesh() {
  const screen  = useRef<THREE.Mesh>(null);
  const scanRef = useRef<THREE.Mesh>(null);
  const group   = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (group.current) {
      group.current.rotation.y = Math.sin(t * 0.4) * 0.25;
      group.current.rotation.x = Math.sin(t * 0.3) * 0.08;
    }
    if (scanRef.current) {
      scanRef.current.position.y = Math.sin(t * 1.5) * 0.7;
    }
  });

  return (
    <Float speed={1.8} floatIntensity={0.6} rotationIntensity={0.1}>
      <group ref={group}>
        {/* Main screen frame */}
        <mesh ref={screen}>
          <boxGeometry args={[3.2, 2, 0.06]} />
          <meshStandardMaterial color="#0d1117" emissive="#10b981" emissiveIntensity={0.08} roughness={0.2} metalness={0.9} />
        </mesh>

        {/* Screen face glow */}
        <mesh position={[0, 0, 0.04]}>
          <planeGeometry args={[3.0, 1.85]} />
          <meshStandardMaterial color="#0a1628" emissive="#10b981" emissiveIntensity={0.12} transparent opacity={0.9} />
        </mesh>

        {/* Horizontal scan line */}
        <mesh ref={scanRef} position={[0, 0, 0.06]}>
          <planeGeometry args={[2.9, 0.03]} />
          <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={4} transparent opacity={0.7} />
        </mesh>

        {/* Corner accent marks */}
        {([[-1.5, 0.9], [1.5, 0.9], [-1.5, -0.9], [1.5, -0.9]] as [number,number][]).map(([x, y], i) => (
          <mesh key={i} position={[x, y, 0.07]}>
            <boxGeometry args={[0.12, 0.02, 0.01]} />
            <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={5} />
          </mesh>
        ))}

        {/* Side panels */}
        {[-1.8, 1.8].map((x, i) => (
          <mesh key={`side-${i}`} position={[x, 0, 0]}>
            <boxGeometry args={[0.25, 1.4, 0.05]} />
            <meshStandardMaterial
              color="#10b981" emissive="#10b981" emissiveIntensity={0.3}
              roughness={0.1} metalness={0.95} transparent opacity={0.8}
            />
          </mesh>
        ))}

        {/* Floating data dots above */}
        {[[-0.8, 1.4], [0, 1.5], [0.8, 1.4]].map(([x, y], i) => (
          <mesh key={`dot-${i}`} position={[x, y, 0]}>
            <sphereGeometry args={[0.06, 8, 8]} />
            <meshStandardMaterial
              color={["#10b981","#6366f1","#fbbf24"][i]}
              emissive={["#10b981","#6366f1","#fbbf24"][i]}
              emissiveIntensity={3}
            />
          </mesh>
        ))}
      </group>
    </Float>
  );
}

export function HologramScreen({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas gl={{ antialias: true, alpha: true }} camera={{ position: [0, 0, 5], fov: 42 }} dpr={[1, 2]}>
        <ambientLight intensity={0.2} />
        <spotLight position={[4, 4, 4]}   intensity={2.5} color="#10b981" />
        <spotLight position={[-3, -2, 3]}  intensity={1}   color="#6366f1" />
        <pointLight  position={[0, 1, 2]}  intensity={1.5} color="#34d399" />
        <Suspense fallback={null}>
          <HologramMesh />
        </Suspense>
      </Canvas>
    </div>
  );
}
// ── Social Graph — Twitter analytics ─────────────────────────────────────────

const NODE_POSITIONS: [number, number, number][] = [
  [0, 0, 0], [2.2, 0.8, 0.5], [-2.1, 0.6, -0.4],
  [0.6, -2, 0.3], [-0.5, 2.1, -0.6], [1.8, -1.4, 0.8],
  [-1.6, -1.5, 0.6], [0.2, 0.4, 2.2], [-0.3, -0.2, -2.1],
];
const EDGES: [number, number][] = [
  [0,1],[0,2],[0,3],[0,4],[0,7],[1,5],[2,6],[3,5],[4,2],[7,8],
];
const NODE_COLORS = ["#10b981","#1d9bf0","#6366f1","#f59e0b","#ec4899","#34d399","#60a5fa","#a78bfa","#fb923c"];

function SocialGraphMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const edgeRefs = useRef<THREE.Line[]>([]);

  const nodePositionVectors = useMemo(
    () => NODE_POSITIONS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    []
  );

  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = clock.elapsedTime * 0.15;
      groupRef.current.rotation.x = Math.sin(clock.elapsedTime * 0.1) * 0.12;
    }
  });

  const edgeGeometries = useMemo(() =>
    EDGES.map(([a, b]) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        nodePositionVectors[a], nodePositionVectors[b],
      ]);
      return geo;
    }),
    [nodePositionVectors]
  );

  return (
    <group ref={groupRef}>
      {/* Nodes */}
      {NODE_POSITIONS.map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[i === 0 ? 0.32 : 0.18, 16, 16]} />
          <meshStandardMaterial
            color={NODE_COLORS[i % NODE_COLORS.length]}
            emissive={NODE_COLORS[i % NODE_COLORS.length]}
            emissiveIntensity={i === 0 ? 3.5 : 1.8}
            transparent
            opacity={0.9}
          />
        </mesh>
      ))}
      {/* Edges */}
      {edgeGeometries.map((geo, i) => (
        <line key={i} ref={(el) => { if (el) edgeRefs.current[i] = el as any; }}>
          <primitive object={geo} attach="geometry" />
          <lineBasicMaterial color="#1d9bf0" transparent opacity={0.35} />
        </line>
      ))}
    </group>
  );
}

export function SocialGraph({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas gl={{ antialias: true, alpha: true }} camera={{ position: [0, 0, 7], fov: 42 }} dpr={[1, 2]}>
        <ambientLight intensity={0.3} />
        <spotLight position={[5, 5, 5]}  intensity={2.5} color="#1d9bf0" />
        <spotLight position={[-4, -3, 3]} intensity={1}   color="#10b981" />
        <pointLight  position={[0, 0, 3]}  intensity={1.5} color="#6366f1" />
        <Suspense fallback={null}>
          <SocialGraphMesh />
          <Stars radius={20} depth={10} count={250} factor={1.2} fade speed={0.3} />
        </Suspense>
      </Canvas>
    </div>
  );
}

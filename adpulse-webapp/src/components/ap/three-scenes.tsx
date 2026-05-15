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

// ── Orbit Rings — analytics page ──────────────────────────────────────────────

function OrbitRingsMesh() {
  const r1 = useRef<THREE.Mesh>(null);
  const r2 = useRef<THREE.Mesh>(null);
  const r3 = useRef<THREE.Mesh>(null);
  const core = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (r1.current) { r1.current.rotation.z = t * 0.4; r1.current.rotation.x = Math.sin(t * 0.3) * 0.2; }
    if (r2.current) { r2.current.rotation.z = -t * 0.28; r2.current.rotation.y = t * 0.18; }
    if (r3.current) { r3.current.rotation.z = t * 0.19; r3.current.rotation.x = -t * 0.25; }
    if (core.current) { core.current.rotation.y = t * 0.5; }
  });

  const ringData = [
    { ref: r1, rx: Math.PI / 2.2, ry: 0,            color: "#10b981", emissive: "#065f46", r: 2.0, tube: 0.02 },
    { ref: r2, rx: Math.PI / 3.5, ry: Math.PI / 4,  color: "#6366f1", emissive: "#312e81", r: 2.8, tube: 0.015 },
    { ref: r3, rx: Math.PI / 1.6, ry: Math.PI / 2.5,color: "#f59e0b", emissive: "#78350f", r: 3.4, tube: 0.012 },
  ];

  return (
    <Float speed={1.2} floatIntensity={0.4} rotationIntensity={0.1}>
      <mesh ref={core}>
        <sphereGeometry args={[0.55, 32, 32]} />
        <MeshDistortMaterial color="#10b981" distort={0.3} speed={2} roughness={0.1} metalness={0.8} emissive="#034d35" emissiveIntensity={0.6} />
      </mesh>
      {ringData.map(({ ref, rx, ry, color, emissive, r, tube }, i) => (
        <mesh key={i} ref={ref} rotation-x={rx} rotation-y={ry}>
          <torusGeometry args={[r, tube, 16, 120]} />
          <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={3} transparent opacity={0.8} />
        </mesh>
      ))}
      {/* Orbiting data points */}
      {[0, Math.PI * 0.67, Math.PI * 1.33].map((angle, i) => (
        <mesh key={`dp-${i}`} position={[Math.cos(angle) * 2.0, Math.sin(angle) * 2.0, 0]}>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color={["#34d399","#818cf8","#fbbf24"][i]} emissive={["#34d399","#818cf8","#fbbf24"][i]} emissiveIntensity={2.5} />
        </mesh>
      ))}
    </Float>
  );
}

export function OrbitRings({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas gl={{ antialias: true, alpha: true }} camera={{ position: [0, 0, 7], fov: 42 }} dpr={[1, 2]}>
        <ambientLight intensity={0.25} />
        <spotLight position={[5, 5, 5]}   intensity={3}   color="#10b981" />
        <spotLight position={[-4, -3, 4]}  intensity={1.2} color="#6366f1" />
        <pointLight  position={[0, 2, 3]}  intensity={1.5} color="#f59e0b" />
        <Suspense fallback={null}>
          <OrbitRingsMesh />
          <Stars radius={25} depth={12} count={400} factor={1.4} fade speed={0.35} />
        </Suspense>
      </Canvas>
    </div>
  );
}

// ── Network Mesh — campaigns page ─────────────────────────────────────────────

const MESH_NODES: [number, number, number][] = [
  [0, 0, 0],
  [1.6, 0.8, 0.4], [-1.5, 0.9, -0.3], [0.4, -1.8, 0.6], [-0.3, 1.9, -0.5],
  [1.9, -1.2, 0.7], [-1.7, -1.3, 0.5], [2.4, 0.2, -0.6], [-2.2, 0.1, 0.8],
  [0.6, 0.5, 2.1], [-0.4, -0.3, -2.0],
];
const MESH_EDGES: [number, number][] = [
  [0,1],[0,2],[0,3],[0,4],[0,9],[0,10],
  [1,5],[1,7],[2,6],[2,8],[3,5],[3,6],
  [4,7],[4,8],[9,10],[5,7],[6,8],
];
const MESH_COLORS = ["#3b82f6","#60a5fa","#93c5fd","#1d4ed8","#2563eb","#1e40af","#bfdbfe","#dbeafe","#eff6ff","#a5b4fc","#c4b5fd"];

function NetworkMeshComponent() {
  const groupRef = useRef<THREE.Group>(null);
  const nodeVecs = useMemo(() => MESH_NODES.map(([x, y, z]) => new THREE.Vector3(x, y, z)), []);
  const edgeGeos = useMemo(() =>
    MESH_EDGES.map(([a, b]) => new THREE.BufferGeometry().setFromPoints([nodeVecs[a], nodeVecs[b]])),
    [nodeVecs]
  );

  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = clock.elapsedTime * 0.12;
      groupRef.current.rotation.x = Math.sin(clock.elapsedTime * 0.08) * 0.15;
    }
  });

  return (
    <Float speed={1.4} floatIntensity={0.35} rotationIntensity={0.08}>
      <group ref={groupRef}>
        {MESH_NODES.map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[i === 0 ? 0.28 : 0.14, 16, 16]} />
            <meshStandardMaterial
              color={MESH_COLORS[i % MESH_COLORS.length]}
              emissive={MESH_COLORS[i % MESH_COLORS.length]}
              emissiveIntensity={i === 0 ? 3 : 1.6}
              transparent opacity={0.88}
            />
          </mesh>
        ))}
        {edgeGeos.map((geo, i) => (
          <line key={i}>
            <primitive object={geo} attach="geometry" />
            <lineBasicMaterial color="#3b82f6" transparent opacity={0.28} />
          </line>
        ))}
      </group>
    </Float>
  );
}

export function NetworkMesh({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas gl={{ antialias: true, alpha: true }} camera={{ position: [0, 0, 7.5], fov: 44 }} dpr={[1, 2]}>
        <ambientLight intensity={0.3} />
        <spotLight position={[5, 6, 5]}   intensity={2.5} color="#3b82f6" />
        <spotLight position={[-4, -3, 4]}  intensity={1}   color="#10b981" />
        <pointLight  position={[0, 0, 3]}  intensity={1.5} color="#60a5fa" />
        <Suspense fallback={null}>
          <NetworkMeshComponent />
          <Stars radius={22} depth={11} count={300} factor={1.3} fade speed={0.3} />
        </Suspense>
      </Canvas>
    </div>
  );
}

// ── Wave Orb — CRM page ───────────────────────────────────────────────────────

function WaveOrbMesh() {
  const mesh = useRef<THREE.Mesh>(null);
  const wave1 = useRef<THREE.Mesh>(null);
  const wave2 = useRef<THREE.Mesh>(null);
  const wave3 = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (mesh.current) mesh.current.rotation.y = t * 0.22;
    if (wave1.current) { wave1.current.rotation.z = t * 0.6; const s = 1 + 0.15 * Math.sin(t * 1.2); wave1.current.scale.setScalar(s); }
    if (wave2.current) { wave2.current.rotation.z = -t * 0.45; const s = 1 + 0.12 * Math.sin(t * 0.9 + 1); wave2.current.scale.setScalar(s); }
    if (wave3.current) { wave3.current.rotation.z = t * 0.3; const s = 1 + 0.1 * Math.sin(t * 0.7 + 2); wave3.current.scale.setScalar(s); }
  });

  return (
    <Float speed={2} floatIntensity={0.8} rotationIntensity={0.2}>
      <mesh ref={mesh}>
        <sphereGeometry args={[1.1, 48, 48]} />
        <MeshDistortMaterial color="#ec4899" distort={0.25} speed={1.8} roughness={0.12} metalness={0.7} emissive="#831843" emissiveIntensity={0.5} />
      </mesh>
      <mesh ref={wave1} rotation-x={Math.PI / 2}>
        <torusGeometry args={[1.9, 0.018, 16, 100]} />
        <meshStandardMaterial color="#f472b6" emissive="#f472b6" emissiveIntensity={2.5} transparent opacity={0.7} />
      </mesh>
      <mesh ref={wave2} rotation-x={Math.PI / 3} rotation-y={Math.PI / 5}>
        <torusGeometry args={[2.5, 0.012, 16, 100]} />
        <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={2} transparent opacity={0.5} />
      </mesh>
      <mesh ref={wave3} rotation-x={Math.PI / 1.8} rotation-y={Math.PI / 3}>
        <torusGeometry args={[3.1, 0.009, 16, 100]} />
        <meshStandardMaterial color="#8b5cf6" emissive="#8b5cf6" emissiveIntensity={1.5} transparent opacity={0.35} />
      </mesh>
    </Float>
  );
}

export function WaveOrb({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas gl={{ antialias: true, alpha: true }} camera={{ position: [0, 0, 6.5], fov: 42 }} dpr={[1, 2]}>
        <ambientLight intensity={0.25} />
        <spotLight position={[4, 5, 4]}   intensity={3}   color="#ec4899" />
        <spotLight position={[-3, -3, 4]}  intensity={1.2} color="#a855f7" />
        <pointLight  position={[0, 1, 2]}  intensity={1.5} color="#f9a8d4" />
        <Suspense fallback={null}>
          <WaveOrbMesh />
          <Stars radius={22} depth={11} count={350} factor={1.3} fade speed={0.4} />
        </Suspense>
      </Canvas>
    </div>
  );
}

// ── Quantum Dots — billing page ───────────────────────────────────────────────

function QuantumDotsMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const pts = useRef<THREE.Points>(null);

  const { positions, colors: dotColors } = useMemo(() => {
    const count = 180;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      [0.25, 0.88, 0.81], // teal
      [0.98, 0.75, 0.14], // amber
      [0.39, 0.4, 0.95],  // indigo
      [0.93, 0.29, 0.59], // pink
    ];
    for (let i = 0; i < count; i++) {
      const r = 2 + Math.random() * 1.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
      const c = palette[i % palette.length];
      colors[i * 3] = c[0]; colors[i * 3 + 1] = c[1]; colors[i * 3 + 2] = c[2];
    }
    return { positions, colors };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.rotation.y = t * 0.08;
      groupRef.current.rotation.x = Math.sin(t * 0.05) * 0.15;
    }
    if (pts.current) pts.current.rotation.z = t * 0.04;
  });

  return (
    <Float speed={1.5} floatIntensity={0.5} rotationIntensity={0.12}>
      <group ref={groupRef}>
        {/* Central glowing sphere */}
        <mesh>
          <sphereGeometry args={[0.7, 32, 32]} />
          <MeshDistortMaterial color="#fbbf24" distort={0.35} speed={2.5} roughness={0.05} metalness={0.9} emissive="#78350f" emissiveIntensity={0.7} />
        </mesh>
        {/* Surrounding dots */}
        <points ref={pts}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[positions, 3]} />
            <bufferAttribute attach="attributes-color" args={[dotColors, 3]} />
          </bufferGeometry>
          <pointsMaterial size={0.08} vertexColors transparent opacity={0.75} sizeAttenuation />
        </points>
        {/* Wireframe sphere */}
        <mesh>
          <sphereGeometry args={[2.2, 16, 16]} />
          <meshStandardMaterial color="#fbbf24" transparent opacity={0.04} wireframe />
        </mesh>
      </group>
    </Float>
  );
}

export function QuantumDots({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas gl={{ antialias: true, alpha: true }} camera={{ position: [0, 0, 6.5], fov: 42 }} dpr={[1, 2]}>
        <ambientLight intensity={0.3} />
        <spotLight position={[4, 5, 4]}   intensity={3}   color="#fbbf24" />
        <spotLight position={[-3, -3, 4]}  intensity={1.2} color="#6366f1" />
        <pointLight  position={[0, 1, 2]}  intensity={1.5} color="#34d399" />
        <Suspense fallback={null}>
          <QuantumDotsMesh />
          <Stars radius={24} depth={12} count={350} factor={1.4} fade speed={0.35} />
        </Suspense>
      </Canvas>
    </div>
  );
}

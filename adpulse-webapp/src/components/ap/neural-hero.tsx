import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

function NeuralSphere({ mouseRef }: { mouseRef: React.MutableRefObject<{ x: number; y: number }> }) {
  const group = useRef<THREE.Group>(null);
  const autoY = useRef(0);
  const autoX = useRef(0);

  const NODES = 90;
  const radius = 2.2;
  const positions: THREE.Vector3[] = [];
  const phi = Math.PI * (Math.sqrt(5) - 1);
  for (let i = 0; i < NODES; i++) {
    const y = 1 - (i / (NODES - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = phi * i;
    positions.push(new THREE.Vector3(Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius));
  }

  const edges: [THREE.Vector3, THREE.Vector3][] = [];
  for (let i = 0; i < NODES; i++) {
    for (let j = i + 1; j < NODES; j++) {
      if (positions[i].distanceTo(positions[j]) < 1.05) {
        edges.push([positions[i], positions[j]]);
      }
    }
  }

  useFrame((_, delta) => {
    if (!group.current) return;
    autoY.current += delta * 0.14;
    autoX.current += delta * 0.04;
    // Lerp mouse influence for smooth parallax
    group.current.rotation.y = autoY.current + mouseRef.current.x * 0.6;
    group.current.rotation.x = autoX.current + mouseRef.current.y * 0.35;
  });

  return (
    <group ref={group}>
      {/* outer wireframe shell */}
      <mesh>
        <sphereGeometry args={[radius * 1.02, 48, 48]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.04} wireframe />
      </mesh>
      {/* inner glow sphere */}
      <mesh>
        <sphereGeometry args={[radius * 0.3, 32, 32]} />
        <meshBasicMaterial color="#34d399" transparent opacity={0.08} />
      </mesh>
      {/* nodes */}
      {positions.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[i % 11 === 0 ? 0.07 : 0.04, 10, 10]} />
          <meshBasicMaterial color={i % 7 === 0 ? "#fbbf24" : i % 13 === 0 ? "#a78bfa" : "#34d399"} />
        </mesh>
      ))}
      {/* edges */}
      {edges.map(([a, b], i) => {
        const geom = new THREE.BufferGeometry().setFromPoints([a, b]);
        return (
          <line key={i}>
            <bufferGeometry attach="geometry" {...geom} />
            <lineBasicMaterial attach="material" color="#10b981" transparent opacity={0.15} />
          </line>
        );
      })}
    </group>
  );
}

function Stars() {
  const ref = useRef<THREE.Points>(null);
  const count = 260;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 22;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 22;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 14;
  }

  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.025;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.045} color="#ffffff" transparent opacity={0.45} sizeAttenuation />
    </points>
  );
}

function FloatingRing({ mouseRef }: { mouseRef: React.MutableRefObject<{ x: number; y: number }> }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (!ref.current) return;
    ref.current.rotation.z += delta * 0.08;
    ref.current.rotation.x = 1.1 + mouseRef.current.y * 0.2;
    ref.current.rotation.y += delta * 0.05;
  });
  return (
    <mesh ref={ref}>
      <torusGeometry args={[3.4, 0.012, 8, 90]} />
      <meshBasicMaterial color="#10b981" transparent opacity={0.12} />
    </mesh>
  );
}

export function NeuralHero() {
  const mouseRef = useRef({ x: 0, y: 0 });

  return (
    <div
      className="absolute inset-0 -z-0 cursor-none"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current = {
          x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
          y: -((e.clientY - rect.top) / rect.height - 0.5) * 2,
        };
      }}
      onMouseLeave={() => {
        mouseRef.current = { x: 0, y: 0 };
      }}
    >
      <Canvas camera={{ position: [0, 0, 6.5], fov: 50 }} dpr={[1, 2]}>
        <ambientLight intensity={0.35} />
        <pointLight position={[5, 5, 5]} intensity={1.4} color="#34d399" />
        <pointLight position={[-5, -3, 4]} intensity={0.7} color="#fbbf24" />
        <pointLight position={[0, 0, 3]} intensity={0.3} color="#a78bfa" />
        <Suspense fallback={null}>
          <Stars />
          <FloatingRing mouseRef={mouseRef} />
          <NeuralSphere mouseRef={mouseRef} />
        </Suspense>
      </Canvas>
    </div>
  );
}

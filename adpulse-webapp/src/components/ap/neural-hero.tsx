import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

function NeuralSphere() {
  const group = useRef<THREE.Group>(null);
  // Generate node positions on a sphere using Fibonacci lattice
  const NODES = 80;
  const radius = 2.2;
  const positions: THREE.Vector3[] = [];
  const phi = Math.PI * (Math.sqrt(5) - 1);
  for (let i = 0; i < NODES; i++) {
    const y = 1 - (i / (NODES - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = phi * i;
    positions.push(new THREE.Vector3(Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius));
  }
  // Build edges between near neighbors
  const edges: [THREE.Vector3, THREE.Vector3, number][] = [];
  for (let i = 0; i < NODES; i++) {
    for (let j = i + 1; j < NODES; j++) {
      const d = positions[i].distanceTo(positions[j]);
      if (d < 1.05) edges.push([positions[i], positions[j], d]);
    }
  }

  useFrame((_, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 0.18;
      group.current.rotation.x += delta * 0.05;
    }
  });

  return (
    <group ref={group}>
      {/* outer translucent sphere */}
      <mesh>
        <sphereGeometry args={[radius * 1.02, 48, 48]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.04} wireframe />
      </mesh>
      {/* nodes */}
      {positions.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.04, 12, 12]} />
          <meshBasicMaterial color={i % 7 === 0 ? "#fbbf24" : "#34d399"} />
        </mesh>
      ))}
      {/* edges */}
      {edges.map(([a, b], i) => {
        const geom = new THREE.BufferGeometry().setFromPoints([a, b]);
        return (
          <line key={i}>
            <bufferGeometry attach="geometry" {...geom} />
            <lineBasicMaterial attach="material" color="#10b981" transparent opacity={0.18} />
          </line>
        );
      })}
    </group>
  );
}

export function NeuralHero() {
  return (
    <div className="absolute inset-0 -z-0">
      <Canvas camera={{ position: [0, 0, 6], fov: 50 }} dpr={[1, 2]}>
        <ambientLight intensity={0.4} />
        <pointLight position={[5, 5, 5]} intensity={1.2} color="#34d399" />
        <pointLight position={[-5, -3, 4]} intensity={0.6} color="#fbbf24" />
        <Suspense fallback={null}>
          <NeuralSphere />
        </Suspense>
      </Canvas>
    </div>
  );
}

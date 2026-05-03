import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

function NeuralSphere({ mouseRef }: { mouseRef: React.MutableRefObject<{ x: number; y: number }> }) {
  const group = useRef<THREE.Group>(null);
  const autoY = useRef(0);
  const autoX = useRef(0);
  const innerRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);

  const { positions, edgeGeometry } = useMemo(() => {
    const NODES = 120;
    const radius = 2.2;
    const phi = Math.PI * (Math.sqrt(5) - 1);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < NODES; i++) {
      const y = 1 - (i / (NODES - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = phi * i;
      pts.push(new THREE.Vector3(Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius));
    }
    const edgePts: THREE.Vector3[] = [];
    for (let i = 0; i < NODES; i++) {
      for (let j = i + 1; j < NODES; j++) {
        if (pts[i].distanceTo(pts[j]) < 1.0) { edgePts.push(pts[i], pts[j]); }
      }
    }
    return {
      positions: pts,
      edgeGeometry: new THREE.BufferGeometry().setFromPoints(edgePts),
    };
  }, []);

  const radius = 2.2;

  useFrame((state, delta) => {
    if (!group.current) return;
    autoY.current += delta * 0.12;
    autoX.current += delta * 0.035;
    group.current.rotation.y = autoY.current + mouseRef.current.x * 0.55;
    group.current.rotation.x = autoX.current + mouseRef.current.y * 0.3;

    // Pulse inner glow
    if (innerRef.current) {
      const mat = innerRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.07 + Math.sin(state.clock.elapsedTime * 1.8) * 0.04;
    }
    if (glowRef.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 0.9) * 0.04;
      glowRef.current.scale.setScalar(s);
    }
  });

  return (
    <group ref={group}>
      {/* outer wireframe shell */}
      <mesh>
        <sphereGeometry args={[radius * 1.04, 52, 52]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.03} wireframe />
      </mesh>
      {/* mid glow layer */}
      <mesh ref={glowRef}>
        <sphereGeometry args={[radius * 0.65, 32, 32]} />
        <meshBasicMaterial color="#34d399" transparent opacity={0.04} />
      </mesh>
      {/* inner pulsing core */}
      <mesh ref={innerRef}>
        <sphereGeometry args={[radius * 0.28, 24, 24]} />
        <meshBasicMaterial color="#a78bfa" transparent opacity={0.08} />
      </mesh>
      {/* nodes */}
      {positions.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[i % 9 === 0 ? 0.075 : 0.038, 10, 10]} />
          <meshBasicMaterial
            color={i % 5 === 0 ? "#fbbf24" : i % 11 === 0 ? "#a78bfa" : i % 17 === 0 ? "#f472b6" : "#34d399"}
            transparent
            opacity={i % 9 === 0 ? 1 : 0.85}
          />
        </mesh>
      ))}
      {/* edges — single draw call */}
      <lineSegments geometry={edgeGeometry}>
        <lineBasicMaterial color="#10b981" transparent opacity={0.12} />
      </lineSegments>
    </group>
  );
}

function Stars() {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const count = 380;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3]     = (Math.random() - 0.5) * 26;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 26;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.018;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.04} color="#e2e8f0" transparent opacity={0.4} sizeAttenuation />
    </points>
  );
}

function FloatingRing({ mouseRef, angle, speed, color, opacity }: {
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
  angle: number;
  speed: number;
  color: string;
  opacity: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (!ref.current) return;
    ref.current.rotation.z += delta * speed;
    ref.current.rotation.x = angle + mouseRef.current.y * 0.15;
    ref.current.rotation.y += delta * speed * 0.4;
  });
  return (
    <mesh ref={ref}>
      <torusGeometry args={[3.5, 0.011, 8, 120]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} />
    </mesh>
  );
}

function AmbientDisk() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (ref.current) {
      const mat = ref.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.025 + Math.sin(state.clock.elapsedTime * 0.5) * 0.01;
    }
  });
  return (
    <mesh ref={ref} rotation={[Math.PI / 2, 0, 0]}>
      <circleGeometry args={[4.2, 64]} />
      <meshBasicMaterial color="#10b981" transparent opacity={0.025} side={THREE.DoubleSide} />
    </mesh>
  );
}

export function NeuralHero() {
  const mouseRef = useRef({ x: 0, y: 0 });
  const targetRef = useRef({ x: 0, y: 0 });

  return (
    <div
      className="absolute inset-0 -z-0 cursor-none"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        targetRef.current = {
          x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
          y: -((e.clientY - rect.top) / rect.height - 0.5) * 2,
        };
      }}
      onMouseLeave={() => { targetRef.current = { x: 0, y: 0 }; }}
    >
      <Canvas
        camera={{ position: [0, 0, 6.5], fov: 50 }}
        dpr={[1, 1.5]}
        onCreated={() => {
          // Smooth mouse lerp via animation loop
          const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
          const tick = () => {
            mouseRef.current.x = lerp(mouseRef.current.x, targetRef.current.x, 0.06);
            mouseRef.current.y = lerp(mouseRef.current.y, targetRef.current.y, 0.06);
            requestAnimationFrame(tick);
          };
          tick();
        }}
      >
        <ambientLight intensity={0.3} />
        <pointLight position={[5, 5, 5]} intensity={1.6} color="#34d399" />
        <pointLight position={[-5, -3, 4]} intensity={0.9} color="#fbbf24" />
        <pointLight position={[0, 0, 3]} intensity={0.4} color="#a78bfa" />
        <pointLight position={[3, -4, 2]} intensity={0.5} color="#f472b6" />
        <Suspense fallback={null}>
          <Stars />
          <AmbientDisk />
          <FloatingRing mouseRef={mouseRef} angle={1.1} speed={0.07}  color="#10b981" opacity={0.13} />
          <FloatingRing mouseRef={mouseRef} angle={0.4} speed={0.045} color="#a78bfa" opacity={0.08} />
          <FloatingRing mouseRef={mouseRef} angle={1.6} speed={0.03}  color="#fbbf24" opacity={0.06} />
          <NeuralSphere mouseRef={mouseRef} />
        </Suspense>
      </Canvas>
    </div>
  );
}

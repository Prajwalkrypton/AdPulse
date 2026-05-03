import React, { Suspense, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

function AnimatedThingInner({ useModel = true }: { useModel?: boolean }) {
  // Memoize geometry and material for performance
  const geom = useMemo(() => new THREE.IcosahedronGeometry(0.9, 2), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({
    color: new THREE.Color("#10b981"),
    metalness: 0.6,
    roughness: 0.25,
    emissive: new THREE.Color("#0b8f5c"),
    emissiveIntensity: 0.9,
  }), []);

  if (useModel) {
    try {
      const model = useGLTF("/models/spot.glb");
      // Use a small rotation animation via useFrame
      useFrame((state, delta) => {
        model.scene.rotation.y += delta * 0.3;
      });
      return <primitive object={model.scene} scale={0.6} />;
    } catch {
      // fallback to geometry
    }
  }

  // fallback spinning mesh
  const ref = React.useRef<THREE.Mesh | null>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.5;
  });

  return <mesh ref={ref} geometry={geom} material={mat} />;
}

export function Sidebar3D() {
  return (
    <div className="pointer-events-none fixed left-6 top-24 z-40 h-64 w-40 rounded-lg bg-transparent">
      <Suspense fallback={<div className="h-full w-full rounded-lg bg-white/5" />}> 
        <Canvas gl={{ antialias: true }} camera={{ position: [0, 0, 3.5], fov: 50 }}>
          <ambientLight intensity={0.5} />
          <directionalLight position={[5, 5, 5]} intensity={0.8} />
          <AnimatedThingInner useModel={true} />
          <OrbitControls enableZoom={false} autoRotate autoRotateSpeed={0.4} enablePan={false} />
        </Canvas>
      </Suspense>
    </div>
  );
}

export default Sidebar3D;

"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Float, Lightformer, RoundedBox } from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";

/**
 * Alarme SAFEYA modélisée en 3D (prototype procédural, sans fichier externe),
 * enfermée dans une bulle de verre liquide et en lévitation.
 */
function Alarm({ body, accent }: { body: string; accent: string }) {
  const group = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    // Rotation lente + suivi du pointeur (parallaxe)
    const targetY = state.pointer.x * 0.6 + state.clock.elapsedTime * 0.25;
    const targetX = -state.pointer.y * 0.25;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetY, 3, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetX, 3, delta);
  });

  const shell = (
    <meshPhysicalMaterial color={body} roughness={0.32} metalness={0.05} clearcoat={1} clearcoatRoughness={0.25} sheen={0.4} />
  );
  const gold = <meshStandardMaterial color={accent} metalness={1} roughness={0.18} />;

  return (
    <group ref={group} rotation={[0, 0, -0.18]}>
      {/* Coque */}
      <mesh castShadow>
        <capsuleGeometry args={[0.62, 1.05, 16, 48]} />
        {shell}
      </mesh>
      {/* Bouton principal + anneau métallique */}
      <mesh position={[0, -0.12, 0.6]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.3, 0.32, 0.08, 64]} />
        {shell}
      </mesh>
      <mesh position={[0, -0.12, 0.6]}>
        <torusGeometry args={[0.33, 0.028, 24, 96]} />
        {gold}
      </mesh>
      {/* Cœur gravé (deux sphères + cône simplifiés) */}
      <group position={[0, 0.5, 0.6]} scale={0.6}>
        <mesh position={[-0.055, 0.03, 0]}>
          <sphereGeometry args={[0.07, 24, 24]} />
          {gold}
        </mesh>
        <mesh position={[0.055, 0.03, 0]}>
          <sphereGeometry args={[0.07, 24, 24]} />
          {gold}
        </mesh>
        <mesh position={[0, -0.06, 0]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.12, 0.16, 32]} />
          {gold}
        </mesh>
      </group>
      {/* Grille du haut-parleur */}
      {[-0.12, 0, 0.12].map((x) =>
        [-0.66, -0.76].map((y) => (
          <mesh key={`${x}${y}`} position={[x, y, 0.5]} rotation={[Math.PI / 2.4, 0, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.02, 12]} />
            <meshStandardMaterial color="#1a1517" roughness={0.8} />
          </mesh>
        )),
      )}
      {/* Mousqueton */}
      <mesh position={[0, 1.32, 0]}>
        <torusGeometry args={[0.2, 0.045, 24, 64]} />
        {gold}
      </mesh>
      <RoundedBox args={[0.18, 0.18, 0.18]} radius={0.05} position={[0, 1.1, 0]}>
        {gold}
      </RoundedBox>
    </group>
  );
}

function GlassBubble() {
  return (
    <mesh>
      <sphereGeometry args={[1.95, 64, 64]} />
      <meshPhysicalMaterial
        transmission={1}
        thickness={0.4}
        roughness={0.04}
        ior={1.25}
        iridescence={0.6}
        iridescenceIOR={1.3}
        clearcoat={1}
        transparent
        opacity={0.9}
        color="#fff6ee"
      />
    </mesh>
  );
}

export default function HeroScene({ body, accent }: { body: string; accent: string }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.2, 6.2], fov: 38 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden
    >
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} color="#fff3e0" />
      <pointLight position={[-4, -1, 2]} intensity={18} color="#dab4ad" />
      <Float speed={1.6} rotationIntensity={0.25} floatIntensity={0.9}>
        <Alarm body={body} accent={accent} />
        <GlassBubble />
      </Float>
      <ContactShadows position={[0, -2.35, 0]} opacity={0.45} scale={7} blur={2.6} far={3} color="#000" />
      {/* Environnement lumineux généré localement (aucun fichier HDR téléchargé) */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.2} color="#ffe9cc" position={[0, 4, 2]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#dab4ad" position={[-5, 0, 1]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#d4b17b" position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="ring" intensity={1.5} color="#ffffff" position={[2, 2, 5]} scale={2} />
      </Environment>
    </Canvas>
  );
}

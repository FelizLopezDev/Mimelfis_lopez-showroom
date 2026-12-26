import * as THREE from 'three';
import type { ArchitecturalPBRMaterials } from './materials';

export interface SkyDomeProps {
  skyTexture: THREE.Texture;
}

export interface BaseExteriorGroupProps {
  pbr: ArchitecturalPBRMaterials;
  visible: boolean;
}

/** Lightweight stylized modern rectangular planter with river pebbles & tropical foliage */
function ModernTropicalPlanter({
  position,
  width = 1.15,
  depth = 0.42,
  height = 0.46,
  darkBox = true,
}: {
  position: [number, number, number];
  width?: number;
  depth?: number;
  height?: number;
  darkBox?: boolean;
}) {
  const leafAngles = [-0.42, -0.2, 0.0, 0.22, 0.44];

  return (
    <group name={darkBox ? 'Jardinera_Entrada' : 'Jardinera_Terraza'} position={position}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color={darkBox ? '#2A2D30' : '#EAE7E0'}
          roughness={darkBox ? 0.42 : 0.85}
          metalness={darkBox ? 0.55 : 0.0}
        />
      </mesh>

      <mesh position={[0, height - 0.015, 0]} receiveShadow>
        <boxGeometry args={[width - 0.08, 0.04, depth - 0.08]} />
        <meshStandardMaterial color="#DFDCD4" roughness={0.9} />
      </mesh>

      {[-width * 0.28, 0, width * 0.28].map((cx, cIdx) => (
        <group key={cIdx} position={[cx, height, (cIdx % 2 === 0 ? -1 : 1) * 0.03]}>
          {leafAngles.map((ang, lIdx) => {
            const bladeH = 0.46 + ((cIdx + lIdx) % 3) * 0.11;
            const yaw = ang * 1.4 + cIdx * 0.55;
            const tilt = 0.24 + Math.abs(ang) * 0.55;
            return (
              <mesh
                key={lIdx}
                position={[
                  Math.sin(yaw) * 0.08,
                  bladeH * 0.44,
                  Math.cos(yaw) * 0.06,
                ]}
                rotation={[tilt * Math.cos(yaw), yaw, -tilt * Math.sin(yaw)]}
                scale={[1, 1, 0.22]}
                castShadow
              >
                <coneGeometry args={[0.085, bladeH, 6]} />
                <meshStandardMaterial
                  color={(cIdx + lIdx) % 2 === 0 ? '#3F6E3A' : '#588B4B'}
                  roughness={0.55}
                />
              </mesh>
            );
          })}
        </group>
      ))}
    </group>
  );
}

/**
 * Sky gradient sphere rendered OUTSIDE `Casa_EAFL` so it is never included in `.glb` exports.
 */
export function SkyDome({ skyTexture }: SkyDomeProps) {
  return (
    <mesh name="Sky_Gradient_Dome" scale={[-1, 1, 1]} renderOrder={-2}>
      <sphereGeometry args={[92, 28, 18]} />
      <meshBasicMaterial
        map={skyTexture}
        side={THREE.BackSide}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/**
 * Pure architectural exterior base (`Base_Exterior`) mounted inside `Casa_EAFL`:
 * sidewalk, 3D concrete curb, granulated asphalt street, trimmed lateral lawn/gravel, and 2 planters.
 */
export function BaseExteriorGroup({ pbr, visible }: BaseExteriorGroupProps) {
  return (
    <group name="Base_Exterior" visible={visible}>
      {/* Subtle architectural ground plinth under lot footprint */}
      <mesh name="Base_Lote" position={[0.3, -0.2, -0.15]} receiveShadow>
        <boxGeometry args={[12.8, 0.1, 11.4]} />
        <meshStandardMaterial color="#D5D1C8" roughness={0.92} />
      </mesh>

      {/* Left & Right Discrete River Gravel Border Strips */}
      <mesh name="Grava_Izquierda" position={[-6.02, -0.18, -0.15]} receiveShadow>
        <boxGeometry args={[0.56, 0.1, 11.4]} />
        <meshStandardMaterial color="#B8B3A9" roughness={0.95} />
      </mesh>
      <mesh name="Grava_Derecha" position={[6.52, -0.18, -0.15]} receiveShadow>
        <boxGeometry args={[0.56, 0.1, 11.4]} />
        <meshStandardMaterial color="#B8B3A9" roughness={0.95} />
      </mesh>

      {/* Left, Right & Rear Manicured Architectural Lawn Strips */}
      <mesh name="Cesped_Izquierdo" position={[-7.55, -0.19, -0.15]} receiveShadow>
        <boxGeometry args={[2.5, 0.09, 11.4]} />
        <meshStandardMaterial color="#6D8658" roughness={0.94} />
      </mesh>
      <mesh name="Cesped_Derecho" position={[8.05, -0.19, -0.15]} receiveShadow>
        <boxGeometry args={[2.5, 0.09, 11.4]} />
        <meshStandardMaterial color="#6D8658" roughness={0.94} />
      </mesh>
      <mesh name="Cesped_Fondo" position={[0.25, -0.19, -6.85]} receiveShadow>
        <boxGeometry args={[18.1, 0.09, 2.0]} />
        <meshStandardMaterial color="#6D8658" roughness={0.94} />
      </mesh>

      {/* Front Sidewalk (Acera en concreto poroso) */}
      <mesh
        name="Acera"
        position={[0.25, -0.145, 6.22]}
        material={pbr.sidewalkConcrete}
        receiveShadow
      >
        <boxGeometry args={[18.1, 0.14, 1.48]} />
      </mesh>

      {/* 3D Concrete Curb / Contén (Bordillo) */}
      <mesh name="Conten_Bordillo" position={[0.25, -0.13, 7.02]} castShadow receiveShadow>
        <boxGeometry args={[18.1, 0.17, 0.16]} />
        <meshStandardMaterial color="#DDD9D0" roughness={0.84} />
      </mesh>

      {/* Granulated Asphalt Street (Calle) */}
      <mesh
        name="Calle_Asfalto"
        position={[0.25, -0.22, 9.7]}
        material={pbr.streetAsphalt}
        receiveShadow
      >
        <boxGeometry args={[22.0, 0.1, 5.25]} />
      </mesh>

      {/* Planter 1: Sleek graphite modern planter flanking pedestrian entrance / fence */}
      <ModernTropicalPlanter
        position={[2.75, -0.07, 5.82]}
        width={1.25}
        depth={0.38}
        height={0.44}
        darkBox={true}
      />

      {/* Planter 2: Modern white architectural planter on 3rd-level terrace under pergola */}
      <ModernTropicalPlanter
        position={[-4.25, 5.55, 3.92]}
        width={1.15}
        depth={0.4}
        height={0.46}
        darkBox={false}
      />
    </group>
  );
}

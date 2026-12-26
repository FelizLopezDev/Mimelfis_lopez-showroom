import { Component, Suspense, useEffect, type ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

class EnvironmentErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

/**
 * Baked-optimized 60 FPS environment:
 * - Zero shadow maps, zero directional/point lights (preventing shadow duplication or bake overexposure).
 * - Keeps only <Environment preset="sunset" /> (without background, moderate intensity) so
 *   unbaked glass panes (Material_4) reflect a realistic sky in real time, with an instant
 *   local PMREM RoomEnvironment fallback while the HDRI loads.
 */
export function LightingAndEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomScene = new RoomEnvironment();
    const fallbackEnv = pmrem.fromScene(roomScene, 0.04);
    roomScene.dispose();
    pmrem.dispose();

    if (!scene.environment) {
      scene.environment = fallbackEnv.texture;
      scene.environmentIntensity = 0.55;
    }

    return () => {
      if (scene.environment === fallbackEnv.texture) {
        scene.environment = null;
      }
      fallbackEnv.dispose();
    };
  }, [gl, scene]);

  return (
    <EnvironmentErrorBoundary>
      <Suspense fallback={null}>
        <Environment
          preset="sunset"
          background={false}
          environmentIntensity={0.55}
        />
      </Suspense>
    </EnvironmentErrorBoundary>
  );
}

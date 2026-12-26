import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

/**
 * Exports the complete architectural house hierarchy (`Casa_EAFL`) to a binary `.glb` file
 * ready for Blender (`Nivel_1`, `Nivel_2`, `Terraza`, `Techo`, `Base_Exterior`).
 * Temporarily forces all floors/roofs visible during serialization and restores visibility immediately after.
 */
export async function exportCasaToGlb(
  houseRoot: THREE.Object3D,
  filename = 'casa_eafl.glb'
): Promise<void> {
  const savedVisibility = new Map<THREE.Object3D, boolean>();
  houseRoot.traverse((obj) => {
    savedVisibility.set(obj, obj.visible);
    obj.visible = true;
  });

  houseRoot.updateMatrixWorld(true);

  const restoreVisibility = () => {
    savedVisibility.forEach((wasVisible, obj) => {
      obj.visible = wasVisible;
    });
    houseRoot.updateMatrixWorld(true);
  };

  const exporter = new GLTFExporter();

  return new Promise<void>((resolve, reject) => {
    exporter.parse(
      houseRoot,
      (result) => {
        restoreVisibility();

        if (!(result instanceof ArrayBuffer)) {
          reject(new Error('GLTFExporter did not return a binary ArrayBuffer.'));
          return;
        }

        const blob = new Blob([result], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.style.display = 'none';
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        resolve();
      },
      (error) => {
        restoreVisibility();
        reject(error);
      },
      {
        binary: true,
        onlyVisible: false,
      }
    );
  });
}

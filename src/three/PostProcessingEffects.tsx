import { EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

export function PostProcessingEffects() {
  return (
    <EffectComposer multisampling={0}>
      <N8AO
        halfRes
        aoRadius={0.65}
        intensity={1.85}
        distanceFalloff={0.8}
        color="#1a1815"
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}

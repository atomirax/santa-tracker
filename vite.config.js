import { defineConfig } from 'vite';

export default defineConfig({
  optimizeDeps: { include: ['three', 'three/addons/postprocessing/EffectComposer.js', 'three/addons/postprocessing/RenderPass.js', 'three/addons/postprocessing/UnrealBloomPass.js', 'three/addons/postprocessing/OutputPass.js',
    'three/addons/lines/Line2.js', 'three/addons/lines/LineGeometry.js', 'three/addons/lines/LineMaterial.js', 'three/addons/utils/BufferGeometryUtils.js'] },
  build: { chunkSizeWarningLimit: 800 },
});

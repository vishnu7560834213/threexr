import { defineConfig } from 'vite';
import mkcert from 'vite-plugin-mkcert';
 
export default defineConfig({
  plugins: [mkcert()],
  server: {
    host: true, // Allows access from the network
    fs: {
      strict: false,
      allow: ['..'] // Allow serving files from one level up
    }
  },
  assetsInclude: ['**/*.glb', '**/*.gltf', '**/*.png', '**/*.jpg'],
  build: {
    rollupOptions: {
      output: {
        assetFileNames: 'assets/[name][extname]'
      }
    }
  }
});
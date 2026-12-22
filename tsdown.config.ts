import {defineConfig} from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts', 'src/eslint.ts'],
  format: ['esm', 'cjs'],
  platform: 'neutral',
  target: 'es2020',
  dts: true,
  fixedExtension: false,
});

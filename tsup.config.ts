import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'core/image/index': 'src/core/image/index.ts',
    'core/color/index': 'src/core/color/index.ts',
    'core/io/index': 'src/core/io/index.ts',
    'core/filter/index': 'src/core/filter/index.ts',
    'core/feature/index': 'src/core/feature/index.ts',
    'core/geometry/index': 'src/core/geometry/index.ts',
    'core/decode/index': 'src/core/decode/index.ts',
    'core/match/index': 'src/core/match/index.ts',
    'core/motion/index': 'src/core/motion/index.ts',
    'core/analyze/index': 'src/core/analyze/index.ts',
    'pipeline/index': 'src/pipeline/composable.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  shims: true,
  splitting: true,
  minify: true,
});

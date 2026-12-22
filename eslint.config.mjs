import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
  {
    rules: {
      // Pictures come from Cloudinary, which already resizes and compresses
      // them per device, so next/image would only optimise them twice.
      '@next/next/no-img-element': 'off',
    },
  },
]);

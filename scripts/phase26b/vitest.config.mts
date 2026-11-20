import { mergeConfig } from 'vitest/config'
import original from '../../vitest.config'

// Phase 2.6B forbids reading .env.local, including Vite's automatic loading.
export default mergeConfig(original, {
  envDir: false,
  cacheDir: 'artifacts/phase26b/vite-cache',
})

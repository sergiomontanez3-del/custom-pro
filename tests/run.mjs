// Empaqueta las pruebas con esbuild (ya viene con Vite) y las ejecuta con Node.
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
const here = dirname(fileURLToPath(import.meta.url))
const out = join(tmpdir(), 'custom-pro-tests.mjs')
await build({ entryPoints: [join(here, 'accuracy.mjs')], bundle: true, platform: 'node', format: 'esm', outfile: out, loader: { '.js': 'jsx' }, logLevel: 'error' })
process.exit(spawnSync(process.execPath, [out], { stdio: 'inherit' }).status ?? 1)

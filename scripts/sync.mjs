import { copyFile, mkdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

/** Copies the runtime files into the OpenCode plugin directory that this workspace deploys to. */
const here = dirname(fileURLToPath(import.meta.url))
const target = join(here, "..", "..", "..", "plugins", "usage-hud")
const files = ["index.ts", "tui.tsx", "gui-experimental.cjs", "package.json"]

await mkdir(target, { recursive: true })
for (const file of files) {
  await copyFile(join(here, "..", file), join(target, file))
}
console.log(`deployed to ${target}`)

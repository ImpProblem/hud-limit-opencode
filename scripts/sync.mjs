import { copyFile, cp, mkdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

/** Copies the runtime files into the OpenCode plugin directory that this workspace deploys to. */
const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, "..")
const target = join(here, "..", "..", "..", "plugins", "usage-hud")

await mkdir(join(target, "src"), { recursive: true })
for (const name of ["index.ts", "tui.tsx", "package.json"]) {
  await copyFile(join(root, name), join(target, name))
}
await mkdir(join(target, "src"), { recursive: true })
await copyFile(join(root, "src", "rpc.ts"), join(target, "src", "rpc.ts"))
await cp(join(root, "gui"), join(target, "gui"), { recursive: true, force: true })
console.log(`deployed to ${target}`)

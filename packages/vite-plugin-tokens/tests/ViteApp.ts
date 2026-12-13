import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import type { InlineConfig } from "vite"
import { tokens } from "../src/tokens"

export class ViteApp {
  readonly root = mkdtempSync(path.join(os.tmpdir(), "vite-plugin-tokens-"))
  readonly config = {
    root: this.root,
    cacheDir: ".vite",
    configFile: false,
    logLevel: "silent",
    plugins: [tokens()],
  } satisfies InlineConfig

  constructor() {
    symlinkSync(path.resolve(import.meta.dirname, "../node_modules"), this.file("node_modules"), "junction")
    this.write("tsconfig.json", '{"files":[],"references":[{"path":"tsconfig.app.json"}]}')
    this.write("tsconfig.app.json", '{"extends":"./base.json"}')
    this.write("base.json", '{"compilerOptions":{"paths":{"token-source":["./theme.ts"]}}}')
    this.write("size.ts", "export const size: number = 8")
    this.write("theme.ts", `import { size } from "./size"
      export default { spacing: { small: size + "px" } }`)
    this.write("index.html", '<script type="module" src="/main.ts"></script>')
    this.write("main.ts", `import "virtual:tokens.css"
      import { vars } from "virtual:tokens"
      import "./a.scss"
      import "./b.scss"
      window.vars = vars`)
    this.write("a.scss", '@use "tokens" as *; a { padding: $spacing-small; }')
    this.write("b.scss", '@use "tokens" as *; b { margin: $spacing-small; }')
  }

  file(name: string) {
    return path.join(this.root, name)
  }

  write(name: string, text: string) {
    writeFileSync(this.file(name), text)
  }

  [Symbol.dispose]() {
    rmSync(this.root, { recursive: true, force: true })
  }
}

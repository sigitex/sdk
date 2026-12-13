import { pathToFileURL } from "node:url"
import { isRunnableDevEnvironment, runnerImport, type Plugin, type RunnableDevEnvironment } from "vite"
import { TokenSource } from "./TokenSource.js"
import { TokenTree } from "./TokenTree.js"

const cssId = "\0virtual:tokens.css"
const varsId = "\0virtual:tokens"

export function tokens(): Plugin {
  let source: TokenSource
  let ssr: RunnableDevEnvironment | undefined
  let build: ReturnType<typeof TokenTree.serialize>

  async function read() {
    if (!ssr) {
      return build
    }
    const tree = await ssr.runner.import<{ default: unknown }>(source.file)
    return TokenTree.serialize(tree.default)
  }

  const importer = {
    canonicalize(url: string) {
      return url === "tokens" ? pathToFileURL(source.file) : null
    },
    async load() {
      const { scss } = await read()
      return { contents: scss, syntax: "scss" as const }
    },
  }

  return {
    name: "sigitex:tokens",
    config() {
      return { css: { preprocessorOptions: { scss: { importers: [importer] } } } }
    },
    configureServer(server) {
      if (!isRunnableDevEnvironment(server.environments.ssr)) {
        throw new Error("Token loading requires a runnable Vite SSR environment")
      }
      ssr = server.environments.ssr
    },
    async buildStart() {
      source = await TokenSource.locate(this.environment)
      if (this.environment.mode === "build") {
        const { root, resolve } = this.environment.config
        const result = await runnerImport<{ default: unknown }>(source.file, {
          root,
          tsconfig: source.tsconfig,
          resolve: { alias: resolve.alias, tsconfigPaths: resolve.tsconfigPaths },
        })
        this.addWatchFile(source.file)
        for (const dependency of result.dependencies) {
          this.addWatchFile(dependency)
        }
        build = TokenTree.serialize(result.module.default)
      }
    },
    resolveId(id) {
      if (id === "virtual:tokens.css" || id === "virtual:tokens") {
        return `\0${id}`
      }
    },
    async load(id) {
      if (id === cssId) {
        return (await read()).css
      }
      if (id === varsId) {
        return `export const vars = ${JSON.stringify((await read()).vars)}`
      }
    },
  }
}

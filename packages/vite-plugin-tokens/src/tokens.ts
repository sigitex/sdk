import { setTimeout as delay } from "node:timers/promises"
import { pathToFileURL } from "node:url"
import { isRunnableDevEnvironment, runnerImport, type Plugin, type RunnableDevEnvironment } from "vite"
import { TokenSource } from "./TokenSource.js"
import { TokenTree } from "./TokenTree.js"

const cssId = "\0virtual:tokens.css"
const varsId = "\0virtual:tokens"

export { tokens }

export default function tokens(): Plugin {
  let source: TokenSource
  let ssr: RunnableDevEnvironment | undefined
  let output: Promise<ReturnType<typeof TokenTree.serialize>> | undefined

  function read() {
    if (!output && ssr) {
      output = ssr.runner.import<{ default: unknown }>(source.file)
        .then(tree => TokenTree.serialize(tree.default))
    }
    if (!output) {
      throw new Error("Token source has not loaded")
    }
    return output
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
      output = undefined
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
        output = Promise.resolve(TokenTree.serialize(result.module.default))
      }
    },
    resolveId(id) {
      const virtual = `\0${id}`
      if (virtual === cssId || virtual === varsId) {
        return virtual
      }
    },
    async load(id) {
      if (id === cssId) {
        return (await read()).css
      }
      if (id === varsId) {
        const refs = JSON.stringify((await read()).vars)
        const { environment } = this
        if (environment.mode === "build" || environment.config.server.hmr === false || environment.name !== "client") {
          return `export const vars = ${refs}`
        }
        return `export const vars = import.meta.hot.data.vars ??= {}
          for (const key of Object.keys(vars)) delete vars[key]
          Object.assign(vars, ${refs})
          import.meta.hot.accept()`
      }
    },
    async hotUpdate({ file, modules }) {
      if (this.environment.name !== "client" || !ssr || !TokenSource.dependsOn(source, file, ssr.moduleGraph)) {
        return
      }

      // Vite's watcher suppresses repeat events for 50 ms. Read the final write in that window.
      await delay(50)
      const previous = await output?.catch(() => undefined)
      output = undefined
      const next = await read()
      const graph = this.environment.moduleGraph
      const updates = new Set(modules)
      const css = graph.getModuleById(cssId)
      if (css) {
        updates.add(css)
      }
      const vars = graph.getModuleById(varsId)
      if (vars && JSON.stringify(previous?.vars) !== JSON.stringify(next.vars)) {
        updates.add(vars)
      }
      // Only file-only entries represent Sass dependencies. Preserve ordinary JS imports.
      for (const entry of graph.getModulesByFile(source.file) ?? []) {
        if (entry.id === null) {
          if (previous?.scss === next.scss) {
            updates.delete(entry)
          } else {
            updates.add(entry)
          }
        }
      }
      return [...updates]
    },
  }
}

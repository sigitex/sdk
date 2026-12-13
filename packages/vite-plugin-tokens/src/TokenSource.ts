import { statSync } from "node:fs"
import path from "node:path"
import { createPathsMatcher, findTsconfig, parseTsconfig } from "get-tsconfig"
import { createIdResolver, type Environment, type EnvironmentModuleGraph } from "vite"

export type TokenSource = {
  file: string
  tsconfig: string
}

export namespace TokenSource {
  export async function locate(environment: Environment): Promise<TokenSource> {
    const config = environment.config
    const root = config.tsconfig ?? findTsconfig(config.root)
    if (!root) {
      throw new Error(`Missing tsconfig for 'token-source' in ${config.root}`)
    }

    const resolveId = createIdResolver(config)
    const candidates = new Map<string, TokenSource>()
    const projects = new Set([root])
    for (const tsconfig of projects) {
      const project = parseTsconfig(tsconfig)
      if (!project.compilerOptions?.paths?.["token-source"]) {
        for (const ref of project.references ?? []) {
          const target = path.resolve(path.dirname(tsconfig), ref.path)
          projects.add(statSync(target).isDirectory() ? path.join(target, "tsconfig.json") : target)
        }
        continue
      }

      const match = createPathsMatcher({ path: tsconfig, config: project })
      for (const candidate of match?.("token-source") ?? []) {
        const file = await resolveId(environment, candidate)
        if (file) {
          candidates.set(file, { file, tsconfig })
          break
        }
      }
    }

    if (candidates.size > 1) {
      throw new Error(`Multiple 'token-source' paths in ${root}. Select the application tsconfig in Vite.`)
    }
    const [source] = candidates.values()
    if (!source) {
      throw new Error(`Cannot resolve 'token-source' from compilerOptions.paths in ${root}`)
    }
    return source
  }

  export function dependsOn(source: TokenSource, file: string, graph: EnvironmentModuleGraph) {
    if (source.file === file) {
      return true
    }
    const affected = new Set(graph.getModulesByFile(file))
    for (const mod of affected) {
      if (mod.file === source.file) {
        return true
      }
      for (const parent of mod.importers) {
        affected.add(parent)
      }
    }
    return false
  }
}

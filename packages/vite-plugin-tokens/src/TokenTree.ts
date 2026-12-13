export type TokenTree = {
  [key: string]: string | number | TokenTree
}

export namespace TokenTree {
  export type References<T> = {
    [K in keyof T]: T[K] extends object ? References<T[K]> : string
  }

  export function serialize(tree: unknown) {
    const declarations = new Map<string, Leaf>()
    const vars = references(tree, leaf => {
      const previous = declarations.get(leaf.name)
      if (previous) {
        console.warn(`Tokens '${previous.path}' and '${leaf.path}' both emit '--${leaf.name}'; using '${leaf.path}'`)
      }
      declarations.set(leaf.name, leaf)
    })

    const css = [":root {"]
    const scss = []
    for (const { name, value, reference } of declarations.values()) {
      css.push(`  --${name}: ${value};`)
      // Sass identifiers cannot start with a literal digit.
      const identifier = name.replace(/^\d/, digit => `\\3${digit} `)
      scss.push(`$${identifier}: ${reference};`)
    }
    css.push("}")
    return { css: css.join("\n"), scss: scss.join("\n"), vars }
  }

  export function references(tree: unknown, visit?: (leaf: Leaf) => void): TokenTree {
    if (!isGroup(tree)) {
      throw new TypeError("Expected a plain object as the default token export")
    }
    return walk(tree, [], new Set(), visit)
  }

  export function isGroup(value: unknown): value is TokenTree {
    if (typeof value !== "object" || value === null) {
      return false
    }
    const prototype = Object.getPrototypeOf(value)
    return prototype === Object.prototype || prototype === null
  }
}

type Leaf = {
  path: string
  name: string
  value: string | number
  reference: string
}

function walk(tree: TokenTree, parents: string[], ancestors: Set<TokenTree>, visit?: (leaf: Leaf) => void): TokenTree {
  if (ancestors.has(tree)) {
    throw new TypeError(`Circular token group '${parents.join(".")}'`)
  }
  ancestors.add(tree)
  const entries = Object.entries(tree).map(([key, value]) => {
    const segments = [...parents, key]
    const path = segments.join(".")
    if (!/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(key)) {
      throw new TypeError(`Invalid token key at '${path}'`)
    }
    if (TokenTree.isGroup(value)) {
      return [key, walk(value, segments, ancestors, visit)]
    }
    if (typeof value !== "string" && !Number.isFinite(value)) {
      throw new TypeError(`Expected a string, finite number, or token group at '${path}'`)
    }
    const name = segments.map(kebabCase).join("-")
    const reference = `var(--${name})`
    visit?.({ path, name, value, reference })
    return [key, reference]
  })
  ancestors.delete(tree)
  return Object.fromEntries(entries)
}

function kebabCase(key: string) {
  return key
    .replace(/(?<=[A-Z])(?=[A-Z][a-z])|(?<=[a-z0-9])(?=[A-Z])/g, "-")
    .toLowerCase()
}

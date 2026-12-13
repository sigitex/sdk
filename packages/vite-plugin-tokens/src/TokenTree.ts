export type TokenTree = {
  [key: string]: string | number | TokenTree
}

export namespace TokenTree {
  export type References<T> = {
    [K in keyof T]: T[K] extends object ? References<T[K]> : string
  }

  export function references(tree: TokenTree, prefix = ""): TokenTree {
    return Object.fromEntries(Object.entries(tree).map(([key, value]) => {
      const name = prefix + kebabCase(key)
      return [key, isGroup(value) ? references(value, `${name}-`) : `var(--${name})`]
    }))
  }

  export function isGroup(value: unknown): value is TokenTree {
    if (typeof value !== "object" || value === null) {
      return false
    }
    const prototype = Object.getPrototypeOf(value)
    return prototype === Object.prototype || prototype === null
  }
}

function kebabCase(key: string) {
  return key
    .replace(/(?<=[A-Z])(?=[A-Z][a-z])|(?<=[a-z0-9])(?=[A-Z])/g, "-")
    .toLowerCase()
}

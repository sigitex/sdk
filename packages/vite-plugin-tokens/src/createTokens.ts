import { TokenTree } from "./TokenTree.js"

export function createTokens(): Builder<{}> {
  const tree = {}

  function define(input: TokenTree | ((refs: TokenTree) => TokenTree)) {
    const next = typeof input === "function" ? input(TokenTree.references(tree)) : input
    if (Object.hasOwn(next, "define")) {
      throw new TypeError("Root token 'define' is reserved")
    }
    merge(tree, next, "")
    return tree
  }

  return Object.defineProperty(tree, "define", { value: define }) as Builder<{}>
}

export type Builder<T> = T & {
  define: <const Next extends TokenTree & { define?: never }>(
    input: Next | ((refs: TokenTree.References<T>) => Next),
  ) => Builder<Merge<T, Next>>
}

type Merge<T, Next> = Omit<T, keyof Next> & {
  [K in keyof Next]: K extends keyof T ? Replace<T[K], Next[K]> : Next[K]
}

type Replace<Old, Next> = Old extends TokenTree
  ? Next extends TokenTree ? Merge<Old, Next> : Next
  : Next

function merge(target: TokenTree, source: TokenTree, prefix: string) {
  for (const [key, value] of Object.entries(source)) {
    const path = prefix + key
    const previous = Object.hasOwn(target, key) ? target[key] : undefined
    const group = TokenTree.isGroup(value)
    if (previous !== undefined && TokenTree.isGroup(previous) !== group) {
      console.warn(`Token '${path}' changed between a group and a value; using the later definition`)
    }

    let result = value
    if (group) {
      result = TokenTree.isGroup(previous) ? previous : {}
      merge(result, value, `${path}.`)
    }
    Object.defineProperty(target, key, { value: result, enumerable: true, configurable: true, writable: true })
  }
}

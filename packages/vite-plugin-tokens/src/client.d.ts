declare module "virtual:tokens" {
  import type tokens from "token-source"

  type Vars<T> = {
    [K in keyof T as T[K] extends (...args: never[]) => unknown ? never : K]:
      T[K] extends object ? Vars<T[K]> : string
  }

  export const vars: Vars<typeof tokens>
}

declare module "virtual:tokens.css" {}

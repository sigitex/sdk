# @sigitex/vite-plugin-tokens

Define tokens in TypeScript. Use their CSS custom properties from SCSS, plain CSS, or TypeScript.

## Setup

Use Vite 8.3 or later in the 8.x series. For SCSS, install `sass-embedded` or `sass`.

```sh
bun add -d @sigitex/vite-plugin-tokens sass-embedded
```

Register the plugin in `vite.config.ts`:

```ts
import { tokens } from "@sigitex/vite-plugin-tokens"
import { defineConfig } from "vite"

export default defineConfig({ plugins: [tokens()] })
```

Add `token-source` to the application's TypeScript paths and include the client types. Keep existing paths and types.

```json
{
  "compilerOptions": {
    "paths": { "token-source": ["./src/tokens.ts"] },
    "types": ["vite/client", "@sigitex/vite-plugin-tokens/client"]
  }
}
```

The plugin and TypeScript use the same alias. If referenced projects point to different token files, select the application project with Vite's `tsconfig` option.

Default-export a plain object from `src/tokens.ts`:

```ts
export default {
  color: { primary: "#ff6600", primaryHover: "#e65c00" },
  spacing: { 2: "8px" },
}
```

Import the declarations once in the application entry:

```ts
import "virtual:tokens.css"
```

## Use tokens

Each SCSS file can import references without repeating the `:root` declarations:

```scss
@use "tokens" as *;

.button {
  color: $color-primary;
  padding: $spacing-2;
  &:hover { color: $color-primary-hover; }
}
```

`$color-primary` emits `var(--color-primary)`. Use that same expression in plain CSS. Override `--color-primary` on an element to change the value in its subtree.

```ts
import { vars } from "virtual:tokens"
import tokens from "./tokens"

vars.color.primary   // "var(--color-primary)"
tokens.color.primary // "#ff6600"
```

Import `vars` alone to keep the token source and builder out of browser JavaScript. Value edits, including edits to local dependencies, hot-update the CSS. Path changes also refresh the references and affected SCSS. Direct imports of the source follow normal Vite module updates.

## Compose definitions

Use `createTokens()` instead of a plain object for typed references to earlier definitions:

```ts
import { createTokens } from "@sigitex/vite-plugin-tokens/tokens"

export default createTokens()
  .define({ color: { primary: "#ff6600" }, spacing: { 2: "8px" } })
  .define(t => ({
    color: {
      primaryHover: `color-mix(in oklch, ${t.color.primary}, black 15%)`,
    },
  }))
```

Each `define()` mutates the same tree and returns it with the updated type. Groups merge recursively. Later leaves replace earlier leaves. Replacing a group with a leaf or vice versa warns and keeps the replacement. The builder reserves `define` at the root.

Use plain objects for groups, finite numbers for unitless values, and strings for CSS text. Include units, quotes and list separators in the string. Keys start with a letter or digit and use ASCII letters, digits and hyphens. Nested paths flatten to kebab-case: `color.primaryHover` becomes `--color-primary-hover`. If different paths flatten to one name, the plugin warns and emits the last value.

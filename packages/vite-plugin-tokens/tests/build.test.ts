import { expect, test } from "bun:test"
import { build } from "vite"
import { ViteApp } from "./ViteApp"

test("production resolves an inherited alias and shares declarations across Sass entries", async () => {
  using app = new ViteApp()
  const result = await build({ ...app.config, build: { write: false, minify: false, cssMinify: false } })
  const outputs = (Array.isArray(result) ? result : [result]).flatMap(bundle => "output" in bundle ? bundle.output : [])
  const css = outputs.filter(o => o.type === "asset").map(o => o.source).join("")
  const js = outputs.filter(o => o.type === "chunk").map(o => o.code).join("")

  expect(css.match(/--spacing-small:\s*8px/g)).toHaveLength(1)
  expect(css).toContain("padding: var(--spacing-small)")
  expect(css).toContain("margin: var(--spacing-small)")
  expect(js).toContain("var(--spacing-small)")
  expect(js).not.toContain("8px")
  expect(js).not.toContain("theme.ts")
})

test("an unresolved token entry reports the alias instead of a Sass error", async () => {
  using app = new ViteApp()
  app.write("base.json", "{}")
  await expect(build({ ...app.config, build: { write: false } })).rejects.toThrow("token-source")
})

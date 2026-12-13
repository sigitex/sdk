import { expect, expectTypeOf, spyOn, test } from "bun:test"
import { createTokens } from "@sigitex/vite-plugin-tokens/tokens"

test("callbacks see earlier paths as CSS references at any depth", () => {
  const tree = createTokens()
    .define({ color: { primaryHover: "#fff" }, spacing: { 2: "8px" } })
    .define(t => ({
      color: { accent: `color-mix(in oklch, ${t.color.primaryHover}, black 15%)` },
      button: { padding: t.spacing[2] },
    }))
    .define(t => ({ link: t.color.accent }))

  expect(tree.color).toEqual({
    primaryHover: "#fff",
    accent: "color-mix(in oklch, var(--color-primary-hover), black 15%)",
  })
  expect(tree.link).toBe("var(--color-accent)")
  expect(tree.button.padding).toBe("var(--spacing-2)")
  expectTypeOf(tree.color.primaryHover).toEqualTypeOf<"#fff">()
})

test("each builder owns its groups and mutates only its own tree", () => {
  const shared = { spacing: { small: 4 } }
  const first = createTokens().define(shared)
  const second = createTokens().define(shared)
  const updated = first.define({ spacing: { small: "1rem" } })
  expect(Object.is(updated, first)).toBe(true)
  expectTypeOf(updated.spacing.small).toEqualTypeOf<"1rem">()
  expect(second.spacing.small).toBe(4)
  expect(shared.spacing.small).toBe(4)
  expect(Object.keys(first)).toEqual(["spacing"])
})

test("only group and leaf replacements warn, and later types win", () => {
  using warn = spyOn(console, "warn").mockImplementation(() => {})
  const tree = createTokens()
    .define({ a: { x: 1 }, b: 2, c: 3 })
    .define({ a: "one", b: { x: 2 }, c: 4 })
  expect(tree).toMatchObject({ a: "one", b: { x: 2 }, c: 4 })
  expectTypeOf(tree.a).toEqualTypeOf<"one">()
  expectTypeOf(tree.b.x).toEqualTypeOf<2>()
  expect(warn).toHaveBeenCalledTimes(2)
  expect(warn).toHaveBeenCalledWith(expect.stringContaining("'a'"))
  expect(warn).toHaveBeenCalledWith(expect.stringContaining("'b'"))
})

test("rejects reserved root keys and unknown references", () => {
  // @ts-expect-error The builder owns the root method.
  expect(() => createTokens().define({ define: 1 })).toThrow("reserved")
  const tree = createTokens().define({ nested: { define: 1 } })
  tree.define(t => {
    // @ts-expect-error Missing references must not degrade to a string index.
    expect(t.nested.missing).toBeUndefined()
    return { alias: t.nested.define }
  })
})

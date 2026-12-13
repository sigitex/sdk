import { expect, spyOn, test } from "bun:test"
import { TokenTree } from "../src/TokenTree"
import tokens from "./tokens"

test("one tree supplies CSS values, Sass variables, and nested references", () => {
  const { css, scss, vars } = TokenTree.serialize(tokens)
  expect(css).toBe(`:root {
  --color-primary-hover: #fc0;
  --spacing-2: 8px;
  --button-fg: var(--color-primary-hover);
  --opacity: 0.5;
  --font: "Inter", sans-serif;
}`)
  expect(scss).toBe(`$color-primary-hover: var(--color-primary-hover);
$spacing-2: var(--spacing-2);
$button-fg: var(--button-fg);
$opacity: var(--opacity);
$font: var(--font);`)
  expect(vars).toEqual({
    color: { primaryHover: "var(--color-primary-hover)" },
    spacing: { 2: "var(--spacing-2)" },
    "button-fg": "var(--button-fg)",
    opacity: "var(--opacity)",
    font: "var(--font)",
  })
})

test("different paths with one output name warn and share the last value", () => {
  using warn = spyOn(console, "warn").mockImplementation(() => {})
  const { css, scss, vars } = TokenTree.serialize({
    color: { primary: "#fff" },
    colorPrimary: "#000",
  })
  expect(warn).toHaveBeenCalledWith(expect.stringMatching(/color\.primary.*colorPrimary.*--color-primary/))
  expect(css).toBe(":root {\n  --color-primary: #000;\n}")
  expect(scss).toBe("$color-primary: var(--color-primary);")
  expect(vars).toEqual({ color: { primary: "var(--color-primary)" }, colorPrimary: "var(--color-primary)" })
})

test("reports invalid exports, values and keys at the source", () => {
  expect(() => TokenTree.serialize([])).toThrow("default token export")
  for (const bad of [false, null, undefined, ["1px"], new Date(), () => 1, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(() => TokenTree.serialize({ space: { bad } })).toThrow("space.bad")
  }
  expect(() => TokenTree.serialize({ "bad key": "2px" })).toThrow("bad key")
})

test("shared groups are valid, circular groups report the full path", () => {
  const shared: TokenTree = { small: 8 }
  const tree = { a: shared, b: shared }
  expect(TokenTree.serialize(tree).vars).toEqual({
    a: { small: "var(--a-small)" },
    b: { small: "var(--b-small)" },
  })
  shared.loop = tree
  expect(() => TokenTree.serialize(tree)).toThrow("a.loop")
})

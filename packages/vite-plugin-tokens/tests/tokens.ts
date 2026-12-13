import { createTokens } from "@sigitex/vite-plugin-tokens/tokens"

export default createTokens()
  .define({ color: { primaryHover: "#fc0" }, spacing: { 2: "8px" } })
  .define(t => ({
    "button-fg": t.color.primaryHover,
    opacity: 0.5,
    font: '"Inter", sans-serif',
  }))

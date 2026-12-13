import { expect, spyOn, test } from "bun:test"
import { createServer, type HotPayload, type ViteDevServer } from "vite"
import { ViteApp } from "./ViteApp"

test("hot updates distinguish value changes from new token paths", async () => {
  using app = new ViteApp()
  const server = await createServer({
    ...app.config,
    server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    const client = server.environments.client
    const css = "\0virtual:tokens.css"
    const vars = "\0virtual:tokens"
    for (const id of ["/main.ts", css, vars, "/a.scss", "/b.scss"]) {
      await client.transformRequest(id)
    }

    // The watcher may coalesce rapid saves into one notification.
    app.write("size.ts", "export const size = 10")
    const change = update(server, app.file("size.ts"))
    app.write("size.ts", "export const size = 12")
    expect(await change).toEqual([css])
    expect((await client.transformRequest(css))?.code).toContain("12px")

    app.write("theme.ts", 'export default { spacing: { small: "2em", large: "4em" } }')
    expect(await update(server, app.file("theme.ts"))).toEqual([vars, css, "/a.scss", "/b.scss"])
    expect((await client.transformRequest(vars))?.code).toContain("var(--spacing-large)")
  } finally {
    await server.close()
  }
})

async function update(server: ViteDevServer, file: string) {
  const { promise, resolve, reject } = Promise.withResolvers<string[]>()
  using _send = spyOn(server.environments.client.hot, "send").mockImplementation((payload: HotPayload | string) => {
    if (typeof payload === "string") {
      return
    }
    if (payload.type === "update") {
      resolve(payload.updates.map(item => item.path).toSorted())
    } else {
      reject(new Error(`Unexpected HMR message: ${JSON.stringify(payload)}`))
    }
  })
  server.watcher.emit("change", file)
  return await promise
}

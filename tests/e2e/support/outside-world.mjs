/**
 * Loaded into the web server of an end-to-end run. Product photos go to a store in
 * memory instead of the real one, and no other request leaves this computer.
 */
const store = new Map();
const host = "e2e-project.supabase.co";

globalThis.fetch = new Proxy(globalThis.fetch, {
  async apply(target, self, args) {
    const request = new Request(...args);
    const { hostname, pathname } = new URL(request.url);
    if (hostname === "127.0.0.1") return Reflect.apply(target, self, args);
    if (hostname !== host)
      throw new Error(`An end-to-end run must not contact ${hostname}.`);
    const path = pathname.replace("/storage/v1/", "");
    if (path === "bucket/photos") return Response.json({ public: false });
    const key = path.replace(/^object\/(authenticated\/)?/, "");
    if (request.method === "POST") {
      store.set(key, {
        body: await request.arrayBuffer(),
        type: request.headers.get("content-type") ?? "",
      });
      return Response.json({ Key: key });
    }
    const photo = store.get(key);
    return photo
      ? new Response(photo.body, { headers: { "Content-Type": photo.type } })
      : new Response(null, { status: 404 });
  },
});

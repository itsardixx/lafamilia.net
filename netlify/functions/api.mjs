
import { getStore } from "@netlify/blobs";

const CODE = process.env.ADMIN_PASSWORD;

const DEFAULT = {
  name: "LA FAMILIA",
  tagline: "THE BEST CLAN",
  logo: "/logo.png",
  warning: "NË CLAN LEJOHEN VETËM PERSONAT +17 VJEÇ",
  positions: ["Lojtar", "Admin", "Moderator", "Driver"],
  sections: {
    members: "Lojtarët",
    gallery: "Foto nga ne",
    apply: "Kërkesë për clan",
    rules: "Kujdes"
  },
  members: [
    { group: "LEADER", role: "LEADER", name: "ZIRO", gameId: "ELBAS4N1", tiktok: "lf_ziro", recv: true },
    { group: "LEADER", role: "LEADER 2", name: "BLACK", gameId: "BL4CK", tiktok: "user_kd17", recv: true },
    { group: "LEADER", role: "LEADER 3", name: "KRUTANI", gameId: "AK000111", tiktok: "krutan111", recv: true },
    { group: "LOJTARËT", role: "Lojtar", name: "TOP G", gameId: "HD615863", tiktok: "topg_044", recv: false },
    { group: "LOJTARËT", role: "President", name: "TOTO", gameId: "GITO777", tiktok: "toto77", recv: false },
    { group: "LOJTARËT", role: "Lojtar", name: "LEDI", gameId: "QN424864", tiktok: "lf_ledi_007", recv: false },
    { group: "LOJTARËT", role: "Lojtar", name: "GH000ST", gameId: "ARDI777", tiktok: "", recv: false },
    { group: "ADMIN", role: "Admin", name: "BIGU", gameId: "KL000000", tiktok: "b1gu_5", recv: false }
  ],
  gallery: ["/foto-1.jpg", "/foto-2.jpg", "/foto-3.jpg"],
  messageTemplate: "Çkemi bro, unë dua të futem në clanin LA FAMILIA në pozicionin {pozicioni}, shpresoj të më pranoni.",
  music: { url: "", title: "" },
  footer: "ME RESPEKT NGA LIDERAT E LA FAMILIA\nZIRO - BLACK - KRUTANI"
};

const json = (d, s = 200) =>
  new Response(JSON.stringify(d), {
    status: s,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store"
    }
  });

export default async (req) => {
  const p = new URL(req.url).pathname;
  const store = getStore("lafamilia");

  const authed =
    Boolean(CODE) &&
    req.headers.get("x-admin-code") === CODE;

  // GET DATA
  if (p === "/api/data" && req.method === "GET") {
    const d = await store.get("data", { type: "json" });
    return json(d || DEFAULT);
  }

  // ADMIN LOGIN
  if (p === "/api/login" && req.method === "POST") {
    return authed
      ? json({ ok: true })
      : json({ error: "Kodi gabim" }, 401);
  }

  // SAVE WEBSITE DATA
  if (p === "/api/data" && req.method === "POST") {
    if (!authed) {
      return json({ error: "Kodi gabim" }, 401);
    }

    await store.setJSON("data", await req.json());
    return json({ ok: true });
  }

  // UPLOAD IMAGE
  if (p === "/api/upload" && req.method === "POST") {
    if (!authed) {
      return json({ error: "Kodi gabim" }, 401);
    }

    const { data } = await req.json();

    if (
      typeof data !== "string" ||
      !/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(data)
    ) {
      return json({ error: "Foto e pavlefshme" }, 400);
    }

    const key =
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 6);

    await store.set("img-" + key, data);

    return json({ url: "/api/img/" + key });
  }

  // GET IMAGE
  if (p.startsWith("/api/img/") && req.method === "GET") {
    const key = p.split("/").pop();

    if (!/^[a-z0-9]+$/i.test(key)) {
      return new Response("Not found", { status: 404 });
    }

    const d = await store.get("img-" + key);

    if (!d) {
      return new Response("Not found", { status: 404 });
    }

    const m = d.match(
      /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i
    );

    if (!m) {
      return new Response("Bad image", { status: 500 });
    }

    const buf = Buffer.from(m[2], "base64");

    const h = {
      "content-type": m[1],
      "cache-control": "public, max-age=31536000",
      "accept-ranges": "bytes"
    };

    const rg = (req.headers.get("range") || "")
      .match(/bytes=(\d*)-(\d*)/);

    if (rg) {
      const a = rg[1] ? +rg[1] : 0;
      const b = rg[2]
        ? Math.min(+rg[2], buf.length - 1)
        : buf.length - 1;

      if (a > b || a >= buf.length) {
        return new Response(null, {
          status: 416,
          headers: {
            "content-range": `bytes */${buf.length}`
          }
        });
      }

      return new Response(buf.subarray(a, b + 1), {
        status: 206,
        headers: {
          ...h,
          "content-range": `bytes ${a}-${b}/${buf.length}`,
          "content-length": String(b - a + 1)
        }
      });
    }

    return new Response(buf, { headers: h });
  }

  return json({ error: "Not found" }, 404);
};

export const config = { path: "/api/*" };

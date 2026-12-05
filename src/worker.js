// Serveur de Kalima : vérifie le code professeur, puis sert l'application (dossier public).
// Le code se règle dans Cloudflare : Paramètres > Variables et secrets > TEACHER_CODE (type Secret).

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

// Compare deux textes sans révéler, par le temps de réponse, où ils diffèrent.
async function same(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/prof") {
      if (request.method !== "POST") return json({ ok: false }, 405);
      if (!env.TEACHER_CODE) return json({ ok: false, error: "no-code" }, 500);
      const body = await request.json().catch(() => ({}));
      const code = String(body.code || "").trim();
      const ok = code !== "" && (await same(code, String(env.TEACHER_CODE).trim()));
      if (!ok) await new Promise((r) => setTimeout(r, 800)); // freine les essais au hasard
      return json({ ok });
    }
    return env.ASSETS.fetch(request);
  },
};

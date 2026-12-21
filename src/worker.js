// Serveur de Bayān (anciennement Kalima).
// - /api/prof     : vérifie le code professeur (secret TEACHER_CODE).
// - /api/corrige  : Claude prépare le corrigé complet d'une phrase (espace professeur).
// - /api/lire     : Claude lit une phrase écrite au stylet (espace professeur).
// - /api/tableau  : Claude lit l'écriture au stylet et corrige l'analyse (espace professeur).
// - /api/eleve/*  : comptes élèves et analyses enregistrées (base KV « DB »).
// - /api/prof/eleves, /api/prof/analyses, /api/prof/analyse : le professeur voit le travail des élèves.
// - /api/prof/codes* et /api/prof/acces : codes d'accès à durée limitée (1, 3, 6 ou 12 mois).
// Secrets à régler dans Cloudflare : TEACHER_CODE, ANTHROPIC_API_KEY. Facultatif : CLAUDE_MODEL.

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

async function same(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}
const isProf = async (code, env) => !!env.TEACHER_CODE && String(code || "").trim() !== "" && (await same(String(code).trim(), String(env.TEACHER_CODE).trim()));

const ROLES = "fail (فاعل), maf (مفعول به), mub (مبتدأ), kha (خبر), maj (اسم مجرور بحرف جر), mud (مضاف إليه), nat (نعت), nf (نائب فاعل), ik (اسم كان), kk (خبر كان), ii (اسم إنّ), ki (خبر إنّ), atf (معطوف), hal (حال), zarf (ظرف / مفعول فيه), tam (تمييز), bad (بدل), taw (توكيد), mutl (مفعول مطلق), ajl (مفعول لأجله), mun (منادى), must (مستثنى), isml (اسم لا النافية للجنس), fsh (فعل الشرط, verbe), jsh (جواب الشرط, verbe), autre (autre rôle), non (aucun rôle : verbe ou ḥarf)";

const METHODE = `Tu es un professeur de grammaire arabe (naḥw) très rigoureux. Tu travailles pour l'application Bayān, qui enseigne l'iʿrāb avec l'image des trônes :
- Trône R = Rafʿ (marfūʿ), N = Naṣb (manṣūb), J = Jarr (majrūr), Z = Jazm (majzūm), O = trône neutre.
- Sur le trône neutre (O) : les ḥurūf et les verbes qui n'ont pas de place dans l'iʿrāb (verbe au passé, verbe à l'impératif). Ils sont mabnī.
- Un nom mabnī qui a une fonction (démonstratif, pronom, relatif, ism lā…) s'assoit sur le trône de sa place (fī maḥalli rafʿ → R, fī maḥalli naṣb → N, fī maḥalli jarr → J) ; sa couronne est « x » (aucune : mot figé).
- Le verbe au présent s'assoit sur R, N ou Z selon son cas. Dans une phrase conditionnelle avec un outil jāzim (إِنْ، مَنْ، مَتَى…), le verbe de la condition (rôle fsh) et sa réponse (rôle jsh) sont sur Z. « إِنْ » est un ḥarf (trône O, harf « حَرْفُ شَرْطٍ جَازِمٌ ») ; « مَنْ، مَا، مَتَى… » sont des noms de condition figés, sur le trône de leur place (couronne x).
- Couronnes : d ḍamma, f fatḥa, k kasra, s sukūn, w wāw, a alif, y yāʾ, nt thubūt an-nūn, nh ḥadhf an-nūn, hl ḥadhf ḥarf al-ʿilla, x aucune (mot figé). Le tanwīn compte comme sa voyelle.
- Rôles possibles (codes) : ${ROLES}.
- L'analyse complète (iʿrāb) suit TOUJOURS cet ordre : nature, trône, rôle, couronne, entièrement vocalisée. Exemples du style attendu :
  « اسْمٌ مَرْفُوعٌ، فَاعِلٌ، وَعَلَامَةُ رَفْعِهِ الضَّمَّةُ الظَّاهِرَةُ »
  « اسْمٌ مَجْرُورٌ بِـ«إِلَى»، وَعَلَامَةُ جَرِّهِ الكَسْرَةُ الظَّاهِرَةُ »
  « فِعْلٌ مَاضٍ مَبْنِيٌّ عَلَى الفَتْحِ، لَا مَحَلَّ لَهُ مِنَ الإِعْرَابِ »
  « فِعْلٌ مُضَارِعٌ مَجْزُومٌ بِـ«لَمْ»، وَعَلَامَةُ جَزْمِهِ السُّكُونُ »
  « حَرْفُ جَرٍّ، مَبْنِيٌّ عَلَى السُّكُونِ، لَا مَحَلَّ لَهُ مِنَ الإِعْرَابِ »
  « اسْمُ إِشَارَةٍ مَبْنِيٌّ عَلَى السُّكُونِ فِي مَحَلِّ رَفْعٍ، مُبْتَدَأٌ »
Pour le nom « الله », commence son iʿrāb par « لَفْظُ الجَلَالَةِ » suivi de son cas entre parenthèses, par exemple : « لَفْظُ الجَلَالَةِ (اسْمٌ مَجْرُورٌ)، مُضَافٌ إِلَيْهِ، وَعَلَامَةُ جَرِّهِ الكَسْرَةُ الظَّاهِرَةُ ».
Après قَالَ / يَقُولُ / قُلْ, la phrase rapportée est « مَقُولُ القَوْلِ » : analyse ses mots normalement, et ajoute à l'iʿrāb du dernier mot « وَالجُمْلَةُ … فِي مَحَلِّ نَصْبٍ مَقُولُ القَوْلِ ».
Sois exact : en cas de doute grammatical réel, choisis l'analyse la plus courante chez les grammairiens et signale-le dans l'explication.`;

async function claude(env, body) {
  // Certains modèles refusent tool_choice "tool" : on laisse le modèle choisir ("auto")
  // en lui demandant d'appeler l'outil, et on lit aussi un JSON écrit en texte si besoin.
  const name = body.tool_choice && body.tool_choice.name;
  const req = { ...body, tool_choice: { type: "auto" } };
  if (name) req.system = (body.system || "") + `\n\nIMPORTANT : réponds uniquement en appelant l'outil « ${name} », sans aucun texte autour.`;
  const res = await fetch(env.ANTHROPIC_URL || "https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: env.CLAUDE_MODEL || "claude-sonnet-5-5", max_tokens: 8000, ...req }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data.error && data.error.message) || "Erreur Claude " + res.status);
  const content = data.content || [];
  const tool = content.find((c) => c.type === "tool_use" && (!name || c.name === name)) || content.find((c) => c.type === "tool_use");
  if (tool) return tool.input;
  const text = content.filter((c) => c.type === "text").map((c) => c.text).join("\n");
  const m = text.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch (e) {} }
  throw new Error("Claude n'a pas renvoyé le corrigé sous la forme attendue. Réessaie.");
}

const CORRIGE_TOOL = {
  name: "corrige",
  description: "Le corrigé complet de la phrase, un élément par mot, dans l'ordre des mots donnés.",
  input_schema: {
    type: "object",
    properties: {
      mots: {
        type: "array",
        items: {
          type: "object",
          properties: {
            mot: { type: "string" },
            trone: { type: "string", enum: ["R", "N", "J", "Z", "O"] },
            nature: { type: "string", enum: ["i", "f", "h"], description: "i nom, f verbe, h ḥarf" },
            role: { type: "string", enum: ["fail", "maf", "mub", "kha", "maj", "mud", "nat", "nf", "ik", "kk", "ii", "ki", "atf", "hal", "zarf", "tam", "bad", "taw", "mutl", "ajl", "mun", "must", "isml", "fsh", "jsh", "autre", "non"] },
            couronne: { type: "string", enum: ["d", "f", "k", "s", "w", "a", "y", "nt", "nh", "hl", "x"] },
            harf: { type: "string", description: "Pour un ḥarf seulement : son nom complet vocalisé, ex. حَرْفُ جَزْمٍ. Sinon chaîne vide." },
            irab: { type: "string", description: "L'iʿrāb complet vocalisé, dans l'ordre nature, trône, rôle, couronne." },
            explication: { type: "string", description: "Une phrase simple en français pour un élève." },
          },
          required: ["mot", "trone", "nature", "role", "couronne", "harf", "irab", "explication"],
        },
      },
    },
    required: ["mots"],
  },
};

const TABLEAU_TOOL = {
  name: "correction_tableau",
  description: "Lecture de l'écriture manuscrite du tableau et correction de l'analyse.",
  input_schema: {
    type: "object",
    properties: {
      transcription: { type: "string", description: "Tout le texte lu sur le tableau, tel qu'il est écrit." },
      mots: {
        type: "array",
        items: {
          type: "object",
          properties: {
            mot: { type: "string" },
            ecrit: { type: "string", description: "L'analyse écrite pour ce mot sur le tableau, ou chaîne vide." },
            verdict: { type: "string", enum: ["juste", "partiel", "faux", "absent"] },
            remarque: { type: "string", description: "En français, court : ce qui est juste ou ce qui manque/est faux, avec la bonne formule si besoin." },
          },
          required: ["mot", "ecrit", "verdict", "remarque"],
        },
      },
      bilan: { type: "string", description: "Une ou deux phrases en français." },
    },
    required: ["transcription", "mots", "bilan"],
  },
};


// ---------- Espace élève (base Cloudflare KV « DB ») ----------
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const b64u = (str) => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (str) => decodeURIComponent(escape(atob(str.replace(/-/g, "+").replace(/_/g, "/"))));
const keyName = (nom) => String(nom || "").trim().replace(/\s+/g, " ").toLowerCase();
async function secret(env) {
  let s = await env.DB.get("cfg:secret");
  if (!s) { s = hex(crypto.getRandomValues(new Uint8Array(32))); await env.DB.put("cfg:secret", s); }
  return s;
}
async function hmac(env, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(await secret(env)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
async function hashPw(pw, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
// Jeton de session : nom.version-du-mot-de-passe.expiration.signature
// (changer ou réinitialiser le mot de passe invalide les anciennes sessions).
async function makeToken(env, k, pv) {
  const exp = Date.now() + 180 * 864e5;
  const payload = b64u(k) + "." + (pv || 0) + "." + exp;
  return payload + "." + (await hmac(env, payload));
}
async function readToken(env, t) {
  const [a, pv, exp, sig] = String(t || "").split(".");
  if (!a || !pv || !exp || !sig || +exp < Date.now()) return null;
  if (!(await same(sig, await hmac(env, a + "." + pv + "." + exp)))) return null;
  let k; try { k = unb64u(a); } catch (e) { return null; }
  const u = await env.DB.get("u:" + k, "json");
  if (!u || String(u.pv || 0) !== pv) return null;
  return k;
}
// ---------- Codes d'accès à durée limitée ----------
// Clé « c:XXXXXXXX » : { code, m (mois), lab, cree, actif, n (élèves) }.
// Chaque élève a « exp » (fin de son accès, en ms). Un compte créé avant les codes n'a pas « exp » : accès sans limite.
// m = 0 : code illimité. Un élève entré avec un code illimité (« ilc ») perd l'accès si ce code est désactivé ou supprimé.
const MOIS = [1, 3, 6, 12];
const DUREES = [0, 1, 3, 6, 12];
const normCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(8));
  const s = [...r].map((x) => ALPH[x % ALPH.length]).join("");
  return s.slice(0, 4) + "-" + s.slice(4);
}
const addMonths = (from, m) => { const d = new Date(from); d.setUTCMonth(d.getUTCMonth() + m); return d.getTime(); };
// Fin d'accès réelle : null = sans limite ; nombre = date de fin (ms).
async function effExp(env, u) {
  if (!("exp" in u) || u.exp === null) {
    if (!u.ilc) return null;
    const c = await env.DB.get("c:" + u.ilc, "json");
    return c && c.actif ? null : (c && c.offAt) || Date.now();
  }
  return u.exp;
}
const isOn = (x) => x === null || x > Date.now();
async function putUser(env, k, u) {
  const metadata = { nom: u.nom, cree: u.cree };
  if ("exp" in u) metadata.exp = u.exp;
  if (u.ilc) metadata.ilc = u.ilc;
  await env.DB.put("u:" + k, JSON.stringify(u), { metadata });
}
async function useCode(env, u, code) {
  const key = "c:" + normCode(code);
  const c = normCode(code).length >= 6 ? await env.DB.get(key, "json") : null;
  if (!c || !c.actif) return "acces-code";
  u.codes = u.codes || [];
  if (u.codes.includes(normCode(code))) return "deja";
  if ((c.n || 0) >= 1) return "utilise"; // un code = un seul élève
  const cur = await effExp(env, u);
  if (cur === null && c.m) return "illimite";
  if (!c.m) { u.exp = null; u.ilc = normCode(code); }
  else { delete u.ilc; u.exp = addMonths(cur && cur > Date.now() ? cur : Date.now(), c.m); }
  u.codes.push(normCode(code));
  c.n = (c.n || 0) + 1;
  c.par = u.nom;
  c.le = new Date().toISOString();
  await env.DB.put(key, JSON.stringify(c));
  return "";
}
async function setPassword(env, k, u, mdp) {
  u.salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  u.hash = await hashPw(mdp, u.salt);
  u.pv = (u.pv || 0) + 1;
  await putUser(env, k, u);
  return u;
}
async function eleveApi(path, body, request, env) {
  if (!env.DB) return json({ ok: false, error: "no-db" }, 500);
  if (path === "/api/eleve/inscription" || path === "/api/eleve/connexion") {
    const nom = String(body.nom || "").trim().replace(/\s+/g, " ");
    const mdp = String(body.mdp || "");
    const k = keyName(nom);
    if (!/^[\p{L}\p{N} _.-]{2,30}$/u.test(nom)) return json({ ok: false, error: "nom" }, 400);
    if (mdp.length < 4 || mdp.length > 100) return json({ ok: false, error: "mdp" }, 400);
    const u = await env.DB.get("u:" + k, "json");
    if (path === "/api/eleve/inscription") {
      if (u) return json({ ok: false, error: "pris" }, 409);
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      const nu = { nom, salt, hash: await hashPw(mdp, salt), cree: new Date().toISOString(), exp: 0 };
      const err = await useCode(env, nu, body.code);
      if (err) { await new Promise((r) => setTimeout(r, 600)); return json({ ok: false, error: err }, 400); }
      await putUser(env, k, nu);
      return json({ ok: true, nom, exp: nu.exp, token: await makeToken(env, k, 0) });
    }
    if (!u || !(await same(u.hash, await hashPw(mdp, u.salt)))) { await new Promise((r) => setTimeout(r, 800)); return json({ ok: false, error: "identifiants" }, 401); }
    return json({ ok: true, nom: u.nom, exp: await effExp(env, u), token: await makeToken(env, k, u.pv) });
  }
  const k = await readToken(env, request.headers.get("x-eleve"));
  if (!k) return json({ ok: false, error: "session" }, 401);
  const me = await env.DB.get("u:" + k, "json");
  if (!me) return json({ ok: false, error: "session" }, 401);
  const myExp = await effExp(env, me);
  if (path === "/api/eleve/moi") return json({ ok: true, nom: me.nom, exp: myExp });
  if (path === "/api/eleve/code") {
    const err = await useCode(env, me, body.code);
    if (err) { await new Promise((r) => setTimeout(r, 600)); return json({ ok: false, error: err }, 400); }
    await putUser(env, k, me);
    return json({ ok: true, exp: me.exp });
  }
  if (path !== "/api/eleve/changer" && !isOn(myExp)) return json({ ok: false, error: "acces", exp: myExp }, 403);
  if (path === "/api/eleve/enregistrer") {
    const rec = body.rec;
    const txt = JSON.stringify(rec || null);
    if (!rec || txt.length > 100000) return json({ ok: false, error: "analyse" }, 400);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const phrase = String((rec.words || []).filter((w) => !w.grp).map((w) => w.w).join(" ").replace(/ ـ/g, "")).slice(0, 120);
    await env.DB.put("a:" + k + ":" + id, txt, { metadata: { d: rec.d || "", p: phrase, sc: rec.score || null } });
    return json({ ok: true, id });
  }
  if (path === "/api/eleve/changer") {
    const u = await env.DB.get("u:" + k, "json");
    const neu = String(body.nouveau || "");
    if (neu.length < 4 || neu.length > 100) return json({ ok: false, error: "mdp" }, 400);
    if (!u || !(await same(u.hash, await hashPw(String(body.ancien || ""), u.salt)))) { await new Promise((r) => setTimeout(r, 800)); return json({ ok: false, error: "ancien" }, 400); }
    const nu = await setPassword(env, k, u, neu);
    return json({ ok: true, token: await makeToken(env, k, nu.pv) });
  }
  if (path === "/api/eleve/liste") return json({ ok: true, items: await listAnalyses(env, k) });
  if (path === "/api/eleve/ouvrir") return json({ ok: true, rec: await env.DB.get("a:" + k + ":" + String(body.id || ""), "json") });
  if (path === "/api/eleve/supprimer") { await env.DB.delete("a:" + k + ":" + String(body.id || "")); return json({ ok: true }); }
  return json({ ok: false }, 404);
}
async function listAnalyses(env, k) {
  const out = [];
  let cursor;
  do {
    const r = await env.DB.list({ prefix: "a:" + k + ":", cursor });
    r.keys.forEach((x) => out.push({ id: x.name.split(":").pop(), ...(x.metadata || {}) }));
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor && out.length < 2000);
  return out.reverse();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (request.method !== "POST") return json({ ok: false }, 405);
    const body = await request.json().catch(() => ({}));

    if (url.pathname === "/api/prof") {
      if (!env.TEACHER_CODE) return json({ ok: false, error: "no-code" }, 500);
      const ok = await isProf(body.code, env);
      if (!ok) await new Promise((r) => setTimeout(r, 800));
      return json({ ok });
    }

    if (url.pathname.startsWith("/api/eleve/")) return eleveApi(url.pathname, body, request, env);

    // Les adresses suivantes sont réservées au professeur.
    if (!(await isProf(request.headers.get("x-prof-code"), env))) {
      await new Promise((r) => setTimeout(r, 800));
      return json({ ok: false, error: "code" }, 401);
    }
    if (url.pathname === "/api/prof/eleves") {
      if (!env.DB) return json({ ok: false, error: "no-db" }, 500);
      const out = []; let cursor;
      do { const r = await env.DB.list({ prefix: "u:", cursor }); r.keys.forEach((x) => { const md = x.metadata || {}; out.push({ k: x.name.slice(2), nom: md.nom || x.name.slice(2), exp: "exp" in md ? md.exp : null, ilc: md.ilc || "" }); });
      const codes = {};
      for (const e of out) if (e.ilc && e.exp === null) { if (!(e.ilc in codes)) codes[e.ilc] = await env.DB.get("c:" + e.ilc, "json"); const c = codes[e.ilc]; if (!c || !c.actif) e.exp = (c && c.offAt) || 0; } cursor = r.list_complete ? null : r.cursor; } while (cursor);
      out.sort((a, b) => a.nom.localeCompare(b.nom));
      return json({ ok: true, eleves: out });
    }
    if (url.pathname.startsWith("/api/prof/codes")) {
      if (!env.DB) return json({ ok: false, error: "no-db" }, 500);
      if (url.pathname === "/api/prof/codes/creer") {
        const m = +body.m;
        if (!DUREES.includes(m)) return json({ ok: false, error: "duree" }, 400);
        const nb = Math.max(1, Math.min(40, Math.floor(+body.nb || 1)));
        const lab = String(body.lab || "").trim().slice(0, 60), list = [];
        for (let i = 0; i < nb; i++) {
          let code, tries = 0;
          do { code = newCode(); tries++; } while ((await env.DB.get("c:" + normCode(code))) && tries < 5);
          const c = { code, m, lab, cree: new Date(Date.now() + i).toISOString(), actif: true, n: 0 };
          await env.DB.put("c:" + normCode(code), JSON.stringify(c));
          list.push(c);
        }
        return json({ ok: true, c: list[0], list });
      }
      const key = "c:" + normCode(body.code);
      if (url.pathname === "/api/prof/codes/basculer") {
        const c = await env.DB.get(key, "json");
        if (!c) return json({ ok: false, error: "inconnu" }, 404);
        c.actif = !c.actif;
        if (c.actif) delete c.offAt; else c.offAt = Date.now();
        await env.DB.put(key, JSON.stringify(c));
        return json({ ok: true, c });
      }
      if (url.pathname === "/api/prof/codes/supprimer") {
        const c = await env.DB.get(key, "json");
        // un code illimité supprimé reste en mémoire, désactivé, pour que ses élèves perdent bien l'accès
        if (c && c.m === 0 && (c.n || 0) > 0) { c.actif = false; c.offAt = c.offAt || Date.now(); c.sup = true; await env.DB.put(key, JSON.stringify(c)); }
        else await env.DB.delete(key);
        return json({ ok: true });
      }
      const out = []; let cursor;
      do { const r = await env.DB.list({ prefix: "c:", cursor }); for (const x of r.keys) { const c = await env.DB.get(x.name, "json"); if (c && !c.sup) out.push(c); } cursor = r.list_complete ? null : r.cursor; } while (cursor);
      out.sort((a, b) => String(b.cree).localeCompare(String(a.cree)));
      return json({ ok: true, codes: out });
    }
    if (url.pathname === "/api/prof/acces") {
      if (!env.DB) return json({ ok: false, error: "no-db" }, 500);
      const k = keyName(body.k), u = await env.DB.get("u:" + k, "json");
      if (!u) return json({ ok: false, error: "eleve" }, 404);
      const m = +body.m;
      const cur = await effExp(env, u);
      if (m === -1) { u.exp = null; delete u.ilc; }
      else if (m === 0) { u.exp = Date.now(); delete u.ilc; }
      else if (MOIS.includes(m)) { u.exp = addMonths(cur && cur > Date.now() ? cur : Date.now(), m); delete u.ilc; }
      else return json({ ok: false, error: "duree" }, 400);
      await putUser(env, k, u);
      return json({ ok: true, exp: u.exp, nom: u.nom });
    }
    if (url.pathname === "/api/prof/reinit") {
      if (!env.DB) return json({ ok: false, error: "no-db" }, 500);
      const k = keyName(body.k), u = await env.DB.get("u:" + k, "json");
      if (!u) return json({ ok: false, error: "eleve" }, 404);
      const mdp = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      await setPassword(env, k, u, mdp);
      return json({ ok: true, mdp, nom: u.nom });
    }
    if (url.pathname === "/api/prof/analyses") {
      if (!env.DB) return json({ ok: false, error: "no-db" }, 500);
      return json({ ok: true, items: await listAnalyses(env, keyName(body.k)) });
    }
    if (url.pathname === "/api/prof/analyse") {
      if (!env.DB) return json({ ok: false, error: "no-db" }, 500);
      return json({ ok: true, rec: await env.DB.get("a:" + keyName(body.k) + ":" + String(body.id || ""), "json") });
    }
    if (!env.ANTHROPIC_API_KEY) return json({ ok: false, error: "no-key" }, 500);

    try {
      if (url.pathname === "/api/corrige") {
        const words = (Array.isArray(body.words) ? body.words : []).map(String).slice(0, 40);
        if (!words.length) return json({ ok: false, error: "vide" }, 400);
        const out = await claude(env, {
          system: METHODE,
          tools: [CORRIGE_TOOL],
          tool_choice: { type: "tool", name: "corrige" },
          messages: [{ role: "user", content: `Phrase : ${words.join(" ")}\nMots, dans l'ordre (un élément par mot, garde-les tels quels) :\n${words.map((w, i) => `${i + 1}. ${w}`).join("\n")}\n${body.fr ? "Traduction donnée par le professeur : " + String(body.fr).slice(0, 300) : ""}` }],
        });
        return json({ ok: true, mots: out.mots || [] });
      }

      if (url.pathname === "/api/lire") {
        const img = String(body.image || "");
        const m = img.match(/^data:(image\/(?:png|jpeg));base64,(.+)$/);
        if (!m) return json({ ok: false, error: "image" }, 400);
        if (m[2].length > 6_000_000) return json({ ok: false, error: "trop-grand" }, 413);
        const out = await claude(env, {
          system: "Tu lis une phrase arabe écrite à la main au stylet par un professeur de grammaire. Recopie-la exactement, mot pour mot, entièrement vocalisée : garde les voyelles écrites, et ajoute les voyelles justes là où elles manquent, selon la grammaire de la phrase. Sépare les mots par une espace et n'ajoute ni ne retire aucun mot. Si un mot est illisible, signale-le dans la remarque plutôt que de deviner.",
          tools: [{ name: "phrase_lue", description: "La phrase lue.", input_schema: { type: "object", properties: { phrase: { type: "string", description: "La phrase arabe vocalisée." }, remarque: { type: "string", description: "En français, vide si tout est clair ; sinon ce qui était difficile à lire." } }, required: ["phrase", "remarque"] } }],
          tool_choice: { type: "tool", name: "phrase_lue" },
          messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } }, { type: "text", text: "Lis cette phrase." }] }],
        });
        return json({ ok: true, phrase: out.phrase || "", remarque: out.remarque || "" });
      }

      if (url.pathname === "/api/tableau") {
        const img = String(body.image || "");
        const m = img.match(/^data:(image\/(?:png|jpeg));base64,(.+)$/);
        if (!m) return json({ ok: false, error: "image" }, 400);
        if (m[2].length > 6_000_000) return json({ ok: false, error: "trop-grand" }, 413);
        const words = (Array.isArray(body.words) ? body.words : []).map(String).slice(0, 40);
        const cor = (Array.isArray(body.corriges) ? body.corriges : []).map(String).slice(0, 40);
        const ctx = words.length
          ? `Phrase étudiée : ${words.join(" ")}\n` + words.map((w, i) => `${i + 1}. ${w}${cor[i] ? " — corrigé de référence : " + cor[i] : ""}`).join("\n")
          : "Aucune phrase n'est affichée : lis le tableau et corrige l'analyse qui y est écrite.";
        const out = await claude(env, {
          system: METHODE + "\n\nOn te montre l'image d'un tableau où le professeur et ses élèves ont écrit à la main, en arabe, l'analyse grammaticale. Lis-la très attentivement (écriture manuscrite au stylet), puis corrige-la. Si un passage est illisible, dis-le plutôt que de deviner.",
          tools: [TABLEAU_TOOL],
          tool_choice: { type: "tool", name: "correction_tableau" },
          messages: [{ role: "user", content: [
            { type: "image", source: { type: "base64", media_type: m[1], data: m[2] } },
            { type: "text", text: ctx },
          ] }],
        });
        return json({ ok: true, ...out });
      }
    } catch (e) {
      return json({ ok: false, error: "claude", message: String(e.message || e) }, 502);
    }
    return json({ ok: false }, 404);
  },
};

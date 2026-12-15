/* =========================================================================
   ENATREL CMS (demo) — capa de datos y renderizado compartido
   - Persistencia: IndexedDB del navegador (posts + medios como Blob).
   - Seguridad: todo HTML de contenido pasa por sanitize() (lista blanca)
     antes de guardarse y antes de mostrarse.
   - Uso: window.CMS (cargado por admin.html, index.html y noticia.html).
   Demo: no hay servidor; cada navegador guarda su propio contenido.
   ========================================================================= */
(() => {
  "use strict";

  /* ---------- Modo: Supabase (si hay config) o demo local ---------- */
  const CFG = window.ENATREL_CMS_CONFIG || {};
  const REMOTE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  const SB_URL = REMOTE ? String(CFG.supabaseUrl).replace(/\/+$/, "") : "";
  const BUCKET = "media";
  let sbClient = null;
  function sb() {
    if (!REMOTE) return null;
    if (!sbClient) {
      if (!window.supabase || !window.supabase.createClient) throw new Error("No se pudo cargar la librería de Supabase.");
      sbClient = window.supabase.createClient(SB_URL, CFG.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: "enatrel-cms-auth" }
      });
    }
    return sbClient;
  }
  // Lectura pública vía REST (la portada no necesita cargar la librería)
  async function rest(path) {
    const headers = { apikey: CFG.supabaseAnonKey };
    if (!/^sb_publishable_/.test(CFG.supabaseAnonKey)) headers.Authorization = "Bearer " + CFG.supabaseAnonKey;
    let r;
    try { r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers }); } catch { throw new Error(NET_ERR); }
    if (!r.ok) throw new Error(`Supabase respondió ${r.status}`);
    return r.json();
  }
  const NET_ERR = "No se pudo conectar con el servidor. Revise su conexión a internet o la configuración de Supabase.";
  const fail = (error, fallback) => {
    if (!error) return;
    const m = error.message || fallback || "Error del servidor.";
    if (/fetch|network/i.test(m)) throw new Error(NET_ERR);
    if (/row-level security|permission denied|violates row/i.test(m)) throw new Error("Su rol no tiene permiso para esta acción.");
    throw new Error(m);
  };

  const toRow = p => ({
    id: p.id, title: p.title || "", summary: p.summary || "", body: p.body || "",
    category: p.category || "", cover: p.cover || null, cover_alt: p.coverAlt || "",
    tags: p.tags || [], status: p.status || "draft", date: p.date || todayISO(), author_name: p.author || "",
    kind: p.kind === "project" ? "project" : "news", slug: p.slug || null,
    source_url: p.sourceURL || "", source_text: p.sourceText || ""
  });
  const fromRow = r => r && ({
    id: r.id, title: r.title, summary: r.summary, body: r.body, category: r.category,
    cover: r.cover, coverAlt: r.cover_alt, tags: r.tags || [], status: r.status, date: r.date,
    author: r.author_name, created: Date.parse(r.created_at), updated: Date.parse(r.updated_at),
    kind: r.kind || "news", slug: r.slug || "", sourceURL: r.source_url || "", sourceText: r.source_text || ""
  });
  const mediaFromRow = r => ({ id: r.id, kind: r.kind, type: r.type, name: r.name, size: Number(r.size) || 0, width: r.width, height: r.height, created: Date.parse(r.created_at) });

  const DB_NAME = "enatrel-cms";
  const DB_VERSION = 1;
  let dbPromise = null;

  /* ---------- IndexedDB ---------- */
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) { reject(new Error("IndexedDB no disponible")); return; }
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("posts")) db.createObjectStore("posts", { keyPath: "id" });
        if (!db.objectStoreNames.contains("media")) db.createObjectStore("media", { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error("La base de datos está bloqueada por otra pestaña."));
    });
    return dbPromise;
  }

  function run(storeName, mode, fn) {
    return openDB().then(db => new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let result;
      const r = fn(store);
      if (r) r.onsuccess = () => { result = r.result; };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Operación cancelada (¿almacenamiento lleno?)"));
    }));
  }

  /* ---------- Avisos entre pestañas ---------- */
  const channel = "BroadcastChannel" in window ? new BroadcastChannel("enatrel-cms") : null;
  const listeners = new Set();
  function notify(type) {
    listeners.forEach(fn => { try { fn(type); } catch (e) { console.warn(e); } });
    if (channel) channel.postMessage({ type });
  }
  if (channel) channel.onmessage = e => listeners.forEach(fn => fn(e.data && e.data.type));

  /* ---------- Utilidades ---------- */
  const uid = () => {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };

  const escapeHTML = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  function fmtDate(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    if (!y || !m || !d) return "";
    return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
  }
  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  /* Hashtags: "energía renovable" → "EnergíaRenovable"; conserva acentos y ñ */
  function normTag(raw) {
    const words = String(raw || "").replace(/^#+/, "").trim()
      .replace(/[^\p{L}\p{N}_\s-]/gu, "")
      .split(/[\s-]+/).filter(Boolean);
    if (!words.length) return "";
    const tag = words.map((w, i) => (i === 0 && words.length === 1) ? w : w.charAt(0).toLocaleUpperCase("es") + w.slice(1)).join("");
    return tag.slice(0, 40);
  }

  function textOf(html) {
    const d = new DOMParser().parseFromString(`<body>${html || ""}</body>`, "text/html").body;
    d.querySelectorAll("figure").forEach(f => f.remove());
    return d.textContent.replace(/\s+/g, " ").trim();
  }
  function excerpt(post, n = 170) {
    const s = (post.summary || "").trim() || textOf(post.body);
    return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s;
  }
  function readingMinutes(post) {
    const words = textOf(post.body).split(/\s+/).filter(Boolean).length + (post.summary || "").split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
  }

  /* ---------- Video: enlaces admitidos ---------- */
  function parseVideoURL(url) {
    let u;
    try { u = new URL(String(url).trim()); } catch { return null; }
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id = null;
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname === "/watch") id = u.searchParams.get("v");
      else { const m = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]{11})/); if (m) id = m[2]; }
    } else if (host === "vimeo.com" || host === "player.vimeo.com") {
      const m = u.pathname.match(/(\d{6,12})/);
      if (m) return { kind: "vimeo", id: m[1] };
    }
    if (id && /^[\w-]{11}$/.test(id)) return { kind: "youtube", id };
    return null;
  }

  /* ---------- Sanitizador (lista blanca) ---------- */
  const KEEP = new Set(["H2", "H3", "P", "BR", "STRONG", "EM", "U", "UL", "OL", "LI", "BLOCKQUOTE", "A"]);
  const RENAME = { B: "STRONG", I: "EM", H1: "H2", H4: "H3", H5: "H3", H6: "H3", DIV: "P" };
  const DROP = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "TEMPLATE", "NOSCRIPT", "SVG", "MATH", "FORM", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "LINK", "META", "IMG", "VIDEO", "AUDIO", "SOURCE", "CANVAS", "HEAD", "TITLE"]);
  const KINDS = new Set(["image", "video", "youtube", "vimeo"]);
  const RE_MEDIA = /^[A-Za-z0-9-]{6,64}$/;

  function sanitize(html) {
    const src = new DOMParser().parseFromString(`<body>${html || ""}</body>`, "text/html").body;
    const out = document.createElement("div");

    const walk = (from, to) => {
      for (const n of Array.from(from.childNodes)) {
        if (n.nodeType === 3) { to.appendChild(document.createTextNode(n.nodeValue)); continue; }
        if (n.nodeType !== 1) continue;
        const tagIn = n.tagName;

        if (tagIn === "FIGURE") {
          const kind = n.getAttribute("data-kind");
          const media = n.getAttribute("data-media");
          const vid = n.getAttribute("data-vid");
          if (!KINDS.has(kind)) continue;
          const fig = document.createElement("figure");
          fig.setAttribute("data-kind", kind);
          if ((kind === "image" || kind === "video") && media && RE_MEDIA.test(media)) fig.setAttribute("data-media", media);
          else if (kind === "youtube" && /^[\w-]{11}$/.test(vid || "")) fig.setAttribute("data-vid", vid);
          else if (kind === "vimeo" && /^\d{6,12}$/.test(vid || "")) fig.setAttribute("data-vid", vid);
          else continue;
          const cap = n.querySelector("figcaption");
          const capText = cap ? cap.textContent.replace(/\s+/g, " ").trim().slice(0, 300) : "";
          if (capText) { const fc = document.createElement("figcaption"); fc.textContent = capText; fig.appendChild(fc); }
          // Las figuras son bloques: no deben quedar dentro de un párrafo
          (to.tagName === "P" || to.tagName === "LI" ? out : to).appendChild(fig);
          continue;
        }

        if (DROP.has(tagIn)) continue;
        const tag = RENAME[tagIn] || tagIn;
        if (!KEEP.has(tag)) { walk(n, to); continue; } // desenvolver (span, font…)

        const el = document.createElement(tag);
        if (tag === "A") {
          const href = (n.getAttribute("href") || "").trim();
          // http(s), mailto, anclas y rutas internas sin esquema; nada de javascript:, data:, etc.
          const scheme = href.match(/^([a-z][a-z0-9+.-]*):/i);
          if (href && (!scheme || /^(https?|mailto)$/i.test(scheme[1])) && !/^\/\//.test(href)) el.setAttribute("href", href);
          else { walk(n, to); continue; }
        }
        walk(n, el);
        // Bloques dentro de un párrafo: sacarlos al nivel superior
        const target = (to.tagName === "P" && /^(UL|OL|H2|H3|BLOCKQUOTE|P)$/.test(tag)) ? out : to;
        if (tag !== "BR" && !el.textContent.trim() && !el.querySelector("br, figure") && tag !== "LI") continue;
        target.appendChild(el);
      }
    };
    walk(src, out);
    return out.innerHTML;
  }

  /* ---------- Medios ---------- */
  const urlCache = new Map();
  async function mediaURL(id) {
    if (!id) return null;
    if (REMOTE) return `${SB_URL}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(id)}`;
    if (urlCache.has(id)) return urlCache.get(id);
    const m = await api.getMedia(id).catch(() => null);
    if (!m || !m.blob) return null;
    const url = URL.createObjectURL(m.blob);
    urlCache.set(id, url);
    return url;
  }

  /* Reduce fotos a un máximo de 1800 px y JPEG/WebP de calidad alta */
  async function compressImage(file, max = 1800) {
    if (!/^image\/(jpeg|png|webp|gif|avif)$/i.test(file.type)) throw new Error("Formato de imagen no admitido.");
    if (file.type === "image/gif") return { blob: file, width: 0, height: 0 }; // conservar animación
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { throw new Error("No se pudo leer la imagen."); }
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d").drawImage(bmp, 0, 0, w, h);
    const type = file.type === "image/png" ? "image/webp" : "image/jpeg";
    const blob = await new Promise(r => canvas.toBlob(r, type, 0.85));
    return { blob: blob || file, width: w, height: h };
  }

  async function storeMedia(rec) {
    if (!REMOTE) { await api.putMedia(rec); return rec; }
    const c = sb();
    const up = await c.storage.from(BUCKET).upload(rec.id, rec.blob, { contentType: rec.type, cacheControl: "31536000", upsert: false });
    fail(up.error, "No se pudo subir el archivo.");
    const ins = await c.from("media").insert({ id: rec.id, kind: rec.kind, type: rec.type, name: rec.name, size: rec.size, width: rec.width || null, height: rec.height || null });
    if (ins.error) { await c.storage.from(BUCKET).remove([rec.id]); fail(ins.error); }
    notify("media");
    return rec;
  }
  async function addImage(file) {
    const { blob, width, height } = await compressImage(file);
    return storeMedia({ id: uid(), kind: "image", type: blob.type, name: file.name, size: blob.size, width, height, blob, created: Date.now() });
  }
  const MAX_VIDEO = (REMOTE ? 50 : 80) * 1024 * 1024;
  async function addVideo(file) {
    if (!/^video\//.test(file.type)) throw new Error("El archivo no es un video.");
    if (file.size > MAX_VIDEO) throw new Error(`El video supera ${MAX_VIDEO / 1048576} MB. Súbalo a YouTube o Vimeo y pegue el enlace.`);
    return storeMedia({ id: uid(), kind: "video", type: file.type, name: file.name, size: file.size, blob: file, created: Date.now() });
  }

  /* ---------- Renderizado de figuras ---------- */
  // mode: "public" (iframes reales) | "editor" (tarjetas no editables)
  async function hydrate(root, mode = "public") {
    const figs = Array.from(root.querySelectorAll("figure[data-kind]"));
    await Promise.all(figs.map(async fig => {
      if (fig.dataset.ready) return;
      fig.dataset.ready = "1";
      const kind = fig.dataset.kind;
      const capEl = fig.querySelector("figcaption");
      const cap = capEl ? capEl.textContent : "";
      fig.classList.add("cms-fig", `cms-fig--${kind}`);
      let inner = "";
      if (kind === "image") {
        const url = await mediaURL(fig.dataset.media);
        inner = url ? `<img src="${url}" alt="${escapeHTML(cap)}" loading="lazy">` : `<div class="cms-missing">Imagen no disponible</div>`;
      } else if (kind === "video") {
        const url = await mediaURL(fig.dataset.media);
        inner = url ? `<video src="${url}" controls preload="metadata" playsinline></video>` : `<div class="cms-missing">Video no disponible</div>`;
      } else if (kind === "youtube" || kind === "vimeo") {
        const id = fig.dataset.vid;
        if (mode === "editor") {
          const thumb = kind === "youtube" ? `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy">` : "";
          inner = `<div class="cms-embed cms-embed--card">${thumb}<span class="cms-embed__badge">${kind === "youtube" ? "YouTube" : "Vimeo"} · ${id}</span></div>`;
        } else {
          const src = kind === "youtube" ? `https://www.youtube-nocookie.com/embed/${id}` : `https://player.vimeo.com/video/${id}`;
          inner = `<div class="cms-embed"><iframe src="${src}" title="${escapeHTML(cap || "Video")}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
        }
      }
      const capHTML = mode === "editor"
        ? `<figcaption contenteditable="true" data-placeholder="Escriba un pie de foto (opcional)">${escapeHTML(cap)}</figcaption>`
        : (cap ? `<figcaption>${escapeHTML(cap)}</figcaption>` : "");
      fig.innerHTML = inner + capHTML + (mode === "editor"
        ? `<button type="button" class="cms-fig__remove" aria-label="Quitar elemento" title="Quitar">×</button>` : "");
      if (mode === "editor") fig.setAttribute("contenteditable", "false");
    }));
  }

  /* ---------- Artículo completo (noticia.html y vista previa) ---------- */
  async function renderArticle(post, el, opts = {}) {
    const coverURL = post.coverURL || await mediaURL(post.cover);
    const tags = (post.tags || []).map(t => `<li><a href="index.html?tag=${encodeURIComponent(t)}#noticias">#${escapeHTML(t)}</a></li>`).join("");
    const shareURL = opts.shareURL || location.href;
    const st = encodeURIComponent(post.title || "");
    const su = encodeURIComponent(shareURL);
    el.innerHTML = `
      <article class="art">
        <header class="art__head">
          <p class="art__meta">
            <span class="art__cat">${post.kind === "project" ? "Proyecto · " : ""}${escapeHTML(post.category || "Noticias")}</span>
            ${post.date && post.kind !== "project" ? `<time datetime="${escapeHTML(post.date)}">${fmtDate(post.date)}</time>` : ""}
            <span>${readingMinutes(post)} min de lectura</span>
          </p>
          <h1 class="art__title">${escapeHTML(post.title || "Sin título")}</h1>
          ${post.summary ? `<p class="art__lead">${escapeHTML(post.summary)}</p>` : ""}
        </header>
        ${coverURL ? `<figure class="art__cover"><img src="${coverURL}" alt="${escapeHTML(post.coverAlt || "")}"></figure>` : ""}
        <div class="art__body">${sanitize(post.body)}</div>
        <footer class="art__foot">
          ${post.sourceURL ? `<p class="art__source">${escapeHTML(post.sourceText || "Fuente: nota de prensa publicada por ENATREL.")} <a href="${escapeHTML(post.sourceURL)}" target="_blank" rel="noopener">${post.sourceText ? "Ver la fuente ↗" : "Ver la nota original ↗"}</a></p>` : ""}
          ${tags ? `<ul class="art__tags" aria-label="Hashtags">${tags}</ul>` : ""}
          <div class="art__share" aria-label="Compartir">
            <span>Compartir</span>
            <a href="https://wa.me/?text=${st}%20${su}" target="_blank" rel="noopener">WhatsApp</a>
            <a href="https://www.facebook.com/sharer/sharer.php?u=${su}" target="_blank" rel="noopener">Facebook</a>
            <a href="https://twitter.com/intent/tweet?text=${st}&url=${su}" target="_blank" rel="noopener">X</a>
            <button type="button" class="art__copy">Copiar enlace</button>
          </div>
        </footer>
      </article>`;
    el.querySelectorAll(".art__body a[href^='http']").forEach(a => { a.target = "_blank"; a.rel = "noopener"; });
    await hydrate(el.querySelector(".art__body"), "public");
    const copy = el.querySelector(".art__copy");
    if (copy) copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(shareURL); copy.textContent = "Enlace copiado"; }
      catch { copy.textContent = "No se pudo copiar"; }
      setTimeout(() => { copy.textContent = "Copiar enlace"; }, 2000);
    });
  }

  /* ---------- API ---------- */
  const local = {
    allPosts: () => run("posts", "readonly", s => s.getAll()).then(r => r || []),
    getPost: id => run("posts", "readonly", s => s.get(id)),
    getBySlug: async slug => (await local.allPosts()).find(p => p.slug === slug) || null,
    putPost: async post => {
      if (post.slug && (await local.allPosts()).some(p => p.slug === post.slug && p.id !== post.id)) throw new Error("Esa dirección corta ya la usa otra entrada.");
      return run("posts", "readwrite", s => s.put(post));
    },
    deletePost: id => run("posts", "readwrite", s => s.delete(id)),
    allMedia: () => run("media", "readonly", s => s.getAll()).then(r => r || []),
    deleteMedia: async id => {
      await run("media", "readwrite", s => s.delete(id));
      if (urlCache.has(id)) { URL.revokeObjectURL(urlCache.get(id)); urlCache.delete(id); }
    }
  };
  const remote = {
    allPosts: async () => { const { data, error } = await sb().from("posts").select("*").order("updated_at", { ascending: false }); fail(error); return data.map(fromRow); },
    getPost: async id => {
      if (!/^[0-9a-f-]{36}$/i.test(id || "")) return null;
      // Con sesión (panel) usa el cliente; sin sesión (portal) usa REST público
      if (window.supabase) { const { data, error } = await sb().from("posts").select("*").eq("id", id).maybeSingle(); fail(error); return fromRow(data); }
      const rows = await rest(`posts?id=eq.${id}&select=*`); return fromRow(rows[0]);
    },
    getBySlug: async slug => {
      if (!/^[a-z0-9-]{3,80}$/.test(slug || "")) return null;
      if (window.supabase) { const { data, error } = await sb().from("posts").select("*").eq("slug", slug).maybeSingle(); fail(error); return fromRow(data); }
      const rows = await rest(`posts?slug=eq.${slug}&select=*`); return fromRow(rows[0]);
    },
    putPost: async post => {
      const { error } = await sb().from("posts").upsert(toRow(post));
      if (error && /posts_slug_key|duplicate key/i.test(error.message)) throw new Error("Esa dirección corta ya la usa otra entrada.");
      fail(error, "No se pudo guardar.");
    },
    deletePost: async id => { const { error } = await sb().from("posts").delete().eq("id", id); fail(error); },
    allMedia: async () => { const { data, error } = await sb().from("media").select("*").order("created_at", { ascending: false }); fail(error); return data.map(mediaFromRow); },
    deleteMedia: async id => {
      const st = await sb().storage.from(BUCKET).remove([id]); fail(st.error);
      const { error } = await sb().from("media").delete().eq("id", id); fail(error);
    },
    publishedPosts: async () => (await rest("posts?status=eq.published&select=*&order=date.desc,updated_at.desc&limit=50")).map(fromRow)
  };
  const store = REMOTE ? remote : local;

  /* ---------- Autenticación ---------- */
  const DEMO_USER = { user: "admin", pass: "enatrel2026" };
  const SESSION_KEY = "enatrel-admin-session";
  let profileCache = null;
  const auth = {
    mode: REMOTE ? "supabase" : "demo",
    async signIn(user, pass) {
      if (!REMOTE) {
        if (user.trim() === DEMO_USER.user && pass === DEMO_USER.pass) {
          try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* */ }
          return auth.current();
        }
        throw new Error("Usuario o contraseña incorrectos.");
      }
      let res;
      try { res = await sb().auth.signInWithPassword({ email: user.trim(), password: pass }); }
      catch { throw new Error(NET_ERR); }
      const { error } = res;
      if (error) {
        if (/invalid/i.test(error.message)) throw new Error("Correo o contraseña incorrectos.");
        if (/fetch|network/i.test(error.message)) throw new Error(NET_ERR);
        if (/rate|too many/i.test(error.message)) throw new Error("Demasiados intentos. Espere unos minutos e inténtelo de nuevo.");
        throw new Error(error.message);
      }
      profileCache = null;
      const me = await auth.current();
      if (!me) { await sb().auth.signOut(); throw new Error("Su usuario no tiene permisos en el panel. Pida a un administrador que le asigne un rol."); }
      return me;
    },
    async signOut() {
      profileCache = null;
      if (!REMOTE) { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* */ } return; }
      await sb().auth.signOut();
    },
    // → { id, email, name, role } o null
    async current() {
      if (!REMOTE) {
        let ok = false; try { ok = sessionStorage.getItem(SESSION_KEY) === "1"; } catch { /* */ }
        return ok ? { id: "demo", email: "", name: "Administrador", role: "admin" } : null;
      }
      if (profileCache) return profileCache;
      const { data: { session } } = await sb().auth.getSession();
      if (!session) return null;
      const { data, error } = await sb().from("profiles").select("full_name, role").eq("id", session.user.id).maybeSingle();
      if (error || !data) return null;
      profileCache = { id: session.user.id, email: session.user.email, name: data.full_name || session.user.email, role: data.role };
      return profileCache;
    }
  };

  const api = {
    mode: auth.mode,
    auth,
    allPosts: () => store.allPosts(),
    getPost: id => store.getPost(id),
    getBySlug: slug => store.getBySlug(slug),
    slugify: s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80),
    savePost: async post => {
      post.body = sanitize(post.body);
      post.updated = Date.now();
      await store.putPost(post);
      notify("posts");
      return post;
    },
    deletePost: async id => { await store.deletePost(id); notify("posts"); },
    publishedPosts: async () => {
      if (REMOTE) return store.publishedPosts();
      return (await local.allPosts())
        .filter(p => p.status === "published")
        .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.updated || 0) - (a.updated || 0));
    },

    allMedia: () => store.allMedia(),
    getMedia: id => run("media", "readonly", s => s.get(id)),
    putMedia: async rec => { await run("media", "readwrite", s => s.put(rec)); notify("media"); },
    deleteMedia: async id => { await store.deleteMedia(id); notify("media"); },
    maxVideoMB: MAX_VIDEO / 1048576,

    onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    available: () => REMOTE ? Promise.resolve(true) : openDB().then(() => true, () => false),

    uid, escapeHTML, fmtDate, todayISO, normTag, excerpt, readingMinutes, textOf,
    parseVideoURL, sanitize, mediaURL, addImage, addVideo, hydrate, renderArticle,
    CATEGORIES: ["Electrificación", "Transmisión", "Telecomunicaciones", "Movilidad eléctrica", "Medio ambiente", "Institucional"],
    SUGGESTED_TAGS: ["ENATREL", "Electrificación", "Transmisión", "Subestaciones", "FibraÓptica", "MovilidadEléctrica", "EnergíaRenovable", "AlumbradoPúblico", "Nicaragua"]
  };

  window.CMS = api;
})();

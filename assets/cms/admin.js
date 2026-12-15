/* =========================================================================
   ENATREL — Panel de noticias (demo)
   Rutas por hash: #/noticias · #/nueva · #/editar/<id> · #/medios
   Login simulado (sessionStorage). Contenido en IndexedDB vía window.CMS.
   ========================================================================= */
(() => {
  "use strict";
  const CMS = window.CMS;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const esc = CMS.escapeHTML;

  /* ---------- Utilidades UI ---------- */
  let toastT;
  function toast(msg, ms = 2800) {
    const t = $("#toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms);
  }
  function confirmDialog({ title, text, ok = "Eliminar" }) {
    const d = $("#dlg-confirm");
    $("#dlg-confirm-t").textContent = title;
    $("#dlg-confirm-text").textContent = text;
    $("#dlg-confirm-ok").textContent = ok;
    d.returnValue = "";
    d.showModal();
    return new Promise(res => d.addEventListener("close", () => res(d.returnValue === "ok"), { once: true }));
  }
  document.addEventListener("click", e => {
    const c = e.target.closest("[data-cancel]");
    if (c) c.closest("dialog").close("cancel");
  });
  const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
  const pickFiles = (input) => new Promise(res => {
    input.value = "";
    const on = () => { input.removeEventListener("change", on); res(Array.from(input.files || [])); };
    input.addEventListener("change", on);
    input.click();
  });

  /* ---------- Sesión ---------- */
  let me = null; // { id, email, name, role }
  const isAdmin = () => !!me && me.role === "admin";
  const ROLE_LABEL = { admin: "Administrador", editor: "Editor" };

  // Pantalla de acceso según el modo
  if (CMS.mode === "supabase") {
    $("label[for='l-user']").textContent = "Correo electrónico";
    const u = $("#l-user"); u.type = "email"; u.autocomplete = "email"; u.inputMode = "email";
    $(".login__demo").hidden = true;
  }

  $("#login-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.currentTarget;
    const err = $("#login-err");
    const btn = $("button[type='submit']", f);
    if (!f.user.value.trim() || !f.pass.value) { err.textContent = "Complete usuario y contraseña."; return; }
    btn.disabled = true; btn.textContent = "Verificando…"; err.textContent = "";
    try {
      me = await CMS.auth.signIn(f.user.value, f.pass.value);
      f.reset();
      if (!location.hash || location.hash === "#/login") location.hash = "#/noticias"; else route();
    } catch (ex) {
      err.textContent = ex.message || "No se pudo iniciar sesión.";
      f.pass.value = ""; f.pass.focus();
    } finally { btn.disabled = false; btn.textContent = "Entrar"; }
  });
  $("#logout").addEventListener("click", async () => {
    await editor.flush();
    await CMS.auth.signOut();
    me = null;
    location.hash = "#/login";
    route();
  });

  function renderUser() {
    if (!me) return;
    $(".side__avatar").textContent = (me.name || "?").trim().charAt(0).toUpperCase();
    $(".side__user b").textContent = me.name;
    $(".side__user small").textContent = CMS.mode === "supabase" ? `${ROLE_LABEL[me.role] || me.role} · ${me.email}` : "Sesión de demostración";
    document.body.dataset.role = me.role;
  }

  /* ---------- Enrutador ---------- */
  const views = { list: $("#view-list"), editor: $("#view-editor"), media: $("#view-media") };
  async function route() {
    const h = location.hash || "#/noticias";
    try { me = await CMS.auth.current(); } catch { me = null; }
    if (!me) {
      $("#app").hidden = true; $("#view-login").hidden = false;
      document.title = "Acceso — Panel de noticias ENATREL";
      setTimeout(() => $("#l-user").focus(), 50);
      return;
    }
    $("#view-login").hidden = true; $("#app").hidden = false;
    renderUser();
    await editor.flush();
    Object.values(views).forEach(v => { v.hidden = true; });
    let nav = "noticias";
    if (h.startsWith("#/editar/")) { nav = ""; views.editor.hidden = false; await editor.open(decodeURIComponent(h.slice(9))); }
    else if (h === "#/nueva") { nav = "nueva"; views.editor.hidden = false; await editor.open(null); }
    else if (h === "#/medios") { nav = "medios"; views.media.hidden = false; await renderMedia(); document.title = "Medios — Panel ENATREL"; }
    else { views.list.hidden = false; await renderList(); document.title = "Noticias — Panel ENATREL"; }
    $$(".side__nav a").forEach(a => a.classList.toggle("is-active", a.dataset.nav === nav));
    $("#main").scrollTop = 0; window.scrollTo(0, 0);
    updateStorage();
  }
  window.addEventListener("hashchange", route);

  async function updateStorage() {
    const el = $("#storage");
    if (CMS.mode === "supabase") { el.innerHTML = `<span>Conectado a</span><b>Supabase</b>`; return; }
    if (!navigator.storage || !navigator.storage.estimate) { el.hidden = true; return; }
    try {
      const { usage = 0, quota = 0 } = await navigator.storage.estimate();
      const pct = quota ? Math.min(100, (usage / quota) * 100) : 0;
      el.innerHTML = `<span>Almacenamiento local</span><b>${fmtSize(usage)}</b><i style="--p:${Math.max(pct, 1.5)}%"></i>`;
    } catch { el.hidden = true; }
  }

  const STATUS = { draft: ["Borrador", ""], review: ["En revisión", "pill--warn"], published: ["Publicada", "pill--ok"] };
  const statusPill = st => { const [t, c] = STATUS[st] || STATUS.draft; return `<span class="pill ${c}">${t}</span>`; };

  /* ---------- Listado ---------- */
  let listFilter = "all";
  $("#list-q").addEventListener("input", () => renderList());
  $$(".seg__btn").forEach(b => b.addEventListener("click", () => {
    listFilter = b.dataset.status;
    $$(".seg__btn").forEach(x => { const on = x === b; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", String(on)); });
    renderList();
  }));

  const publicURL = p => p.slug
    ? `noticia.html?${p.kind === "project" ? "proyecto" : "nota"}=${encodeURIComponent(p.slug)}`
    : `noticia.html?id=${encodeURIComponent(p.id)}`;

  async function renderList() {
    const all = (await CMS.allPosts()).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    $("[data-n='all']").textContent = all.length;
    $("[data-n='published']").textContent = all.filter(p => p.status === "published").length;
    $("[data-n='draft']").textContent = all.filter(p => p.status === "draft").length;
    $("[data-n='review']").textContent = all.filter(p => p.status === "review").length;
    const q = $("#list-q").value.trim().toLocaleLowerCase("es").replace(/^#/, "");
    const rows = all.filter(p => (listFilter === "all" || p.status === listFilter)
      && (!q || (p.title || "").toLocaleLowerCase("es").includes(q) || (p.tags || []).some(t => t.toLocaleLowerCase("es").includes(q))));

    $("#list-empty").hidden = all.length > 0;
    updateImport(all);
    $(".list-tools").hidden = all.length === 0;
    const ul = $("#plist");
    if (all.length && !rows.length) { ul.innerHTML = `<li class="plist__none">Sin resultados para este filtro.</li>`; return; }

    ul.innerHTML = rows.map(p => `
      <li class="prow">
        <a class="prow__thumb" href="#/editar/${encodeURIComponent(p.id)}" tabindex="-1" aria-hidden="true">${p.cover ? `<img data-cover="${esc(p.cover)}" alt="">` : `<svg class="ico"><use href="#a-news"/></svg>`}</a>
        <div class="prow__body">
          <p class="prow__meta">
            ${statusPill(p.status)}${p.kind === "project" ? `<span class="pill pill--proj">Ficha de proyecto</span>` : ""}
            <span>${esc(p.category || "")}</span><span>${CMS.fmtDate(p.date)}</span>
          </p>
          <h2 class="prow__title"><a href="#/editar/${encodeURIComponent(p.id)}">${esc(p.title || "Sin título")}</a></h2>
          ${(p.tags || []).length ? `<p class="prow__tags">${p.tags.map(t => `#${esc(t)}`).join(" ")}</p>` : ""}
        </div>
        <div class="prow__actions">
          ${p.status === "published" ? `<a class="icon-btn" href="${publicURL(p)}" target="_blank" rel="noopener" aria-label="Ver en el portal: ${esc(p.title)}" title="Ver en el portal"><svg class="ico"><use href="#a-eye"/></svg></a>` : ""}
          <a class="icon-btn" href="#/editar/${encodeURIComponent(p.id)}" aria-label="Editar: ${esc(p.title)}" title="Editar"><svg class="ico"><use href="#a-edit"/></svg></a>
          <button type="button" class="icon-btn icon-btn--danger" data-del="${esc(p.id)}" ${!isAdmin() && p.status === "published" ? "hidden" : ""} aria-label="Eliminar: ${esc(p.title)}" title="Eliminar"><svg class="ico"><use href="#a-trash"/></svg></button>
        </div>
      </li>`).join("");
    $$("img[data-cover]", ul).forEach(async img => { const u = await CMS.mediaURL(img.dataset.cover); if (u) img.src = u; else img.remove(); });
  }
  $("#plist").addEventListener("click", async e => {
    const b = e.target.closest("[data-del]");
    if (!b) return;
    const p = await CMS.getPost(b.dataset.del);
    if (!p) return;
    if (await confirmDialog({ title: "Eliminar noticia", text: `Se eliminará «${p.title || "Sin título"}». Esta acción no se puede deshacer.` })) {
      try { await CMS.deletePost(p.id); toast("Noticia eliminada"); }
      catch (err) { toast("No se pudo eliminar: " + err.message, 4500); }
      renderList();
    }
  });

  /* ---------- Importar contenido inicial (notas oficiales y fichas) ---------- */
  const seed = () => [...(window.ENATREL_OFFICIAL || []), ...(window.ENATREL_PROJECTS || [])];
  function updateImport(all) {
    const have = new Set(all.map(p => p.slug).filter(Boolean));
    const missing = seed().filter(n => !have.has(n.slug));
    const btn = $("#import-btn");
    btn.hidden = !isAdmin() || !missing.length;
    btn.dataset.n = missing.length;
    btn.lastChild.textContent = `Importar contenido inicial (${missing.length})`;
  }
  $("#import-btn").addEventListener("click", async () => {
    const all = await CMS.allPosts();
    const have = new Set(all.map(p => p.slug).filter(Boolean));
    const missing = seed().filter(n => !have.has(n.slug));
    if (!missing.length) return;
    const ok = await confirmDialog({
      title: "Importar contenido inicial",
      text: `Se agregarán ${missing.length} entradas publicadas (notas oficiales y fichas de proyecto) con sus fotos. Después podrá editarlas como cualquier otra noticia.`,
      ok: "Importar"
    });
    if (!ok) return;
    const btn = $("#import-btn"), note = $("#import-note");
    btn.disabled = true;
    note.hidden = false;
    let done = 0;
    const errors = [];
    const paint = t => { note.innerHTML = `<span>${esc(t)}</span><progress max="${missing.length}" value="${done}"></progress>`; };
    for (const n of missing) {
      paint(`Importando ${done + 1} de ${missing.length}: ${n.title}`);
      try {
        let cover = null;
        if (n.coverURL) {
          const res = await fetch(n.coverURL);
          if (!res.ok) throw new Error("no se encontró la foto " + n.coverURL);
          const blob = await res.blob();
          const file = new File([blob], n.coverURL.split("/").pop(), { type: blob.type || "image/jpeg" });
          cover = (await CMS.addImage(file)).id;
        }
        await CMS.savePost({
          id: CMS.uid(), slug: n.slug, kind: n.kind || "news",
          title: n.title, summary: n.summary || "", body: n.body || "",
          category: n.category || CMS.CATEGORIES[0], cover, coverAlt: n.coverAlt || "",
          tags: n.tags || [], status: "published", date: n.date || CMS.todayISO(),
          sourceURL: n.sourceURL || "", sourceText: n.sourceText || "",
          created: Date.now(), updated: Date.now(), author: me ? me.name : ""
        });
        done++;
      } catch (err) { errors.push(`${n.title}: ${err.message}`); }
    }
    paint(errors.length ? `Importadas ${done} de ${missing.length}. Errores: ${errors.join(" · ")}` : `Listo: ${done} entradas importadas. Ya puede editarlas.`);
    btn.disabled = false;
    if (!errors.length) setTimeout(() => { note.hidden = true; }, 6000);
    renderList(); updateStorage();
  });

  /* ---------- Biblioteca de medios ---------- */
  async function renderMedia() {
    const [media, posts] = await Promise.all([CMS.allMedia(), CMS.allPosts()]);
    media.sort((a, b) => b.created - a.created);
    const usage = id => posts.filter(p => p.cover === id || (p.body || "").includes(`data-media="${id}"`)).length;
    $("#media-empty").hidden = media.length > 0;
    const grid = $("#mgrid");
    grid.innerHTML = media.map(m => {
      const n = usage(m.id);
      return `<li class="mcard">
        <div class="mcard__thumb" data-mid="${esc(m.id)}" data-kind="${m.kind}">${m.kind === "video" ? `<svg class="ico"><use href="#a-video"/></svg>` : ""}</div>
        <div class="mcard__info">
          <p class="mcard__name" title="${esc(m.name)}">${esc(m.name)}</p>
          <p class="mcard__meta">${m.kind === "video" ? "Video" : "Foto"} · ${fmtSize(m.size)}${m.width ? ` · ${m.width}×${m.height}` : ""}</p>
          <p class="mcard__use ${n ? "is-used" : ""}">${n ? `En ${n} noticia${n > 1 ? "s" : ""}` : "Sin usar"}</p>
        </div>
        <button type="button" class="icon-btn icon-btn--danger" data-mdel="${esc(m.id)}" ${isAdmin() ? "" : "hidden"} data-used="${n}" aria-label="Eliminar ${esc(m.name)}" title="Eliminar"><svg class="ico"><use href="#a-trash"/></svg></button>
      </li>`;
    }).join("");
    $$(".mcard__thumb", grid).forEach(async el => {
      const u = await CMS.mediaURL(el.dataset.mid);
      if (!u) return;
      if (el.dataset.kind === "image") el.innerHTML = `<img src="${u}" alt="" loading="lazy">`;
      else el.innerHTML = `<video src="${u}" preload="metadata" muted playsinline></video><svg class="ico mcard__play"><use href="#a-video"/></svg>`;
    });
  }
  $("#mgrid").addEventListener("click", async e => {
    const b = e.target.closest("[data-mdel]");
    if (!b) return;
    const used = Number(b.dataset.used);
    const ok = await confirmDialog({
      title: "Eliminar archivo",
      text: used ? `Este archivo se usa en ${used} noticia(s); allí aparecerá como «no disponible». No se puede deshacer.` : "El archivo se eliminará definitivamente de este navegador."
    });
    if (!ok) return;
    try { await CMS.deleteMedia(b.dataset.mdel); toast("Archivo eliminado"); }
    catch (err) { toast("No se pudo eliminar: " + err.message, 4500); }
    renderMedia(); updateStorage();
  });
  $("#media-upload").addEventListener("click", async () => {
    const files = await pickFiles($("#file-media"));
    if (!files.length) return;
    let n = 0;
    for (const f of files) {
      try { f.type.startsWith("video/") ? await CMS.addVideo(f) : await CMS.addImage(f); n++; }
      catch (err) { toast(`${f.name}: ${err.message}`, 4000); }
    }
    if (n) toast(`${n} archivo${n > 1 ? "s" : ""} subido${n > 1 ? "s" : ""}`);
    renderMedia(); updateStorage();
  });

  /* =====================================================================
     EDITOR
     ===================================================================== */
  const editor = (() => {
    const body = $("#ed-body");
    const title = $("#ed-title");
    const summary = $("#ed-summary");
    const dateIn = $("#ed-date");
    const catIn = $("#ed-cat");
    const altIn = $("#ed-cover-alt");
    const kindIn = $("#ed-kind");
    const slugIn = $("#ed-slug");
    const srcUrlIn = $("#ed-src-url");
    const srcTextIn = $("#ed-src-text");
    const extraFields = [kindIn, slugIn, srcUrlIn, srcTextIn];
    let post = null;
    let persisted = false;  // ya existe en la base
    let dirty = false;
    let saveTimer = null;
    let savedRange = null;
    let knownTags = [];
    const tagIn = $("#tags-input");

    catIn.innerHTML = CMS.CATEGORIES.map(c => `<option>${esc(c)}</option>`).join("");
    try { document.execCommand("defaultParagraphSeparator", false, "p"); document.execCommand("styleWithCSS", false, false); } catch { /* */ }

    const blank = () => ({
      id: CMS.uid(), title: "", summary: "", body: "", category: CMS.CATEGORIES[0],
      cover: null, coverAlt: "", tags: [], status: "draft", date: CMS.todayISO(),
      kind: "news", slug: "", sourceURL: "", sourceText: "",
      created: Date.now(), updated: Date.now(), author: me ? me.name : ""
    });

    /* --- abrir --- */
    async function open(id) {
      dirty = false; clearTimeout(saveTimer);
      if (id) {
        const p = await CMS.getPost(id);
        if (!p) { toast("La noticia no existe"); location.hash = "#/noticias"; return; }
        post = p; persisted = true;
      } else { post = blank(); persisted = false; }
      [title, summary, dateIn, catIn, altIn, tagIn, ...extraFields].forEach(el => { el.disabled = false; });
      body.contentEditable = "true"; $("#toolbar").hidden = false;
      title.value = post.title; summary.value = post.summary || "";
      dateIn.value = post.date || CMS.todayISO();
      catIn.value = post.category || CMS.CATEGORIES[0];
      altIn.value = post.coverAlt || "";
      kindIn.value = post.kind === "project" ? "project" : "news";
      slugIn.value = post.slug || "";
      srcUrlIn.value = post.sourceURL || "";
      srcTextIn.value = post.sourceText || "";
      body.innerHTML = CMS.sanitize(post.body);
      await CMS.hydrate(body, "editor");
      ensureWritable();
      autoGrow(title); autoGrow(summary);
      renderCover(); renderTags(); updateStats(); updateStatusUI();
      $("#ed-saved").textContent = persisted ? "Todo guardado" : "Nueva noticia · se guardará automáticamente";
      $("#ed-delete").hidden = !persisted;
      knownTags = [...new Set([...(await CMS.allPosts()).flatMap(p => p.tags || []), ...CMS.SUGGESTED_TAGS])];
      document.title = (post.title || "Nueva noticia") + " — Panel ENATREL";
      if (!id) setTimeout(() => title.focus(), 60);
    }

    /* --- guardar --- */
    function collect() {
      post.title = title.value.trim();
      post.summary = summary.value.trim();
      post.date = dateIn.value || CMS.todayISO();
      post.category = catIn.value;
      post.coverAlt = altIn.value.trim();
      post.kind = kindIn.value === "project" ? "project" : "news";
      post.slug = CMS.slugify(slugIn.value) || post.slug || "";
      post.sourceURL = srcUrlIn.value.trim();
      post.sourceText = srcTextIn.value.trim();
      post.body = CMS.sanitize(body.innerHTML).replace(/(<p><br><\/p>\s*)+$/, "");
      return post;
    }
    function changed() {
      if (!post) return;
      dirty = true;
      $("#ed-saved").textContent = "Cambios sin guardar…";
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, 1200);
      updateStats();
    }
    async function save() {
      clearTimeout(saveTimer);
      if (!post || !dirty) return true;
      collect();
      if (!persisted && !post.title && !CMS.textOf(post.body) && !post.cover) { dirty = false; return true; }
      try {
        await CMS.savePost(post);
        dirty = false;
        if (!persisted) {
          persisted = true;
          $("#ed-delete").hidden = false;
          history.replaceState(null, "", "#/editar/" + encodeURIComponent(post.id));
        }
        const t = new Date();
        $("#ed-saved").textContent = `Guardado · ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
        document.title = (post.title || "Nueva noticia") + " — Panel ENATREL";
        return true;
      } catch (err) {
        $("#ed-saved").textContent = "Error al guardar";
        toast("No se pudo guardar: " + (err && err.message ? err.message : "almacenamiento no disponible"), 5000);
        return false;
      }
    }
    async function flush() { if (dirty) await save(); }
    window.addEventListener("beforeunload", e => { if (dirty) { save(); e.preventDefault(); e.returnValue = ""; } });

    [title, summary, altIn, srcTextIn].forEach(el => el.addEventListener("input", () => { if (el.tagName === "TEXTAREA") autoGrow(el); changed(); }));
    [dateIn, catIn, kindIn].forEach(el => el.addEventListener("change", changed));
    // Dirección corta y fuente: se validan al salir del campo
    slugIn.addEventListener("change", () => { slugIn.value = CMS.slugify(slugIn.value); changed(); });
    srcUrlIn.addEventListener("change", () => {
      const v = srcUrlIn.value.trim();
      if (v && !/^https?:\/\//i.test(v)) srcUrlIn.value = "https://" + v.replace(/^\/+/, "");
      changed();
    });
    title.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); summary.focus(); } });
    summary.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); body.focus(); } });
    function autoGrow(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; }

    /* --- estado y publicación --- */
    function updateStatusUI() {
      const st = post.status || "draft";
      const pill = $("#ed-status");
      const [label, cls] = STATUS[st] || STATUS.draft;
      pill.textContent = label;
      pill.className = "pill " + cls;
      const pub = $("#ed-publish"), back = $("#ed-unpublish");
      if (isAdmin()) {
        pub.hidden = false;
        pub.textContent = st === "published" ? "Actualizar" : "Publicar";
        back.hidden = st === "draft";
        back.textContent = st === "published" ? "Pasar a borrador" : "Devolver a borrador";
      } else {
        // Editor: no publica; envía a revisión y no toca lo ya publicado
        const locked = st === "published";
        pub.hidden = locked;
        pub.textContent = st === "review" ? "Guardar cambios" : "Enviar a revisión";
        back.hidden = st !== "review";
        back.textContent = "Volver a borrador";
        [title, summary, body, dateIn, catIn, altIn, tagIn, ...extraFields].forEach(el => {
          if (el.isContentEditable || el === body) body.contentEditable = String(!locked); else el.disabled = locked;
        });
        $("#toolbar").hidden = locked;
        $("#ed-saved").textContent = locked ? "Publicada · solo un administrador puede modificarla" : $("#ed-saved").textContent;
      }
      $("#ed-delete").hidden = !persisted || (!isAdmin() && st === "published");
    }
    $("#ed-publish").addEventListener("click", async () => {
      collect();
      const problems = [];
      if (post.title.length < 8) problems.push("un título de al menos 8 caracteres");
      if (!post.slug) { post.slug = CMS.slugify(post.title); slugIn.value = post.slug; }
      if (post.slug && post.slug.length < 3) problems.push("una dirección corta de al menos 3 caracteres");
      if (post.sourceURL && !/^https?:\/\/[^\s]+$/i.test(post.sourceURL)) problems.push("un enlace de fuente válido");
      if (!CMS.textOf(post.body) && !body.querySelector("figure")) problems.push("contenido");
      if (problems.length) {
        toast("Para publicar falta: " + problems.join(" y ") + ".", 4200);
        (post.title.length < 8 ? title : body).focus();
        return;
      }
      const prevStatus = post.status;
      post.status = isAdmin() ? "published" : "review";
      dirty = true;
      const ok = await save();
      if (!ok) { post.status = prevStatus; updateStatusUI(); return; }
      updateStatusUI();
      toast(isAdmin()
        ? (prevStatus === "published" ? "Cambios publicados en el portal" : "Noticia publicada en el portal")
        : "Enviada a revisión. Un administrador la publicará.");
    });
    $("#ed-unpublish").addEventListener("click", async () => {
      const was = post.status;
      post.status = "draft"; dirty = true;
      if (!(await save())) { post.status = was; return; }
      updateStatusUI();
      toast(was === "published" ? "La noticia ya no aparece en el portal" : "Devuelta a borrador");
    });
    $("#ed-delete").addEventListener("click", async () => {
      if (!persisted) return;
      if (await confirmDialog({ title: "Eliminar noticia", text: `Se eliminará «${post.title || "Sin título"}». Esta acción no se puede deshacer.` })) {
        dirty = false; clearTimeout(saveTimer);
        try { await CMS.deletePost(post.id); toast("Noticia eliminada"); location.hash = "#/noticias"; }
        catch (err) { toast("No se pudo eliminar: " + err.message, 4500); }
      }
    });

    /* --- espacio para seguir escribiendo --- */
    function ensureWritable() {
      // Texto suelto al inicio → párrafo
      Array.from(body.childNodes).forEach(n => {
        if (n.nodeType === 3 && n.nodeValue.trim()) {
          const p = document.createElement("p"); n.replaceWith(p); p.appendChild(n);
        }
      });
      const last = body.lastElementChild;
      if (!last || last.tagName === "FIGURE" || last.tagName === "UL" || last.tagName === "OL" || last.tagName === "BLOCKQUOTE" || /^H[23]$/.test(last.tagName)) {
        const p = document.createElement("p"); p.innerHTML = "<br>"; body.appendChild(p);
      }
    }
    function caretToEnd() {
      ensureWritable();
      const p = body.lastElementChild;
      const r = document.createRange(); r.selectNodeContents(p); r.collapse(false);
      const sel = document.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      savedRange = r.cloneRange();
    }
    // Clic en el espacio libre (debajo del contenido) → seguir escribiendo al final
    body.addEventListener("mousedown", e => {
      if (e.target !== body) return;
      const last = body.lastElementChild;
      if (last && e.clientY < last.getBoundingClientRect().bottom) return;
      e.preventDefault();
      body.focus({ preventScroll: true });
      caretToEnd();
    });
    body.addEventListener("focus", () => { if (!body.childNodes.length) { ensureWritable(); caretToEnd(); } });
    $("#ed-write-more").addEventListener("click", () => { body.focus({ preventScroll: true }); caretToEnd(); body.lastElementChild.scrollIntoView({ block: "center", behavior: "smooth" }); });

    /* --- estadísticas --- */
    function updateStats() {
      const p = { body: body.innerHTML, summary: summary.value };
      const words = CMS.textOf(p.body).split(/\s+/).filter(Boolean).length;
      $("#st-words").textContent = words;
      $("#st-read").textContent = CMS.readingMinutes(p) + " min";
      $("#st-media").textContent = body.querySelectorAll("figure").length;
      body.classList.toggle("is-empty", !words && !body.querySelector("figure"));
    }

    /* --- selección --- */
    document.addEventListener("selectionchange", () => {
      const sel = document.getSelection();
      if (sel.rangeCount && body.contains(sel.anchorNode)) {
        savedRange = sel.getRangeAt(0).cloneRange();
        updateToolbarState();
      }
    });
    function restoreRange() {
      const sel = document.getSelection();
      // Si el cursor ya está en el editor, respetarlo
      if (document.activeElement === body && sel.rangeCount && body.contains(sel.anchorNode)) return;
      body.focus({ preventScroll: true });
      sel.removeAllRanges();
      if (savedRange && body.contains(savedRange.startContainer)) sel.addRange(savedRange);
      else { const r = document.createRange(); r.selectNodeContents(body); r.collapse(false); sel.addRange(r); }
    }
    function currentBlock() {
      const sel = document.getSelection();
      let n = sel.anchorNode;
      while (n && n !== body) { if (n.nodeType === 1 && /^(H2|H3|P|BLOCKQUOTE|LI)$/.test(n.tagName)) return n; n = n.parentNode; }
      return null;
    }

    /* --- barra de herramientas --- */
    const toolbar = $("#toolbar");
    toolbar.addEventListener("mousedown", e => { if (e.target.closest("button") && !e.target.closest(".emoji-pop__tabs")) e.preventDefault(); });
    toolbar.addEventListener("click", e => {
      const b = e.target.closest("button[data-cmd]");
      if (b) exec(b.dataset.cmd);
    });
    function exec(cmd) {
      if (cmd !== "emoji") closeEmoji();
      if (["image", "video", "link", "emoji"].includes(cmd)) {
        ({ image: insertImages, video: openVideo, link: openLink, emoji: toggleEmoji })[cmd]();
        return;
      }
      restoreRange();
      const block = currentBlock();
      const blockTag = block ? block.tagName : "P";
      switch (cmd) {
        case "p": document.execCommand("formatBlock", false, "<p>"); break;
        case "h2": document.execCommand("formatBlock", false, blockTag === "H2" ? "<p>" : "<h2>"); break;
        case "h3": document.execCommand("formatBlock", false, blockTag === "H3" ? "<p>" : "<h3>"); break;
        case "quote": document.execCommand("formatBlock", false, blockTag === "BLOCKQUOTE" ? "<p>" : "<blockquote>"); break;
        case "bold": case "italic": case "underline": case "undo": case "redo": document.execCommand(cmd); break;
        case "ul": document.execCommand("insertUnorderedList"); break;
        case "ol": document.execCommand("insertOrderedList"); break;
        case "clear": document.execCommand("removeFormat"); document.execCommand("unlink"); document.execCommand("formatBlock", false, "<p>"); break;
      }
      afterEdit();
    }
    function afterEdit() { ensureWritable(); updateToolbarState(); changed(); }
    function updateToolbarState() {
      const q = c => { try { return document.queryCommandState(c); } catch { return false; } };
      const block = currentBlock();
      const tag = block ? block.tagName : "";
      const st = { bold: q("bold"), italic: q("italic"), underline: q("underline"), ul: q("insertUnorderedList"), ol: q("insertOrderedList"),
        h2: tag === "H2", h3: tag === "H3", quote: tag === "BLOCKQUOTE", p: tag === "P" };
      $$("button[data-cmd]", toolbar).forEach(b => { if (b.dataset.cmd in st) b.setAttribute("aria-pressed", String(!!st[b.dataset.cmd])); });
    }

    body.addEventListener("input", () => { changed(); });
    body.addEventListener("keydown", e => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); openLink(); }
      if (mod && ["b", "i", "u"].includes(e.key.toLowerCase())) setTimeout(afterEdit, 0);
    });

    // Quitar figura / editar pie de foto
    body.addEventListener("click", e => {
      const rm = e.target.closest(".cms-fig__remove");
      if (rm) { e.preventDefault(); rm.closest("figure").remove(); afterEdit(); }
    });

    // Pegar: limpiar HTML externo
    body.addEventListener("paste", async e => {
      const cd = e.clipboardData;
      if (!cd) return;
      const files = Array.from(cd.files || []).filter(f => f.type.startsWith("image/"));
      e.preventDefault();
      if (files.length) { await insertImages(files); return; }
      const html = cd.getData("text/html");
      if (html) {
        const clean = CMS.sanitize(html);
        document.execCommand("insertHTML", false, clean);
        await CMS.hydrate(body, "editor");
      } else {
        document.execCommand("insertText", false, cd.getData("text/plain"));
      }
      afterEdit();
    });

    // Arrastrar fotos/videos al texto
    body.addEventListener("dragover", e => { if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) { e.preventDefault(); body.classList.add("is-drop"); } });
    body.addEventListener("dragleave", () => body.classList.remove("is-drop"));
    body.addEventListener("drop", async e => {
      const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      body.classList.remove("is-drop");
      if (!files.length) return;
      e.preventDefault();
      const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY)
        : (document.caretPositionFromPoint && (() => { const p = document.caretPositionFromPoint(e.clientX, e.clientY); const rr = document.createRange(); rr.setStart(p.offsetNode, p.offset); return rr; })());
      if (r && body.contains(r.startContainer)) savedRange = r;
      const imgs = files.filter(f => f.type.startsWith("image/"));
      const vids = files.filter(f => f.type.startsWith("video/"));
      if (imgs.length) await insertImages(imgs);
      for (const v of vids) await insertVideoFile(v);
    });

    function insertFigureHTML(html) {
      restoreRange();
      // Insertar como bloque: figura + párrafo vacío para seguir escribiendo
      document.execCommand("insertHTML", false, html + "<p><br></p>");
      savedRange = document.getSelection().rangeCount ? document.getSelection().getRangeAt(0).cloneRange() : null;
    }

    async function insertImages(files) {
      if (!files || !files.length) files = await pickFiles($("#file-image"));
      if (!files.length) return;
      toast(files.length > 1 ? `Optimizando ${files.length} fotos…` : "Optimizando foto…", 1500);
      for (const f of files) {
        try {
          const rec = await CMS.addImage(f);
          insertFigureHTML(`<figure data-kind="image" data-media="${rec.id}"></figure>`);
        } catch (err) { toast(`${f.name}: ${err.message}`, 4000); }
      }
      await CMS.hydrate(body, "editor");
      afterEdit(); updateStorage();
    }
    async function insertVideoFile(file) {
      try {
        toast("Guardando video…", 1500);
        const rec = await CMS.addVideo(file);
        insertFigureHTML(`<figure data-kind="video" data-media="${rec.id}"></figure>`);
        await CMS.hydrate(body, "editor");
        afterEdit(); updateStorage();
      } catch (err) { toast(err.message, 4500); }
    }

    /* --- enlace --- */
    function openLink() {
      const d = $("#dlg-link");
      const sel = document.getSelection();
      const selected = savedRange ? savedRange.toString() : "";
      $("#link-url").value = ""; $("#link-text").value = selected; $("#link-err").textContent = "";
      $("#link-text").closest(".field").hidden = !!selected;
      d.returnValue = "";
      d.showModal();
      d.addEventListener("close", function onClose() {
        d.removeEventListener("close", onClose);
        if (d.returnValue !== "ok") { restoreRange(); return; }
        let url = $("#link-url").value.trim();
        if (url && !/^(https?:|mailto:)/i.test(url)) url = "https://" + url;
        restoreRange();
        if (selected) document.execCommand("createLink", false, url);
        else {
          const text = $("#link-text").value.trim() || url;
          document.execCommand("insertHTML", false, `<a href="${esc(url)}">${esc(text)}</a>&nbsp;`);
        }
        afterEdit();
      });
      void sel;
    }
    $("#link-ok").addEventListener("click", e => {
      const v = $("#link-url").value.trim();
      if (!v || /\s/.test(v)) { e.preventDefault(); $("#link-err").textContent = "Escriba una dirección válida."; }
    });

    /* --- video --- */
    function openVideo() {
      const d = $("#dlg-video");
      $("#video-url").value = ""; $("#video-err").textContent = "";
      d.returnValue = "";
      d.showModal();
      d.addEventListener("close", function onClose() {
        d.removeEventListener("close", onClose);
        if (d.returnValue !== "ok") return;
        const v = CMS.parseVideoURL($("#video-url").value);
        insertFigureHTML(`<figure data-kind="${v.kind}" data-vid="${v.id}"></figure>`);
        CMS.hydrate(body, "editor").then(afterEdit);
      });
    }
    $("#video-ok").addEventListener("click", e => {
      if (!CMS.parseVideoURL($("#video-url").value)) { e.preventDefault(); $("#video-err").textContent = "Pegue un enlace válido de YouTube o Vimeo."; }
    });
    $("#video-file-btn").addEventListener("click", async () => {
      $("#dlg-video").close("cancel");
      const [f] = await pickFiles($("#file-video"));
      if (f) insertVideoFile(f);
    });

    /* --- emojis --- */
    const EMOJI = {
      "Energía": "⚡ 💡 🔌 🔋 ☀️ 🌞 🌬️ 💧 🔆 🏭 🏗️ 🛠️ ⚙️ 🔧 🚧 📡 🛰️ 🌐 📶 💻",
      "Comunidad": "🏠 🏘️ 🏫 🏥 ⛪ 🏟️ 🚗 🚙 🚌 🛵 👷 👷‍♀️ 👨‍🔧 👩‍🔧 👨‍👩‍👧‍👦 🤝 👏 🙌 💪 🎉",
      "Naturaleza": "🌱 🌿 🌳 🌴 🌋 🌊 ♻️ 🌎 🌤️ 🌧️ 🌙 ⭐ 🇳🇮 🦜 🌺 🍃",
      "Avisos": "✅ ✔️ ❗ ⚠️ 📣 📢 📌 📍 🗺️ 📅 🗓️ 🕒 ☎️ 📧 📄 📊 📈 🏆 ❤️ 💙 ➡️ 🔗"
    };
    const pop = $("#emoji-pop");
    const groups = Object.keys(EMOJI);
    $(".emoji-pop__tabs", pop).innerHTML = groups.map((g, i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-g="${esc(g)}">${esc(g)}</button>`).join("");
    function showGroup(g) {
      $$(".emoji-pop__tabs button", pop).forEach(b => b.setAttribute("aria-selected", String(b.dataset.g === g)));
      $(".emoji-pop__grid", pop).innerHTML = EMOJI[g].split(" ").map(em => `<button type="button" class="emoji" data-emoji="${em}" aria-label="${em}">${em}</button>`).join("");
    }
    showGroup(groups[0]);
    pop.addEventListener("mousedown", e => e.preventDefault());
    pop.addEventListener("click", e => {
      const tab = e.target.closest("[data-g]");
      if (tab) { showGroup(tab.dataset.g); return; }
      const em = e.target.closest("[data-emoji]");
      if (em) { restoreRange(); document.execCommand("insertText", false, em.dataset.emoji); afterEdit(); }
    });
    function toggleEmoji() {
      const open = pop.hidden;
      pop.hidden = !open;
      $("[data-cmd='emoji']").setAttribute("aria-expanded", String(open));
    }
    function closeEmoji() { pop.hidden = true; $("[data-cmd='emoji']").setAttribute("aria-expanded", "false"); }
    document.addEventListener("click", e => { if (!pop.hidden && !e.target.closest("#emoji-pop, [data-cmd='emoji']")) closeEmoji(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) { closeEmoji(); restoreRange(); } });

    /* --- portada --- */
    async function renderCover() {
      const url = await CMS.mediaURL(post.cover);
      $("#cover-drop").hidden = !!url;
      $("#cover-preview").hidden = !url;
      if (url) { const img = $("#cover-preview img"); img.src = url; img.alt = post.coverAlt || ""; }
    }
    async function setCover(file) {
      if (!file) return;
      try {
        const rec = await CMS.addImage(file);
        post.cover = rec.id; await renderCover(); changed(); updateStorage();
      } catch (err) { toast(err.message, 4000); }
    }
    $("#cover-drop").addEventListener("click", async () => setCover((await pickFiles($("#file-cover")))[0]));
    $("#cover-change").addEventListener("click", async () => setCover((await pickFiles($("#file-cover")))[0]));
    $("#cover-remove").addEventListener("click", () => { post.cover = null; renderCover(); changed(); });
    const coverBox = $("#cover");
    coverBox.addEventListener("dragover", e => { e.preventDefault(); coverBox.classList.add("is-drop"); });
    coverBox.addEventListener("dragleave", () => coverBox.classList.remove("is-drop"));
    coverBox.addEventListener("drop", e => {
      e.preventDefault(); coverBox.classList.remove("is-drop");
      const f = Array.from(e.dataTransfer.files || []).find(x => x.type.startsWith("image/"));
      if (f) setCover(f);
    });

    /* --- hashtags --- */
    const sug = $("#tags-sug");
    let sugIndex = -1;
    function renderTags() {
      $("#tags-list").innerHTML = post.tags.map((t, i) => `<li class="tag">#${esc(t)}<button type="button" data-rm="${i}" aria-label="Quitar #${esc(t)}">×</button></li>`).join("");
      tagIn.disabled = post.tags.length >= 8;
      tagIn.placeholder = post.tags.length >= 8 ? "Máximo alcanzado" : (post.tags.length ? "Agregar otro" : "#Agregar y presionar Enter");
    }
    function addTag(raw) {
      const t = CMS.normTag(raw);
      if (!t) return;
      if (post.tags.some(x => x.toLocaleLowerCase("es") === t.toLocaleLowerCase("es"))) { toast(`#${t} ya está agregado`); return; }
      if (post.tags.length >= 8) return;
      post.tags.push(t);
      if (!knownTags.includes(t)) knownTags.push(t);
      tagIn.value = ""; renderTags(); renderSug(); changed();
    }
    function renderSug() {
      const q = tagIn.value.replace(/^#/, "").trim().toLocaleLowerCase("es");
      const list = knownTags.filter(t => !post.tags.includes(t) && (!q || t.toLocaleLowerCase("es").includes(q))).slice(0, 6);
      sugIndex = -1;
      sug.innerHTML = list.map(t => `<li role="option" aria-selected="false"><button type="button" data-tag="${esc(t)}">#${esc(t)}</button></li>`).join("");
      sug.hidden = !list.length || document.activeElement !== tagIn;
    }
    tagIn.addEventListener("focus", renderSug);
    tagIn.addEventListener("blur", () => setTimeout(() => { sug.hidden = true; }, 150));
    tagIn.addEventListener("input", () => {
      if (/[,;]$/.test(tagIn.value)) { addTag(tagIn.value.slice(0, -1)); return; }
      renderSug();
    });
    tagIn.addEventListener("keydown", e => {
      const opts = $$("button", sug);
      if (e.key === "ArrowDown" && opts.length) { e.preventDefault(); sugIndex = (sugIndex + 1) % opts.length; }
      else if (e.key === "ArrowUp" && opts.length) { e.preventDefault(); sugIndex = (sugIndex - 1 + opts.length) % opts.length; }
      else if (e.key === "Enter") {
        e.preventDefault();
        if (sugIndex >= 0 && opts[sugIndex]) addTag(opts[sugIndex].dataset.tag); else addTag(tagIn.value);
        return;
      } else if (e.key === "Backspace" && !tagIn.value && post.tags.length) {
        post.tags.pop(); renderTags(); renderSug(); changed(); return;
      } else return;
      $$("li", sug).forEach((li, i) => li.setAttribute("aria-selected", String(i === sugIndex)));
    });
    sug.addEventListener("mousedown", e => e.preventDefault());
    sug.addEventListener("click", e => { const b = e.target.closest("[data-tag]"); if (b) addTag(b.dataset.tag); });
    $("#tags-list").addEventListener("click", e => {
      const b = e.target.closest("[data-rm]");
      if (b) { post.tags.splice(Number(b.dataset.rm), 1); renderTags(); changed(); tagIn.focus(); }
    });

    /* --- vista previa --- */
    const prev = $("#dlg-preview");
    $("#ed-preview").addEventListener("click", async () => {
      collect();
      await CMS.renderArticle({ ...post }, $("#preview-page"), { shareURL: new URL("noticia.html?id=" + encodeURIComponent(post.id), location.href).href });
      prev.showModal();
      $(".preview__frame", prev).scrollTop = 0;
    });
    prev.addEventListener("click", e => {
      if (e.target.closest("[data-close]")) prev.close();
      const b = e.target.closest("[data-w]");
      if (b) {
        $("#preview-page").style.maxWidth = b.dataset.w;
        $$("[data-w]", prev).forEach(x => { const on = x === b; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", String(on)); });
      }
      if (e.target.closest(".art a")) e.preventDefault(); // la vista previa no navega
    });

    return { open, flush };
  })();

  /* ---------- Arranque ---------- */
  if (CMS.mode === "supabase") document.title = "Panel de noticias — ENATREL";
  CMS.available().then(ok => {
    if (!ok) {
      document.body.innerHTML = `<div class="login"><div class="login__card"><h1 class="login__title">Almacenamiento no disponible</h1><p class="login__sub">Este navegador bloquea IndexedDB (por ejemplo, en modo privado). Abra el panel en una ventana normal.</p><a class="link-arrow" href="index.html">Volver al portal</a></div></div>`;
      return;
    }
    route();
  });
})();

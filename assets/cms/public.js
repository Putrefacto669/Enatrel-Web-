/* =========================================================================
   Lado público del CMS demo
   - index.html: mezcla las notas oficiales (HTML estático) con las
     publicadas desde el panel, ordenadas por fecha, con filtro por hashtag.
   - noticia.html: muestra una noticia del panel (?id=…).
   Si IndexedDB no está disponible, la portada conserva su HTML original.
   ========================================================================= */
(() => {
  "use strict";
  const CMS = window.CMS;
  if (!CMS) return;
  const esc = CMS.escapeHTML;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* ---------------- Portada ---------------- */
  async function initHome() {
    const section = $("#noticias");
    const grid = section && $(".news__grid", section);
    if (!grid) return;
    if (!(await CMS.available())) return;

    // Notas oficiales (assets/cms/official.js): se leen dentro del portal
    const official = (window.ENATREL_OFFICIAL || []).map(n => ({
      source: "official", id: n.id,
      href: "noticia.html?nota=" + encodeURIComponent(n.id),
      img: n.coverURL, alt: n.coverAlt || "",
      category: n.category, date: n.date, title: n.title,
      excerpt: CMS.excerpt(n, 180), tags: n.tags || []
    }));

    // Barra de hashtags
    const bar = document.createElement("div");
    bar.className = "news__tags";
    bar.hidden = true;
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Filtrar noticias por hashtag");
    grid.before(bar);
    const status = document.createElement("p");
    status.className = "sr-only";
    status.setAttribute("aria-live", "polite");
    grid.before(status);

    let active = new URLSearchParams(location.search).get("tag") || "all";

    async function render() {
      let published = [];
      try { published = await CMS.publishedPosts(); } catch (err) { console.warn(err); }
      const local = published.filter(p => p.kind !== "project").map(p => ({
        source: "local", id: p.id, slug: p.slug,
        href: p.slug ? "noticia.html?nota=" + encodeURIComponent(p.slug) : "noticia.html?id=" + encodeURIComponent(p.id),
        cover: p.cover, alt: p.coverAlt || "",
        category: p.category, date: p.date, title: p.title,
        excerpt: CMS.excerpt(p, 180), tags: p.tags || []
      }));
      // Las notas importadas al panel reemplazan a su copia estática
      const imported = new Set(published.map(p => p.slug).filter(Boolean));
      const all = [...local, ...official.filter(o => !imported.has(o.id))]
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

      // Hashtags disponibles (por frecuencia)
      const freq = new Map();
      all.forEach(it => it.tags.forEach(t => freq.set(t, (freq.get(t) || 0) + 1)));
      const tags = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(e => e[0]);
      if (active !== "all" && !freq.has(active)) {
        const match = tags.find(t => t.toLocaleLowerCase("es") === active.toLocaleLowerCase("es"));
        active = match || "all";
      }
      bar.hidden = tags.length < 2 && !local.length;
      bar.innerHTML = [`<button type="button" class="htag ${active === "all" ? "is-active" : ""}" data-tag="all" aria-pressed="${active === "all"}">Todas</button>`]
        .concat(tags.map(t => `<button type="button" class="htag ${active === t ? "is-active" : ""}" data-tag="${esc(t)}" aria-pressed="${active === t}">#${esc(t)}</button>`)).join("");

      const list = active === "all" ? all : all.filter(it => it.tags.includes(active));
      status.textContent = active === "all" ? "" : `${list.length} noticia${list.length === 1 ? "" : "s"} con #${active}`;
      if (!list.length) { grid.innerHTML = `<p class="news__none">No hay noticias con este hashtag.</p>`; return; }

      const [lead, ...rest] = list;
      grid.innerHTML = storyHTML(lead, true) + `<div class="news__list">${rest.slice(0, 4).map(it => storyHTML(it, false)).join("")}</div>`;
      // Portadas del panel (Blob → URL)
      await Promise.all($$("img[data-cover]", grid).map(async img => {
        const u = await CMS.mediaURL(img.dataset.cover);
        if (u) img.src = u; else img.closest(".story__media").classList.add("story__media--empty");
      }));
    }

    function storyHTML(it, lead) {
      const ext = "";
      let media;
      if (it.source === "official") media = `<img loading="lazy" src="${esc(it.img)}" alt="${esc(it.alt)}" width="768" height="512">`;
      else if (it.cover) media = `<img loading="lazy" data-cover="${esc(it.cover)}" alt="${esc(it.alt)}">`;
      else media = "";
      const mediaCls = media ? "story__media" : "story__media story__media--empty";
      const tags = it.tags.length
        ? `<p class="story__tags">${it.tags.slice(0, 3).map(t => `#${esc(t)}`).join(" ")}</p>` : "";
      return `
        <article class="story${lead ? " story--lead" : ""}">
          <a class="story__link" href="${esc(it.href)}"${ext}>
            <div class="${mediaCls}">${media || `<span>${esc(it.category || "ENATREL")}</span>`}</div>
            <div class="story__body">
              <p class="story__meta"><span class="story__cat">${esc(it.category || "Noticias")}</span><time datetime="${esc(it.date)}">${CMS.fmtDate(it.date)}</time></p>
              <h3 class="story__title">${esc(it.title)}</h3>
              ${it.excerpt ? `<p class="story__excerpt">${esc(it.excerpt)}</p>` : ""}
              ${tags}
              ${lead ? `<span class="story__more">Leer nota<svg class="ico"><use href="#i-arrow"/></svg></span>` : ""}
            </div>
          </a>
        </article>`;
    }

    bar.addEventListener("click", e => {
      const b = e.target.closest("[data-tag]");
      if (!b) return;
      active = b.dataset.tag;
      const url = new URL(location.href);
      if (active === "all") url.searchParams.delete("tag"); else url.searchParams.set("tag", active);
      history.replaceState(null, "", url.pathname + url.search + url.hash);
      render();
    });

    await render();
    CMS.onChange(type => { if (type === "posts" || type === "media") render(); });
  }

  /* ---------------- noticia.html ---------------- */
  async function initArticle() {
    const host = $("#article");
    if (!host) return;
    const params = new URLSearchParams(location.search);
    const nota = params.get("nota");
    const proyecto = params.get("proyecto");
    if (nota || proyecto) {
      const slug = nota || proyecto;
      // 1) Versión editable del panel  2) copia estática de respaldo
      let n = null;
      try {
        if (await CMS.available()) {
          const p = await CMS.getBySlug(slug);
          if (p && p.status === "published") n = p;
        }
      } catch (err) { console.warn(err); }
      if (!n) {
        const list = nota ? (window.ENATREL_OFFICIAL || []) : (window.ENATREL_PROJECTS || []);
        n = list.find(x => x.id === slug) || null;
      }
      if (!n) { host.innerHTML = `<div class="npage__state"><h1 class="h3">Noticia no encontrada</h1><a class="btn btn--primary" href="index.html#noticias">Ir a noticias</a></div>`; return; }
      document.title = `${n.title} — ENATREL`;
      const md = $('meta[name="description"]');
      if (md) md.setAttribute("content", CMS.excerpt(n, 160));
      await CMS.renderArticle(n, host);
      return;
    }
    const id = params.get("id");
    const fail = (t, p) => {
      host.innerHTML = `<div class="npage__state"><h1 class="h3">${t}</h1><p class="muted">${p}</p><a class="btn btn--primary" href="index.html#noticias">Ir a noticias</a></div>`;
      document.title = t + " — ENATREL";
    };
    if (!(await CMS.available())) { fail("No se puede mostrar la noticia", "Este navegador no permite el almacenamiento local que usa la demo."); return; }
    const post = id ? await CMS.getPost(id) : null;
    if (!post || post.status !== "published") {
      fail("Noticia no encontrada", "Puede que haya sido retirada o que se haya publicado desde otro navegador (la demo guarda el contenido localmente).");
      return;
    }
    document.title = `${post.title} — ENATREL`;
    const md = $('meta[name="description"]');
    if (md) md.setAttribute("content", CMS.excerpt(post, 160));
    await CMS.renderArticle(post, host);
    CMS.onChange(async type => {
      if (type !== "posts") return;
      const p = await CMS.getPost(id);
      if (p && p.status === "published") CMS.renderArticle(p, host);
      else fail("Noticia retirada", "Esta noticia ya no está publicada.");
    });
  }

  const start = () => { initHome().catch(console.warn); initArticle().catch(console.warn); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

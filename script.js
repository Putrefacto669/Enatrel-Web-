/* =========================================================================
   ENATREL — Propuesta conceptual · Interacciones
   JavaScript vanilla, sin dependencias salvo Leaflet (mapa).
   Cada módulo es independiente: si uno falla, el resto sigue funcionando.
   ========================================================================= */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktopMQ = window.matchMedia("(min-width: 1180px)");

  const store = {
    get(k, area = "local") { try { return window[area + "Storage"].getItem(k); } catch { return null; } },
    set(k, v, area = "local") { try { window[area + "Storage"].setItem(k, v); } catch { /* sin almacenamiento */ } }
  };

  const safe = (name, fn) => { try { fn(); } catch (err) { console.warn(`[${name}]`, err); } };

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  /* ---------- Imágenes con respaldo ---------- */
  function initImageFallbacks() {
    const brand = $(".brand");
    const logo = $(".brand__logo");
    const markLogo = () => brand && brand.classList.add("logo-failed");
    if (logo) {
      if (logo.complete && logo.naturalWidth === 0) markLogo();
      logo.addEventListener("error", markLogo);
    }
    $$("main img, .hero img").forEach(img => {
      const fail = () => img.classList.add("is-broken");
      if (img.complete && img.naturalWidth === 0 && img.src) fail();
      img.addEventListener("error", fail);
    });
  }

  /* ---------- Aviso de propuesta (Kawoq) ---------- */
  function initProposal() {
    const bar = $("#proposal");
    if (!bar) return;
    if (store.get("enatrel-proposal-hidden", "session") === "1") bar.classList.add("is-hidden");
    $(".proposal__close", bar).addEventListener("click", () => {
      bar.classList.add("is-hidden");
      store.set("enatrel-proposal-hidden", "1", "session");
    });
  }

  /* ---------- Texto grande (accesibilidad) ---------- */
  function initTextSize() {
    const btn = $('[data-action="text-size"]');
    const apply = on => {
      document.documentElement.classList.toggle("text-lg", on);
      if (btn) btn.setAttribute("aria-pressed", String(on));
    };
    apply(store.get("enatrel-text-lg") === "1");
    if (btn) btn.addEventListener("click", () => {
      const on = btn.getAttribute("aria-pressed") !== "true";
      apply(on);
      store.set("enatrel-text-lg", on ? "1" : "0");
      toast(on ? "Texto ampliado activado" : "Tamaño de texto estándar");
    });
  }

  /* ---------- Header sticky discreto ---------- */
  function initHeader() {
    const header = $("#header");
    if (!header) return;
    let lastY = window.scrollY;
    let ticking = false;
    const update = () => {
      const y = window.scrollY;
      header.classList.toggle("is-scrolled", y > 8);
      const menuOpen = $(".nav__trigger[aria-expanded='true']") || !$("#drawer").hidden;
      if (!menuOpen && y > 480 && y > lastY + 4) header.classList.add("is-hidden");
      else if (y < lastY - 4 || y < 480) header.classList.remove("is-hidden");
      lastY = y;
      ticking = false;
    };
    window.addEventListener("scroll", () => {
      if (!ticking) { requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    // Mostrar el header si recibe foco con teclado
    header.addEventListener("focusin", () => header.classList.remove("is-hidden"));
    update();
  }

  /* ---------- Mega menú (escritorio) ---------- */
  function initMegaMenu() {
    const triggers = $$(".nav__trigger");
    const closeAll = except => triggers.forEach(t => { if (t !== except) t.setAttribute("aria-expanded", "false"); });
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let hoverTimer;

    triggers.forEach(t => {
      const item = t.closest(".nav__item");
      t.addEventListener("click", () => {
        const open = t.getAttribute("aria-expanded") === "true";
        closeAll(t);
        t.setAttribute("aria-expanded", String(!open));
      });
      item.addEventListener("mouseenter", () => {
        if (!fine.matches) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => { closeAll(t); t.setAttribute("aria-expanded", "true"); }, 90);
      });
      item.addEventListener("mouseleave", () => {
        if (!fine.matches) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => t.setAttribute("aria-expanded", "false"), 160);
      });
      $$("a", item).forEach(a => a.addEventListener("click", () => closeAll()));
    });

    document.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;
      const open = $(".nav__trigger[aria-expanded='true']");
      if (open) { open.setAttribute("aria-expanded", "false"); open.focus(); }
    });
    document.addEventListener("click", e => { if (!e.target.closest(".nav")) closeAll(); });
  }

  /* ---------- Menú móvil (drawer) ---------- */
  function initDrawer() {
    const drawer = $("#drawer");
    const burger = $(".burger");
    if (!drawer || !burger) return;
    const panel = $(".drawer__panel", drawer);

    const focusables = () => $$("a[href], button:not([disabled])", panel).filter(el => el.offsetParent !== null);

    const open = () => {
      drawer.hidden = false;
      burger.setAttribute("aria-expanded", "true");
      document.body.classList.add("is-locked");
      requestAnimationFrame(() => $(".drawer__close", drawer).focus());
    };
    const close = (returnFocus = true) => {
      drawer.hidden = true;
      burger.setAttribute("aria-expanded", "false");
      document.body.classList.remove("is-locked");
      if (returnFocus) burger.focus();
    };

    burger.addEventListener("click", open);
    $(".drawer__close", drawer).addEventListener("click", () => close());
    drawer.addEventListener("click", e => { if (e.target === drawer) close(); });
    $$("[data-close]", drawer).forEach(a => a.addEventListener("click", e => {
      const id = (a.getAttribute("href") || "").slice(1);
      const target = id && document.getElementById(id);
      close(false);
      if (!target) return;
      e.preventDefault();
      // Esperar a que se libere el bloqueo de scroll antes de desplazar
      setTimeout(() => {
        history.pushState(null, "", "#" + id);
        target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      }, 0);
    }));

    drawer.addEventListener("keydown", e => {
      if (e.key === "Escape") { close(); return; }
      if (e.key !== "Tab") return;
      const f = focusables();
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    $$(".dnav__toggle", drawer).forEach(btn => {
      btn.addEventListener("click", () => {
        const sub = btn.nextElementSibling;
        const isOpen = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", String(!isOpen));
        sub.hidden = isOpen;
      });
    });

    desktopMQ.addEventListener("change", e => { if (e.matches && !drawer.hidden) close(false); });
  }

  /* ---------- Scrollspy ---------- */
  function initScrollSpy() {
    const links = $$(".nav__link[data-spy]");
    if (!("IntersectionObserver" in window) || !links.length) return;
    const map = new Map(links.map(l => [l.dataset.spy, l]));
    const sections = [...map.keys()].map(id => document.getElementById(id)).filter(Boolean);
    // Secciones relacionadas que activan el mismo ítem del menú
    const alias = { indicadores: "inicio", mapa: "proyectos", rrhh: "institucion" };
    $$("#indicadores, #mapa, #rrhh").forEach(s => sections.push(s));

    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const key = alias[entry.target.id] || entry.target.id;
        links.forEach(l => l.classList.toggle("is-current", l.dataset.spy === key));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(s => io.observe(s));
  }

  /* ---------- Entradas discretas ---------- */
  function initReveal() {
    const els = $$(".reveal");
    if (reduceMotion || !("IntersectionObserver" in window)) { els.forEach(el => el.classList.add("is-in")); return; }
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const siblings = [...el.parentElement.children].filter(c => c.classList.contains("reveal"));
        el.style.transitionDelay = `${Math.min(siblings.indexOf(el), 5) * 70}ms`;
        el.classList.add("is-in");
        obs.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach(el => io.observe(el));
  }

  /* ---------- Contadores ---------- */
  function initCounters() {
    const nums = $$("[data-count]");
    const fmt = (v, f) => {
      if (f === "dec2") return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (f === "dec1") return v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      return Math.round(v).toLocaleString("en-US");
    };
    if (reduceMotion || !("IntersectionObserver" in window)) return; // el HTML ya contiene el valor final
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = parseFloat(el.dataset.count);
        const f = el.dataset.format;
        const dur = 1400;
        const t0 = performance.now();
        const step = now => {
          const p = Math.min((now - t0) / dur, 1);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = fmt(target * eased, f);
          if (p < 1) requestAnimationFrame(step);
          else el.textContent = fmt(target, f);
        };
        requestAnimationFrame(step);
        obs.unobserve(el);
      });
    }, { threshold: 0.6 });
    nums.forEach(n => io.observe(n));
  }

  /* ---------- Pestañas accesibles ---------- */
  function initTabs() {
    $$('[role="tablist"]').forEach(list => {
      const tabs = $$('[role="tab"]', list);
      const select = (tab, focus = true) => {
        tabs.forEach(t => {
          const on = t === tab;
          t.setAttribute("aria-selected", String(on));
          t.tabIndex = on ? 0 : -1;
          const panel = document.getElementById(t.getAttribute("aria-controls"));
          if (panel) panel.hidden = !on;
        });
        if (focus) tab.focus();
        tab.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
      };
      tabs.forEach((tab, i) => {
        tab.addEventListener("click", () => select(tab, false));
        tab.addEventListener("keydown", e => {
          let n = null;
          if (e.key === "ArrowRight") n = tabs[(i + 1) % tabs.length];
          if (e.key === "ArrowLeft") n = tabs[(i - 1 + tabs.length) % tabs.length];
          if (e.key === "Home") n = tabs[0];
          if (e.key === "End") n = tabs[tabs.length - 1];
          if (n) { e.preventDefault(); select(n); }
        });
      });
    });
  }

  /* ---------- Filtro de licitaciones ---------- */
  function initTenderFilter() {
    const btns = $$("[data-tf]");
    const rows = $$(".tenders__list li");
    btns.forEach(b => b.addEventListener("click", () => {
      const f = b.dataset.tf;
      btns.forEach(x => { const on = x === b; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", String(on)); });
      rows.forEach(r => { r.hidden = !(f === "all" || r.dataset.type === f); });
    }));
  }

  /* ---------- Mapa de infraestructura ---------- */
  function initMap() {
    const data = window.ENATREL_DATA;
    const mapEl = $("#map");
    const list = $("#map-list");
    if (!data || !mapEl || !list) return;
    const labels = data.labels;
    let activeFilter = "all";
    let activeId = null;

    // Conteos en filtros
    const counts = data.points.reduce((acc, p) => { acc[p.type] = (acc[p.type] || 0) + 1; return acc; }, {});
    counts.all = data.points.length;
    $$("[data-count-for]").forEach(el => { el.textContent = counts[el.dataset.countFor] || 0; });

    // Listado (funciona incluso sin Leaflet)
    list.innerHTML = data.points.map(p => `
      <li data-type="${p.type}">
        <button type="button" class="mitem" data-id="${p.id}">
          <i class="dot dot--${p.type === "transmision" ? "trans" : p.type === "electrificacion" ? "elec" : "inst"}" aria-hidden="true"></i>
          <span><span class="mitem__name">${p.name}</span><span class="mitem__loc">${p.place}</span></span>
          <span class="mitem__kpi">${p.kpi}</span>
        </button>
      </li>`).join("");

    const hasLeaflet = typeof window.L !== "undefined";
    let map, markers = {}, lines = [];

    if (hasLeaflet) {
      const L = window.L;
      const isTouch = window.matchMedia("(pointer: coarse)").matches;
      map = L.map(mapEl, {
        center: [12.85, -85.2], zoom: 7, minZoom: 6, maxZoom: 13,
        scrollWheelZoom: false, dragging: !isTouch, tap: false,
        maxBounds: [[9.8, -89.5], [15.8, -82]]
      });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19
      }).addTo(map);

      // Rueda del ratón solo tras interacción explícita
      map.on("click focus", () => map.scrollWheelZoom.enable());
      mapEl.addEventListener("mouseleave", () => map.scrollWheelZoom.disable());

      // En pantallas táctiles: activar arrastre con un toque para no bloquear el scroll de la página
      if (isTouch) {
        const hint = document.createElement("button");
        hint.type = "button";
        hint.className = "map-hint";
        hint.textContent = "Toca para explorar el mapa";
        mapEl.parentElement.appendChild(hint);
        hint.addEventListener("click", () => { map.dragging.enable(); hint.remove(); });
      }

      data.lines.forEach(l => {
        const pl = L.polyline(l.coords, { color: "#1C5BD6", weight: 3, opacity: .85, dashArray: "8 8" })
          .bindTooltip(l.name, { sticky: true });
        pl.addTo(map);
        lines.push(pl);
      });

      data.points.forEach(p => {
        const icon = L.divIcon({ className: "", html: `<span class="mk mk--${p.type}" data-mk="${p.id}"></span>`, iconSize: [18, 18], iconAnchor: [9, 9], popupAnchor: [0, -10] });
        const isExternal = p.url.startsWith("http");
        const m = L.marker(p.coords, { icon, title: p.name, alt: p.name, keyboard: true })
          .bindPopup(`
            <div class="pop">
              <p class="pop__type">${labels[p.type]}</p>
              <p class="pop__name">${p.name}</p>
              <p class="pop__loc">${p.place}</p>
              <p class="pop__desc">${p.desc}</p>
              <a href="${p.url}" ${isExternal ? 'target="_blank" rel="noopener"' : ""}>${isExternal ? "Ver fuente oficial ↗" : p.url.includes("proyecto=") ? "Ver el proyecto →" : p.url.startsWith("noticia") ? "Leer la nota →" : "Ver contacto"}</a>
            </div>`, { maxWidth: 260 });
        m.on("click", () => setActive(p.id, false));
        m.addTo(map);
        markers[p.id] = m;
      });

      // Encuadre inicial: todos los puntos visibles en cualquier tamaño de pantalla
      map.fitBounds(L.latLngBounds(data.points.map(p => p.coords)).pad(0.12));

      // Ajuste de tamaño cuando el contenedor cambia
      if ("ResizeObserver" in window) new ResizeObserver(() => map.invalidateSize()).observe(mapEl);
    } else {
      mapEl.hidden = true;
      $(".map-ui__fallback").hidden = false;
    }

    function setActive(id, fly = true) {
      activeId = id;
      $$(".mitem", list).forEach(b => b.classList.toggle("is-active", b.dataset.id === id));
      $$(".mk").forEach(el => el.classList.toggle("is-active", el.dataset.mk === id));
      const btn = $(`.mitem[data-id="${id}"]`, list);
      if (btn) btn.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
      if (!map) {
        const p = data.points.find(x => x.id === id);
        if (p && p.url) window.open(p.url, p.url.startsWith("http") ? "_blank" : "_self", "noopener");
        return;
      }
      const m = markers[id];
      if (m && fly) {
        if (!map.hasLayer(m)) m.addTo(map);
        const d = reduceMotion ? 0 : 0.8;
        map.flyTo(m.getLatLng(), Math.max(map.getZoom(), 9), { duration: d, animate: d > 0 });
        clearTimeout(setActive.t);
        setActive.t = setTimeout(() => m.openPopup(), d * 1000 + 120);
      }
    }

    list.addEventListener("click", e => {
      const b = e.target.closest(".mitem");
      if (b) setActive(b.dataset.id);
    });

    $$(".map-ui__filters .chip").forEach(chip => chip.addEventListener("click", () => {
      activeFilter = chip.dataset.filter;
      $$(".map-ui__filters .chip").forEach(c => { const on = c === chip; c.classList.toggle("is-active", on); c.setAttribute("aria-pressed", String(on)); });
      $$("li", list).forEach(li => { li.hidden = !(activeFilter === "all" || li.dataset.type === activeFilter); });
      if (!map) return;
      const visible = [];
      data.points.forEach(p => {
        const show = activeFilter === "all" || p.type === activeFilter;
        const m = markers[p.id];
        if (show) { if (!map.hasLayer(m)) m.addTo(map); visible.push(m.getLatLng()); }
        else if (map.hasLayer(m)) map.removeLayer(m);
      });
      lines.forEach(l => { const show = activeFilter === "all" || activeFilter === "transmision"; show ? l.addTo(map) : map.removeLayer(l); });
      map.closePopup();
      if (visible.length) map.flyToBounds(window.L.latLngBounds(visible).pad(0.25), { duration: reduceMotion ? 0 : 0.7, maxZoom: 10 });
    }));
  }

  /* ---------- Formulario de contacto ---------- */
  function initForm() {
    const form = $("#contact-form");
    if (!form) return;
    const ok = $(".form__ok", form);
    const rules = {
      name: v => v.trim().length >= 3 || "Ingrese su nombre completo.",
      email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || "Ingrese un correo electrónico válido.",
      topic: v => !!v || "Seleccione un tema.",
      message: v => v.trim().length >= 15 || "El mensaje debe tener al menos 15 caracteres."
    };
    const errId = { name: "e-name", email: "e-email", topic: "e-topic", message: "e-msg" };

    const check = field => {
      const res = rules[field.name](field.value);
      const err = document.getElementById(errId[field.name]);
      const bad = res !== true;
      field.setAttribute("aria-invalid", String(bad));
      if (bad) field.setAttribute("aria-describedby", errId[field.name]); else field.removeAttribute("aria-describedby");
      err.textContent = bad ? res : "";
      return !bad;
    };

    Object.keys(rules).forEach(n => {
      const f = form.elements[n];
      f.addEventListener("blur", () => { if (f.value) check(f); });
      f.addEventListener("input", () => { if (f.getAttribute("aria-invalid") === "true") check(f); });
    });

    form.addEventListener("submit", e => {
      e.preventDefault();
      let firstBad = null;
      Object.keys(rules).forEach(n => { const f = form.elements[n]; if (!check(f) && !firstBad) firstBad = f; });
      const priv = form.elements.privacy;
      const privErr = $("#e-privacy");
      privErr.textContent = priv.checked ? "" : "Debe aceptar el aviso de privacidad.";
      if (!priv.checked && !firstBad) firstBad = priv;
      if (firstBad) { firstBad.focus(); return; }

      const name = form.elements.name.value.trim().split(/\s+/)[0];
      ok.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-check"/></svg><span>Gracias, ${escapeHTML(name)}. Su mensaje fue validado correctamente. En la versión productiva se enviará al área de atención de ENATREL y recibirá un número de seguimiento.</span>`;
      ok.hidden = false;
      form.reset();
      $$("[aria-invalid]", form).forEach(f => f.removeAttribute("aria-invalid"));
    });

    // Enlaces que preseleccionan el tema
    $$("[data-subject]").forEach(a => a.addEventListener("click", () => {
      const sel = form.elements.topic;
      const opt = [...sel.options].find(o => o.text === a.dataset.subject);
      if (opt) sel.value = opt.value || opt.text;
    }));
  }

  function escapeHTML(s) {
    return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- Diálogos ---------- */
  function initDialogs() {
    $$("[data-open]").forEach(btn => btn.addEventListener("click", () => {
      const dlg = document.getElementById("dlg-" + btn.dataset.open);
      if (!dlg) return;
      if (typeof dlg.showModal === "function") dlg.showModal();
      else dlg.setAttribute("open", "");
    }));
    $$("dialog.modal").forEach(dlg => {
      $$("[data-dismiss]", dlg).forEach(b => b.addEventListener("click", () => dlg.close ? dlg.close() : dlg.removeAttribute("open")));
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
    });
  }

  /* ---------- Arranque ---------- */
  const start = () => {
    safe("images", initImageFallbacks);
    safe("proposal", initProposal);
    safe("textsize", initTextSize);
    safe("header", initHeader);
    safe("mega", initMegaMenu);
    safe("drawer", initDrawer);
    safe("spy", initScrollSpy);
    safe("reveal", initReveal);
    safe("counters", initCounters);
    safe("tabs", initTabs);
    safe("tenders", initTenderFilter);
    safe("map", initMap);
    safe("form", initForm);
    safe("dialogs", initDialogs);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

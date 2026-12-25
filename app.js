(() => {
  "use strict";

  const DATA = window.YUYE_STUDIO;
  if (!DATA || typeof window.gsap === "undefined") return;

  gsap.registerPlugin(ScrollTrigger, Flip, Draggable, Observer);
  gsap.config({ nullTargetWarn: false });

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Custom monochrome engineering SVG icons for gear cards & modal
  const ICONS = {
    camera: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="18" width="48" height="32" rx="6"/><path d="M22 18l4-7h12l4 7"/><circle cx="32" cy="34" r="10"/><circle cx="32" cy="34" r="4.5"/><circle cx="47" cy="25" r="1.5" fill="currentColor" stroke="none"/></svg>`,
    lens: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="15"/><circle cx="32" cy="32" r="8"/><path d="M32 10v4M32 50v4M10 32h4M50 32h4M25 22l3 3"/></svg>`,
    prime: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="16" y="12" width="32" height="40" rx="5"/><line x1="16" y1="22" x2="48" y2="22"/><line x1="16" y1="42" x2="48" y2="42"/><path d="M24 30h16M27 35h10"/></svg>`,
    drone: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="16" cy="18" rx="9" ry="3.2"/><ellipse cx="48" cy="18" rx="9" ry="3.2"/><ellipse cx="16" cy="46" rx="9" ry="3.2"/><ellipse cx="48" cy="46" rx="9" ry="3.2"/><path d="M16 18l11 10M48 18L37 28M16 46l11-10M48 46L37 36"/><rect x="25" y="26" width="14" height="12" rx="4"/><circle cx="32" cy="32" r="2.5"/></svg>`,
    gimbal: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="28" y="34" width="8" height="22" rx="3"/><path d="M16 20v6c0 6 4 8 10 8h12c6 0 10-2 10-8v-6"/><rect x="21" y="10" width="22" height="13" rx="3"/><circle cx="32" cy="16.5" r="3"/></svg>`,
    tripod: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="23" y="10" width="18" height="10" rx="2"/><line x1="41" y1="15" x2="52" y2="12"/><path d="M28 20v7h8v-7"/><path d="M29 27L14 54M35 27l15 27M32 27v24"/></svg>`,
    mic: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="22" y="14" width="20" height="30" rx="6"/><circle cx="32" cy="24" r="4"/><path d="M28 36h8M22 44v6h20v-6"/><path d="M14 24c-2 4-2 8 0 12M50 24c2 4 2 8 0 12"/></svg>`,
    light: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="16" width="40" height="26" rx="4"/><circle cx="23" cy="29" r="2.2"/><circle cx="32" cy="29" r="2.2"/><circle cx="41" cy="29" r="2.2"/><path d="M32 42v12M22 54h20"/></svg>`,
    mac: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="11" y="14" width="42" height="28" rx="4"/><path d="M6 46h52l-3 5H9l-3-5Z"/><path d="M22 28l5-4 6 6 9-8"/></svg>`,
    ssd: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="18" y="10" width="28" height="44" rx="5"/><path d="M24 20h16M24 26h10"/><circle cx="32" cy="44" r="2.2" fill="currentColor" stroke="none"/><path d="M27 54v4M37 54v4"/></svg>`
  };

  // Live Beihai timecode
  const clockEl = $("#hud-clock");
  const clockFmt = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
  function updateClock() {
    if (clockEl) clockEl.textContent = "BH " + clockFmt.format(new Date());
  }
  updateClock();
  setInterval(updateClock, 1000);

  // Subtle interactive dot-grid canvas (David Guba-inspired)
  function initDotGrid() {
    const canvas = $("#dot-grid");
    if (!canvas || reduceMotion) return;
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, dpr = 1;
    let mx = -9999, my = -9999, tx = -9999, ty = -9999;
    const step = 38;

    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      w = innerWidth;
      h = innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    addEventListener("resize", resize);
    addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    addEventListener("pointerleave", () => { tx = -9999; ty = -9999; });

    gsap.ticker.add(() => {
      mx += (tx - mx) * 0.12;
      my += (ty - my) * 0.12;
      ctx.clearRect(0, 0, w, h);
      const r = 160;
      for (let y = step * 0.5; y < h; y += step) {
        for (let x = step * 0.5; x < w; x += step) {
          const dx = x - mx;
          const dy = y - my;
          const dist = Math.hypot(dx, dy);
          let px = x, py = y, alpha = 0.24, rad = 1;
          if (dist < r) {
            const k = 1 - dist / r;
            const push = k * k * 14;
            px += (dx / (dist || 1)) * push;
            py += (dy / (dist || 1)) * push;
            alpha = 0.24 + k * 0.48;
            rad = 1 + k * 1.15;
            ctx.fillStyle = `rgba(120, 185, 255, ${alpha.toFixed(3)})`;
          } else {
            ctx.fillStyle = `rgba(139, 149, 165, ${alpha})`;
          }
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }
  initDotGrid();

  // Populate Hero Perspective Media Wall (3 seamless infinite GSAP loops)
  const wallRows = $$(".wall-row");
  wallRows.forEach((row, rowIdx) => {
    const rotated = DATA.wallImages.slice(rowIdx * 4).concat(DATA.wallImages.slice(0, rowIdx * 4));
    const doubled = rotated.concat(rotated);
    row.innerHTML = doubled
      .map((src) => `<div class="wall-tile"><img src="${src}" alt="" loading="eager"></div>`)
      .join("");
  });

  if (!reduceMotion) {
    wallRows.forEach((row) => {
      const dir = Number(row.dataset.dir || -1);
      const dur = Number(row.dataset.dur || 50);
      if (dir < 0) {
        gsap.fromTo(row, { xPercent: 0 }, { xPercent: -50, duration: dur, ease: "none", repeat: -1 });
      } else {
        gsap.fromTo(row, { xPercent: -50 }, { xPercent: 0, duration: dur, ease: "none", repeat: -1 });
      }
    });

    const wallTilt = $("#wall-tilt");
    const wallX = gsap.quickTo(wallTilt, "x", { duration: 1.1, ease: "power3.out" });
    const wallY = gsap.quickTo(wallTilt, "y", { duration: 1.1, ease: "power3.out" });
    addEventListener("pointermove", (e) => {
      const nx = e.clientX / innerWidth - 0.5;
      const ny = e.clientY / innerHeight - 0.5;
      wallX(-nx * 34);
      wallY(-ny * 22);
    }, { passive: true });

    gsap.to("#wall-tilt", {
      yPercent: 10,
      ease: "none",
      scrollTrigger: {
        trigger: "#hero",
        start: "top top",
        end: "bottom top",
        scrub: true
      }
    });
  }

  // Boot Preloader (Active Theory-inspired, fast & non-blocking)
  function runBoot() {
    const boot = $("#boot");
    const pct = $("#boot-pct");
    const ring = $("#boot-ring");
    if (!boot || reduceMotion) {
      if (boot) boot.style.display = "none";
      return;
    }
    const counter = { v: 0 };
    const slashFrames = [
      "// / / // / / //",
      "/ // / // / // /",
      "/// // / // /// ",
      "/ / /// / /// / "
    ];
    const tl = gsap.timeline({
      onComplete: () => {
        boot.style.display = "none";
        ScrollTrigger.refresh();
      }
    });
    tl.to(counter, {
      v: 100,
      duration: 0.62,
      ease: "power2.inOut",
      onUpdate: () => {
        const n = Math.round(counter.v);
        if (pct) pct.textContent = "/" + String(n).padStart(2, "0");
        if (ring) ring.textContent = slashFrames[Math.floor(n / 12) % slashFrames.length];
      }
    })
      .to(boot, { opacity: 0, duration: 0.32, ease: "power2.out" })
      .from(".hero-title .mask-line > span", {
        yPercent: 112,
        duration: 0.85,
        stagger: 0.1,
        ease: "power4.out"
      }, "-=0.22")
      .from(".hero-stagger", {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.06,
        ease: "power3.out"
      }, "-=0.62");
  }
  runBoot();

  // ScrollTrigger active nav highlight & section reveals
  const navLinks = $$(".pill-nav a");
  ["hero", "gear", "works", "luts"].forEach((id) => {
    const sec = document.getElementById(id);
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec,
      start: "top 45%",
      end: "bottom 45%",
      onToggle: (self) => {
        if (!self.isActive) return;
        navLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.nav === id));
      }
    });
  });

  if (!reduceMotion) {
    gsap.utils.toArray(".reveal").forEach((el) => {
      gsap.from(el, {
        y: 26,
        opacity: 0,
        duration: 0.72,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          once: true
        }
      });
    });
  }

  // Toast helper
  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    clearTimeout(toastTimer);
    gsap.killTweensOf(el);
    gsap.fromTo(el, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.28, ease: "power3.out" });
    toastTimer = setTimeout(() => {
      gsap.to(el, { opacity: 0, y: 10, duration: 0.24, ease: "power2.in" });
    }, 2600);
  }

  // Helper: GSAP Flip filter
  function runFlipFilter(cards, predicate) {
    const state = Flip.getState(cards);
    cards.forEach((card) => {
      const show = predicate(card);
      card.classList.toggle("is-hidden", !show);
    });
    if (reduceMotion) {
      ScrollTrigger.refresh();
      return;
    }
    Flip.from(state, {
      duration: 0.48,
      ease: "power3.out",
      stagger: 0.025,
      scale: true,
      absoluteOnLeave: true,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.36, ease: "power2.out" }),
      onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.92, duration: 0.22, ease: "power2.in" }),
      onComplete: () => {
        gsap.set(cards, { clearProps: "transform,opacity" });
        ScrollTrigger.refresh();
      }
    });
  }

  // === SECTION 01: GEAR ARCHIVE ===
  const gearFilters = $("#gear-filters");
  const gearGrid = $("#gear-grid");
  gearFilters.innerHTML = DATA.gearCategories
    .map((cat, idx) => {
      const cnt = cat === "全部" ? DATA.gear.length : DATA.gear.filter((g) => g.cat === cat).length;
      return `<button type="button" class="pill${idx === 0 ? " is-active" : ""}" data-gcat="${cat}" role="tab" aria-selected="${idx === 0}">${cat} <sup>${cnt}</sup></button>`;
    })
    .join("");

  gearGrid.innerHTML = DATA.gear
    .map(
      (g) => `
      <article class="gear-card" data-cat="${g.cat}" data-id="${g.id}" tabindex="0" role="button" aria-label="查看 ${g.name} 参数详情">
        <div class="gear-stage">
          <span class="mono-code">${g.code}</span>
          <span class="slot-badge">${g.badge}</span>
          ${ICONS[g.icon] || ICONS.camera}
        </div>
        <div class="gear-body">
          <h3>${g.name}</h3>
          <p class="gear-spec">${g.spec}</p>
          <p class="gear-note">${g.note}</p>
          <div class="gear-foot">
            <span class="detail-pill">参数详情</span>
            <span class="gear-cat-tag">${g.cat}</span>
          </div>
        </div>
      </article>`
    )
    .join("");

  const gearCards = $$(".gear-card", gearGrid);

  // Pointer spotlight tracking via gsap.quickTo
  if (!reduceMotion && matchMedia("(pointer: fine)").matches) {
    gearCards.forEach((card) => {
      const setX = gsap.quickTo(card, "--mx", { duration: 0.25, ease: "power2.out" });
      const setY = gsap.quickTo(card, "--my", { duration: 0.25, ease: "power2.out" });
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        setX(`${e.clientX - r.left}px`);
        setY(`${e.clientY - r.top}px`);
      });
    });
  }

  gearFilters.addEventListener("click", (e) => {
    const btn = e.target.closest(".pill");
    if (!btn) return;
    const cat = btn.dataset.gcat;
    $$(".pill", gearFilters).forEach((b) => {
      const active = b === btn;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", active);
    });
    runFlipFilter(gearCards, (c) => cat === "全部" || c.dataset.cat === cat);
  });

  // Gear Spec Modal
  const modal = $("#gear-modal");
  const modalPanel = $("#modal-panel");
  const modalBackdrop = $("#modal-backdrop");
  const modalClose = $("#modal-close");

  function openGearModal(id) {
    const item = DATA.gear.find((g) => g.id === id);
    if (!item) return;
    $("#modal-icon").innerHTML = ICONS[item.icon] || ICONS.camera;
    $("#modal-code").textContent = item.code;
    $("#modal-badge").textContent = item.badge;
    $("#modal-title").textContent = item.name;
    $("#modal-spec").textContent = item.spec;
    $("#modal-note").textContent = item.note;
    $("#modal-list").innerHTML = item.workflow.map((w) => `<li>${w}</li>`).join("");
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    if (!reduceMotion) {
      gsap.fromTo(modalBackdrop, { opacity: 0 }, { opacity: 1, duration: 0.24, ease: "power2.out" });
      gsap.fromTo(modalPanel, { opacity: 0, y: 20, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: "power3.out" });
    }
    modalClose.focus({ preventScroll: true });
  }

  function closeGearModal() {
    if (modal.hidden) return;
    const done = () => {
      modal.hidden = true;
      document.body.style.overflow = "";
    };
    if (reduceMotion) return done();
    gsap.to(modalBackdrop, { opacity: 0, duration: 0.2, ease: "power2.in" });
    gsap.to(modalPanel, { opacity: 0, y: 12, scale: 0.97, duration: 0.2, ease: "power2.in", onComplete: done });
  }

  gearCards.forEach((card) => {
    card.addEventListener("click", () => openGearModal(card.dataset.id));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openGearModal(card.dataset.id);
      }
    });
  });
  modalBackdrop.addEventListener("click", closeGearModal);
  modalClose.addEventListener("click", closeGearModal);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeGearModal();
  });

  // === SECTION 02: WORKS FILMSTRIP (David Guba-inspired GSAP Observer + Draggable + quickSetter Skew) ===
  const stripStage = $("#strip-stage");
  const stripTrack = $("#strip-track");
  const stripMini = $("#strip-mini");
  const stripTitle = $("#strip-title");
  const stripCat = $("#strip-cat");
  const stripSub = $("#strip-sub");
  const stripCounter = $("#strip-counter");
  const stripLink = $("#strip-link");
  const stripProgress = $("#strip-progress");
  const works = DATA.works;
  const totalWorks = works.length;

  // Triple the track for seamless looping
  const copies = 3;
  stripTrack.innerHTML = Array.from({ length: copies })
    .map((_, cIdx) =>
      works
        .map(
          (w, i) => `
          <a class="strip-card" href="${w.href}" target="_blank" rel="noopener" data-idx="${i}" ${cIdx !== 1 ? 'tabindex="-1" aria-hidden="true"' : ""}>
            <img src="${w.img}" alt="${w.title}" draggable="false">
            <div class="strip-card-label">
              <strong>${w.title}</strong>
              <span>${String(i + 1).padStart(2, "0")} · ${w.cat}</span>
            </div>
          </a>`
        )
        .join("")
    )
    .join("");

  const stripCards = $$(".strip-card", stripTrack);
  const setTrackX = gsap.quickSetter(stripTrack, "x", "px");
  const skewState = { v: 0 };
  const setSkew = (deg) => {
    stripCards.forEach((c) => gsap.set(c, { skewX: deg }));
  };

  let stepW = 508;
  let cardW = 490;
  let curPos = totalWorks; // start at middle copy index 0
  let targetPos = totalWorks;
  let activeWorkIdx = -1;
  let dragMoved = false;

  const mod = (n, m) => ((n % m) + m) % m;

  function measureStrip() {
    const first = stripCards[0];
    if (!first) return;
    cardW = first.getBoundingClientRect().width;
    stepW = cardW + 18;
    const x = innerWidth / 2 - cardW / 2 - curPos * stepW;
    setTrackX(x);
  }

  function updateStripCaption(idx) {
    if (idx === activeWorkIdx) return;
    const first = activeWorkIdx === -1;
    activeWorkIdx = idx;
    const w = works[idx];
    stripTitle.textContent = w.title;
    stripCat.textContent = w.cat;
    stripSub.textContent = w.sub;
    stripMini.src = w.img;
    stripLink.href = w.href;
    $("span", stripLink).textContent = w.action;
    stripCounter.textContent = `${String(idx + 1).padStart(2, "0")} / ${String(totalWorks).padStart(2, "0")}`;
    gsap.to(stripProgress, {
      width: `${((idx + 1) / totalWorks) * 100}%`,
      duration: reduceMotion ? 0 : 0.42,
      ease: "power3.out"
    });
    if (!first && !reduceMotion) {
      gsap.fromTo([stripTitle, stripSub], { y: 8, opacity: 0.25 }, { y: 0, opacity: 1, duration: 0.34, ease: "power3.out" });
    }
    stripCards.forEach((el) => {
      el.classList.toggle("is-active", Number(el.dataset.idx) === idx);
    });
  }

  function wrapCenter() {
    // Keep curPos/targetPos comfortably inside middle copy
    if (curPos < totalWorks * 0.5) {
      curPos += totalWorks;
      targetPos += totalWorks;
    } else if (curPos > totalWorks * 2.5 - 1) {
      curPos -= totalWorks;
      targetPos -= totalWorks;
    }
  }

  measureStrip();
  updateStripCaption(0);
  addEventListener("resize", measureStrip);

  gsap.ticker.add(() => {
    const prev = curPos;
    curPos += (targetPos - curPos) * (reduceMotion ? 1 : 0.12);
    if (Math.abs(targetPos - curPos) < 0.0005) curPos = targetPos;
    wrapCenter();
    const x = innerWidth / 2 - cardW / 2 - curPos * stepW;
    setTrackX(x);

    const vel = (curPos - prev) * 16;
    if (!reduceMotion && Math.abs(vel) > 0.02) {
      skewState.v = gsap.utils.clamp(-4.5, 4.5, -vel * 4.5);
      setSkew(skewState.v);
    } else if (Math.abs(skewState.v) > 0.01) {
      skewState.v *= 0.8;
      if (Math.abs(skewState.v) <= 0.01) skewState.v = 0;
      setSkew(skewState.v);
    }
    updateStripCaption(mod(Math.round(curPos), totalWorks));
  });

  // Real GSAP Draggable on invisible proxy element
  const dragProxy = document.createElement("div");
  let dragStartPos = 0;
  Draggable.create(dragProxy, {
    type: "x",
    trigger: stripStage,
    minimumMovement: 4,
    onPress() {
      dragStartPos = targetPos;
      dragMoved = false;
      stripStage.classList.add("is-dragging");
    },
    onDrag() {
      if (Math.abs(this.x) > 5) dragMoved = true;
      targetPos = dragStartPos - this.x / stepW;
    },
    onRelease() {
      stripStage.classList.remove("is-dragging");
      targetPos = Math.round(targetPos);
      gsap.set(dragProxy, { x: 0 });
    }
  });

  // Real GSAP Observer for horizontal trackpad wheel gestures
  Observer.create({
    target: stripStage,
    type: "wheel",
    onWheel: (self) => {
      if (Math.abs(self.deltaX) > Math.abs(self.deltaY) && Math.abs(self.deltaX) > 2) {
        targetPos += self.deltaX / (stepW * 0.9);
        gsap.killTweensOf(stripStage, "data");
        clearTimeout(stripStage._snapT);
        stripStage._snapT = setTimeout(() => { targetPos = Math.round(targetPos); }, 140);
      }
    }
  });

  stripCards.forEach((el) => {
    el.addEventListener("click", (e) => {
      if (dragMoved) {
        e.preventDefault();
        return;
      }
      const idx = Number(el.dataset.idx);
      const curIdx = mod(Math.round(targetPos), totalWorks);
      if (idx !== curIdx) {
        e.preventDefault();
        let diff = idx - curIdx;
        if (diff > totalWorks / 2) diff -= totalWorks;
        if (diff < -totalWorks / 2) diff += totalWorks;
        targetPos = Math.round(targetPos) + diff;
      }
    });
  });

  $("#strip-prev").addEventListener("click", () => { targetPos = Math.round(targetPos) - 1; });
  $("#strip-next").addEventListener("click", () => { targetPos = Math.round(targetPos) + 1; });

  // Archive Grid (GSAP Flip)
  const archiveGrid = $("#archive-grid");
  archiveGrid.innerHTML = works
    .map(
      (w) => `
      <a class="archive-card" href="${w.href}" target="_blank" rel="noopener" data-cat="${w.cat}">
        <div class="archive-thumb"><img src="${w.img}" alt="${w.title}"></div>
        <div class="archive-meta">
          <div>
            <strong>${w.title}</strong>
            <small>${w.sub}</small>
          </div>
          <span class="cat-dot">${w.cat}</span>
        </div>
      </a>`
    )
    .join("");

  const archiveCards = $$(".archive-card", archiveGrid);
  $("#work-filters").addEventListener("click", (e) => {
    const btn = e.target.closest(".pill");
    if (!btn) return;
    const cat = btn.dataset.wfilter;
    $$("#work-filters .pill").forEach((b) => b.classList.toggle("is-active", b === btn));
    runFlipFilter(archiveCards, (c) => cat === "全部" || c.dataset.cat === cat);
  });

  // === SECTION 03: LUT DEMO LAB (GSAP Draggable Split Comparator + Flip) ===
  const lutStage = $("#lut-stage");
  const lutBefore = $("#lut-before");
  const lutAfter = $("#lut-after");
  const lutTint = $("#lut-tint");
  const lutDivider = $("#lut-divider");
  const lutChipL = $("#lut-chip-l");
  const lutChipR = $("#lut-chip-r");
  const lutStills = $("#lut-stills");
  const lutFilters = $("#lut-filters");
  const lutGrid = $("#lut-grid");

  let activeLut = DATA.luts[0];
  let activeStill = DATA.lutStills[0];
  let splitPct = 52;

  function applySplit(pct) {
    splitPct = gsap.utils.clamp(4, 96, pct);
    lutStage.style.setProperty("--split", `${splitPct}%`);
    lutDivider.setAttribute("aria-valuenow", String(Math.round(splitPct)));
    const w = lutStage.clientWidth || 1;
    gsap.set(lutDivider, { x: (splitPct / 100) * w });
  }

  function applyLut(lut) {
    activeLut = lut;
    lutAfter.style.filter = lut.filter;
    lutTint.style.background = lut.tint;
    lutChipR.textContent = `${lut.name} · Rec.709`;
    $("#lut-active-code").textContent = lut.code;
    $("#lut-active-name").textContent = lut.name;
    $("#lut-active-pipe").textContent = lut.pipeline;
    $$(".lut-card", lutGrid).forEach((c) => c.classList.toggle("is-selected", c.dataset.id === lut.id));
    if (!reduceMotion) {
      gsap.fromTo(lutAfter, { opacity: 0.72 }, { opacity: 1, duration: 0.28, ease: "power2.out" });
    }
  }

  function applyStill(still) {
    activeStill = still;
    lutBefore.src = still.src;
    lutAfter.src = still.src;
    lutChipL.textContent = `LOG · ${still.srcSpace}`;
    $$(".still-btn", lutStills).forEach((b) => b.classList.toggle("is-active", b.dataset.still === still.id));
  }

  // Render still thumbnails
  lutStills.innerHTML = DATA.lutStills
    .map(
      (s, i) =>
        `<button type="button" class="still-btn${i === 0 ? " is-active" : ""}" data-still="${s.id}"><img src="${s.src}" alt=""><span>${s.label}</span></button>`
    )
    .join("");
  lutStills.addEventListener("click", (e) => {
    const btn = e.target.closest(".still-btn");
    if (!btn) return;
    const s = DATA.lutStills.find((x) => x.id === btn.dataset.still);
    if (s) applyStill(s);
  });

  // Render LUT filter pills
  lutFilters.innerHTML = DATA.lutCategories
    .map((cat, idx) => {
      const cnt = cat === "全部" ? DATA.luts.length : DATA.luts.filter((l) => l.cat === cat).length;
      return `<button type="button" class="pill${idx === 0 ? " is-active" : ""}" data-lcat="${cat}" role="tab" aria-selected="${idx === 0}">${cat} <sup>${cnt}</sup></button>`;
    })
    .join("");

  // Render LUT cards
  lutGrid.innerHTML = DATA.luts
    .map(
      (l, i) => `
      <article class="lut-card${i === 0 ? " is-selected" : ""}" data-id="${l.id}" data-cat="${l.cat}">
        <div class="lut-card-top">
          <span class="mono-code">${l.code}</span>
          <span class="lut-pipe">${l.pipeline}</span>
        </div>
        <div class="lut-swatches" aria-hidden="true">
          ${l.swatches.map((hex) => `<span style="background:${hex}"></span>`).join("")}
        </div>
        <h3>${l.name}<small>${l.en}</small></h3>
        <p>${l.note}</p>
        <div class="lut-actions">
          <button type="button" class="lut-preview-btn" data-preview="${l.id}">实时预览</button>
          <a class="lut-dl-btn" href="${l.href}" data-demo-dl="${l.name}">下载 .cube</a>
        </div>
      </article>`
    )
    .join("");

  const lutCards = $$(".lut-card", lutGrid);

  lutFilters.addEventListener("click", (e) => {
    const btn = e.target.closest(".pill");
    if (!btn) return;
    const cat = btn.dataset.lcat;
    $$(".pill", lutFilters).forEach((b) => {
      const active = b === btn;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", active);
    });
    runFlipFilter(lutCards, (c) => cat === "全部" || c.dataset.cat === cat);
  });

  lutGrid.addEventListener("click", (e) => {
    const pBtn = e.target.closest(".lut-preview-btn");
    if (pBtn) {
      const lut = DATA.luts.find((x) => x.id === pBtn.dataset.preview);
      if (lut) {
        applyLut(lut);
        showToast(`已切换预览：${lut.name}（${lut.pipeline}）`);
      }
      return;
    }
    const dl = e.target.closest(".lut-dl-btn");
    if (dl) {
      const href = dl.getAttribute("href");
      if (!href || href === "#") {
        e.preventDefault();
        showToast(`「${dl.dataset.demoDl}」为 Demo 空占位，.cube 文件待上传`);
      }
    }
  });

  // Real GSAP Draggable on LUT split comparator divider
  applyStill(activeStill);
  applyLut(activeLut);
  applySplit(52);

  Draggable.create(lutDivider, {
    type: "x",
    bounds: lutStage,
    onDrag() {
      const w = lutStage.clientWidth || 1;
      const pct = gsap.utils.clamp(4, 96, (this.x / w) * 100);
      splitPct = pct;
      lutStage.style.setProperty("--split", `${pct}%`);
      lutDivider.setAttribute("aria-valuenow", String(Math.round(pct)));
    }
  });

  lutStage.addEventListener("click", (e) => {
    if (e.target.closest("#lut-divider")) return;
    const r = lutStage.getBoundingClientRect();
    const targetPct = gsap.utils.clamp(4, 96, ((e.clientX - r.left) / r.width) * 100);
    const obj = { p: splitPct };
    gsap.to(obj, {
      p: targetPct,
      duration: reduceMotion ? 0 : 0.32,
      ease: "power3.out",
      onUpdate: () => applySplit(obj.p)
    });
  });

  lutDivider.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") applySplit(splitPct - 4);
    if (e.key === "ArrowRight") applySplit(splitPct + 4);
  });

  addEventListener("resize", () => applySplit(splitPct));
})();

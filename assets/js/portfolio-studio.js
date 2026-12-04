(() => {
  const english = document.documentElement.lang.startsWith("en");
  const label = (ar, en) => english ? en : ar;
  const count = n => new Intl.NumberFormat(english ? "en" : "ar-EG").format(n);
  const all = (root, selector) => Array.from(root.querySelectorAll(selector));
  const pressed = (button, active) => button.setAttribute("aria-pressed", String(active));

  function enableLens(root) {
    const scenes = all(root, "[data-pf-scene]");
    const picks = all(root, "[data-pf-pick]");
    const journeys = all(root, "[data-pf-journey]");
    const faces = all(root, "[data-pf-face]");
    const dialog = root.querySelector("[data-pf-dialog]");
    const viewport = dialog.querySelector("[data-pf-viewport]");
    const figures = all(viewport, "figure");
    const zoom = root.querySelector("[data-pf-zoom]");
    const size = dialog.querySelector("[data-pf-size]");
    const caption = root.querySelector("[data-pf-caption]");
    const source = root.querySelector("[data-pf-source]");
    const second = root.querySelector("[data-pf-second-source]");
    let scene = scenes[0];
    let side = "front";

    function sheets() {
      return all(scene, "[data-pf-side]").filter(sheet => side === "both" || sheet.dataset.pfSide === side);
    }
    function update() {
      const visible = sheets();
      for (const item of scenes) item.hidden = item !== scene;
      for (const journey of journeys) journey.hidden = journey.dataset.pfJourney !== scene.dataset.pfScene;
      scene.dataset.face = side;
      for (const pick of picks) pressed(pick, pick.dataset.pfPick === scene.dataset.pfScene);
      for (const sheet of all(scene, "[data-pf-side]")) {
        const button = faces.find(face => face.dataset.pfFace === sheet.dataset.pfSide);
        button.textContent = sheet.dataset.label;
        sheet.setAttribute("aria-hidden", String(!visible.includes(sheet)));
      }
      for (const face of faces) pressed(face, face.dataset.pfFace === side);
      caption.textContent = side === "both"
        ? label("واجهة الزائر بجانب لوحة الفريق. تعرض الجولة بيانات توضيحية.", "The visitor website beside the team workspace. The product tour uses demonstration data.")
        : visible[0].dataset.note;
      source.href = visible[0].dataset.url;
      source.textContent = side === "team" ? label("جولة النظام","Product tour") : label("زيارة الموقع","Visit website");
      second.hidden = visible.length < 2;
      if (!second.hidden) second.href = visible[1].dataset.url;
    }
    function fit(original) {
      viewport.dataset.original = String(original);
      pressed(size, original);
      size.textContent = original ? size.dataset.fit : size.dataset.original;
    }
    for (const pick of picks) pick.addEventListener("click", () => {
      scene = scenes.find(item => item.dataset.pfScene === pick.dataset.pfPick);
      update();
    });
    for (const face of faces) face.addEventListener("click", () => {
      side = face.dataset.pfFace;
      update();
    });
    zoom.addEventListener("click", () => {
      const visible = sheets();
      const title = dialog.querySelector("#pf-dialog-title");
      title.textContent = scene.dataset.name + " · " + visible.map(sheet => sheet.dataset.label).join(" / ");
      dialog.querySelector("[data-pf-dialog-note]").textContent = caption.textContent;
      figures.forEach((figure, i) => {
        figure.hidden = !visible[i];
        if (figure.hidden) return;
        const original = visible[i].querySelector("img");
        const large = figure.querySelector("img");
        large.src = original.currentSrc || original.src;
        large.alt = original.alt;
        figure.querySelector("figcaption").textContent = visible[i].dataset.label;
      });
      const proof = dialog.querySelector("[data-pf-proof]");
      proof.href = source.href;
      proof.textContent = source.textContent;
      const extra = dialog.querySelector("[data-pf-second-proof]");
      extra.hidden = second.hidden;
      if (!extra.hidden) extra.href = second.href;
      fit(false);
      dialog.showModal();
    });
    size.addEventListener("click", () => fit(viewport.dataset.original !== "true"));
    dialog.querySelector("[data-pf-close]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => zoom.focus({preventScroll: true}));
    if (typeof dialog.showModal !== "function") zoom.hidden = true;
    update();
    root.dataset.pfReady = "";
  }

  function normalized(value) {
    return value.normalize("NFKC").toLowerCase().replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, "")
      .replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
  }
  function enableArchive(root) {
    const find = selector => root.querySelector(selector);
    const cases = all(root, "[data-pf-case]");
    const records = all(root, "[data-pf-record]");
    const filters = all(root, "[data-pf-filter]");
    const query = find("[data-pf-case-search]");
    const search = find("[data-pf-search]");
    const type = find("[data-pf-type]");
    const sector = find("[data-pf-sector]");
    const more = find("[data-pf-more]");
    const prev = find("[data-pf-prev]");
    const next = find("[data-pf-next]");
    const reset = find("[data-pf-reset]");
    const recordsList = find("[data-pf-records]");
    const lookup = new Map([...cases, ...records].map(el => [el, normalized(el.textContent)]));
    const pageSize = 12;
    let active = "all", expanded = false, page = 0;

    function matches(el, value) {
      return value.split(" ").filter(Boolean).every(term => lookup.get(el).includes(term));
    }
    function showCases() {
      const text = normalized(query.value);
      const narrowed = Boolean(text) || active !== "all";
      let shown = 0;
      for (const item of cases) {
        const visible = (active === "all" || item.dataset.pfCase.split(" ").includes(active)) && matches(item, text)
          && (narrowed || expanded || item.dataset.featured === "true");
        item.hidden = !visible;
        if (visible) shown++;
      }
      for (const filter of filters) pressed(filter, filter.dataset.pfFilter === active);
      find(".pf-cases").dataset.filtered = String(narrowed);
      find("[data-pf-case-count]").textContent = shown ? label("المعروض ", "Showing ") + count(shown) + label(" من ", " of ") + count(cases.length)
        : label("لم تظهر حالة بهذه المواصفات. جرّب البحث في فهرس الأعمال.", "No matching case studies. Try the work directory below.");
      more.hidden = narrowed;
      more.textContent = expanded ? label("عودة إلى المختارات","Back to featured studies") : label("عرض جميع الحالات","Show all case studies");
      more.setAttribute("aria-expanded", String(expanded));
    }
    function showRecords() {
      const text = normalized(search.value);
      const filtered = records.filter(item => (!type.value || item.dataset.pfRecord.split(" ").includes(type.value))
        && (!sector.value || item.dataset.sector === sector.value) && matches(item, text));
      find("[data-pf-ads-directory]").hidden = type.value !== "ads";
      const pages = Math.ceil(filtered.length / pageSize);
      page = Math.min(Math.max(0, pages - 1), Math.max(0, page));
      const visible = new Set(filtered.slice(page * pageSize, (page + 1) * pageSize));
      for (const item of records) item.hidden = !visible.has(item);
      find("[data-pf-total]").textContent = filtered.length
        ? label("أعمال مطابقة ", "Matching entries ") + count(filtered.length) + label(" من ", " of ") + count(records.length)
        : type.value === "ads" ? label("تُعرض أعمال الإعلانات مجمعة حسب نطاق العمل.", "Advertising work is grouped by delivery type.")
        : label("لا توجد نتائج. جرّب اسمًا آخر أو امسح الفلاتر.", "No entries match. Try another name or clear the filters.");
      find(".pf-pager").hidden = pages < 2;
      find("[data-pf-page]").textContent = pages ? label("صفحة ", "Page ") + count(page + 1) + label(" من ", " of ") + count(pages) : "";
      prev.disabled = page === 0;
      next.disabled = page >= pages - 1;
      reset.hidden = !(text || type.value || sector.value);
    }
    function clearDirectory() {
      search.value = ""; type.value = ""; sector.value = ""; page = 0;
    }
    for (const filter of filters) filter.addEventListener("click", () => {
      active = filter.dataset.pfFilter; expanded = false; showCases();
    });
    query.addEventListener("input", showCases);
    more.addEventListener("click", () => { expanded = !expanded; showCases(); });
    find("[data-pf-cross-search]").addEventListener("click", () => {
      clearDirectory(); search.value = query.value; type.value = active === "all" ? "" : active;
      showRecords(); search.focus({preventScroll: true});
    });
    for (const control of [search, type, sector]) control.addEventListener(control === search ? "input" : "change", () => {
      page = 0; showRecords();
    });
    function changePage(direction) {
      page += direction; showRecords(); recordsList.focus();
    }
    prev.addEventListener("click", () => changePage(-1));
    next.addEventListener("click", () => changePage(1));
    reset.addEventListener("click", () => { clearDirectory(); showRecords(); search.focus(); });
    function revealHash() {
      const target = document.getElementById(location.hash.slice(1));
      if (!target || !root.contains(target)) return;
      if (target.matches("[data-pf-case]") && target.hidden) {
        active = "all"; expanded = true; query.value = ""; showCases();
      } else if (target.matches("[data-pf-record]") && target.hidden) {
        clearDirectory(); page = Math.floor(records.indexOf(target) / pageSize); showRecords();
      }
      const detail = target.closest("details");
      if (detail) detail.open = true;
      target.scrollIntoView({block: "start", behavior: "instant"});
    }
    window.addEventListener("hashchange", revealHash);
    root.addEventListener("click", event => {
      const same = event.target.closest("a[href^='#']");
      if (same && location.hash === same.hash) requestAnimationFrame(revealHash);
    });
    showCases(); showRecords(); root.dataset.pfReady = "";
    if (location.hash) requestAnimationFrame(revealHash);
  }
  const lens = document.querySelector("[data-pf-lens]");
  const archive = document.querySelector("[data-pf-archive]");
  if (lens) enableLens(lens);
  if (archive) enableArchive(archive);
})();

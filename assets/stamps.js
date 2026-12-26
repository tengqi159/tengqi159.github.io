// The eight illustrations double as a stamp book. Only the stamp names stay in this tab.
(() => {
  const names = {
    sky: "Skywriting", summit: "Mountain trail", time: "Time travel", book: "Tiny reader",
    pick: "Cat’s pick", mail: "Air mail", orbit: "One orbit", pixels: "Pixel cat"
  };
  const scenes = [...document.querySelectorAll("[data-keepsake]")];
  const open = document.getElementById("stamp-open");
  const book = document.getElementById("stamp-book");
  const notice = document.getElementById("stamp-notice");
  const grid = book.querySelector(".stamp-grid");
  for (const button of document.querySelectorAll(".service-reader, .cap-toss")) {
    button.addEventListener("click", () => {
      button.setAttribute("aria-pressed", button.getAttribute("aria-pressed") !== "true");
    });
  }

  const collected = new Set();
  try {
    const saved = sessionStorage.getItem("qt-stamps")?.split(",") || [];
    for (const key of saved) if (Object.hasOwn(names, key)) collected.add(key);
  } catch { /* Storage is optional, including for local file previews. */ }

  let dismiss;
  const tally = () => collected.size + " / " + scenes.length;
  const complete = () => collected.size === scenes.length;
  function updateCount() {
    open.querySelector("span").textContent = collected.size ? "Stamp book · " + tally() : "Stamp book";
  }
  function hideNotice() {
    clearTimeout(dismiss);
    notice.hidden = true;
  }

  function showBook() {
    hideNotice();
    grid.replaceChildren();
    for (const scene of scenes) {
      const key = scene.dataset.keepsake;
      const found = collected.has(key);
      const stamp = document.createElement("button");
      stamp.type = "button";
      stamp.classList.toggle("found", found);
      stamp.setAttribute("aria-label", names[key] + (found ? ", collected. Revisit" : ". Find this illustration"));
      // Reuse the exact artwork to make each clue recognizable in either theme.
      const art = scene.hidden ? scene.querySelector("svg")
        : [...scene.querySelectorAll("svg")].find(svg => svg.getClientRects().length && !svg.matches(".atlas-route"));
      if (art) {
        const copy = art.cloneNode(true);
        copy.classList.remove("is-playing");
        stamp.append(copy);
      }
      stamp.append(names[key]);
      stamp.addEventListener("click", () => {
        book.close();
        // A query with no results hides the reading cat.
        if (key === "pick" && scene.hidden) document.getElementById("archive-show-all").click();
        scene.focus({preventScroll: true});
        scene.scrollIntoView({block: "center"});
      });
      grid.append(stamp);
    }
    book.querySelector(".stamp-hint").textContent = complete()
      ? "Eight stamps, one flight home. Thanks for visiting!"
      : `${tally()} stamps. Choose a clue, then tap the illustration. Collect all eight for a postcard from Zhengzhou.`;
    book.querySelector(".postcard-wrap").hidden = !complete();
    if (complete()) book.querySelector("img").src = document.getElementById("postcard-save").href;
    book.showModal();
  }

  for (const scene of scenes) {
    scene.addEventListener("click", () => {
      const key = scene.dataset.keepsake;
      if (collected.has(key)) return;
      collected.add(key);
      try { sessionStorage.setItem("qt-stamps", [...collected].join(",")); } catch { /* In-memory only. */ }
      updateCount();
      notice.querySelector("span").textContent = complete() ? "8 / 8 · Open your postcard" : `${names[key]} · Stamp ${tally()}`;
      notice.hidden = false;
      clearTimeout(dismiss);
      dismiss = setTimeout(() => {
        if (!notice.matches(":focus-visible") && !(matchMedia("(hover: hover)").matches && notice.matches(":hover"))) hideNotice();
      }, complete() ? 6100 : 3100);
    });
  }
  notice.addEventListener("click", showBook);
  notice.addEventListener("blur", hideNotice);
  notice.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !notice.matches(":focus-visible")) hideNotice(); });
  open.addEventListener("click", showBook);
  book.querySelector(".stamp-title button").addEventListener("click", () => book.close());
  book.addEventListener("click", e => {
    if (e.target !== book) return;
    const rect = book.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) book.close();
  });
  open.hidden = false;
  updateCount();
})();

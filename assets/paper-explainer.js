/* Original figures remain available; explanations require a full-manuscript content review. */
(() => {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const all = () => window.paperStories || [];
  const normalized = title => String(title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const find = pub => all().find(s => s.id === pub.storyId || (pub.link && (s.link === pub.link || (s.aliases || []).includes(pub.link))) || normalized(s.title) === normalized(pub.title));
  const hasFigure = story => !!story?.figure?.src;
  const walkthroughFigure = story => story?.walkthroughFigure || story?.figure;
  const shownFigure = (story, presentation = "abstract") => presentation === "animation" ? walkthroughFigure(story) : story.figure;
  const hasReviewedContent = story => story?.contentReview?.status === "verified" && story.contentReview.basis === "full-manuscript";
  const regionGroup = region => Array.isArray(region) ? region : [region];
  const validRegion = r => r &&
    [r.x, r.y, r.width, r.height].every(Number.isFinite) && r.x >= 0 && r.y >= 0 && r.width > 0 && r.height > 0 && r.x + r.width <= 1.001 && r.y + r.height <= 1.001;
  const hasAnimation = story => hasReviewedContent(story) && hasFigure(story) && !!walkthroughFigure(story)?.src && Array.isArray(story.steps) && story.steps.length >= 2 && story.steps.length <= 6 && Array.isArray(walkthroughFigure(story).regions) && walkthroughFigure(story).regions.length === story.steps.length && story.steps.every(s => s && typeof s.label === "string" && s.label.trim() && typeof s.description === "string" && s.description.trim()) && walkthroughFigure(story).regions.every(g => regionGroup(g).length && regionGroup(g).every(validRegion));
  const icon = name => `<svg class="paper-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${{
    abstract: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m5 16 5-5 4 4 3-3 4 4"/><circle cx="16" cy="9" r="1"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4Z"/>',
    new: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/>',
    accepted: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    poster: '<path d="M6 3h9l3 3v15H6Z"/><path d="M14 3v5h4M9 12h6M9 16h6"/>'
  }[name]}</svg>`;
  // Pure HTML for both archive previews and the zoomable dialog. No substitute diagram is generated.
  function figureMarkup(story, {thumbnail = false, active = -1, zoom = 1, presentation = "abstract"} = {}) {
    if (!hasFigure(story)) return "";
    const figure = shownFigure(story, thumbnail ? "abstract" : presentation);
    const src = thumbnail ? figure.src.replace("/paper-figures/", "/paper-figures/thumbs/") : figure.src;
    const dimensions = Number.isFinite(figure.width) && Number.isFinite(figure.height) ? ` width="${figure.width}" height="${figure.height}"` : "";
    const regions = !thumbnail && presentation === "animation" && hasAnimation(story) ? figure.regions.flatMap((g, i) => regionGroup(g).map(r => `<span class="pe-region" data-pe-region="${i}" aria-hidden="true"${i === active ? "" : " hidden"} style="left:${r.x * 100}%;top:${r.y * 100}%;width:${r.width * 100}%;height:${r.height * 100}%"></span>`)).join("") : "";
    return `<span class="pe-image-stage${thumbnail ? " pe-image-thumbnail" : ""}" style="width:${thumbnail ? 100 : zoom * 100}%"><img class="pe-original-image" src="${esc(src)}" alt="${esc(figure.alt || `${story.shortName}: original paper framework`)}"${dimensions} loading="${thumbnail ? "lazy" : "eager"}" decoding="async">${regions}</span>`;
  }
  function buttons(pub, cls = "") {
    const story = find(pub); if (!hasFigure(story)) return "";
    return `<button class="paper-link pe-open ${cls}" type="button" data-story="${esc(story.id)}" data-mode="abstract" aria-label="View paper framework for ${esc(story.shortName)}">${icon("abstract")}Paper framework</button>` + (hasAnimation(story) ? `<button class="paper-link paper-link-motion pe-open ${cls}" type="button" data-story="${esc(story.id)}" data-mode="animation" aria-label="Open method walkthrough for ${esc(story.shortName)}">${icon("play")}Method walkthrough</button>` : "");
  }
  function renderNewsCards() {
    const root = document.getElementById("news-papers"); if (!root) return;
    const highlights = {
      mirage: "MIRAGE learns how strongly each node should agree across two views of a graph.",
      psdnet: "PSDNet uses recent motion to interpret a short sensor window and checks learned movement sequences when the prediction is uncertain."
    };
    root.innerHTML = (window.siteData.publications || []).filter(p => p.status === "accepted").map(pub => {
      const story = find(pub);
      return `<article class="news-paper paper-row">
        ${hasFigure(story) ? `<figure class="publication-preview-wrap news-paper-figure"><button class="publication-preview" type="button" data-story="${esc(story.id)}" data-mode="abstract" aria-label="View paper framework for ${esc(story.shortName)}"><span class="publication-preview-topline"><span>Original paper figure</span><span class="publication-preview-open">Enlarge ↗</span></span>${figureMarkup(story, {thumbnail:true})}</button></figure>` : ""}
        <div class="publication-copy">
          <div class="news-paper-top"><span class="news-new-badge">${icon("new")}New</span><span class="accepted-badge">${icon("accepted")}Accepted · NeurIPS ${pub.year}</span><span class="news-paper-format">${icon("poster")}Poster · Forthcoming</span></div>
          <h3>${esc(pub.title)}</h3><p class="paper-authors">${esc(pub.authors)}</p>
          ${hasReviewedContent(story) ? `<p class="publication-summary news-paper-summary">${esc(highlights[story.id] || story.problem)}</p>` : ""}
          <div class="paper-links">${buttons(pub)}</div>
        </div>
      </article>`;
    }).join("");
  }
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const phaseLabels = {
    training: "Training", inference: "Inference", attention: "Attention", convolution: "Convolution",
    "model-design-and-training": "Model & training", "conversion-after-training": "After training"
  };
  // A missing step denotes the overview. The numbered steps in shared URLs start at 1.
  let dialog, viewport, current, opener, timer, step = 0, zoom = 1;
  const byId = id => document.getElementById("pe-" + id);
  const paperHash = (story, number) => "#paper/" + story.id + (number ? "/" + number : "");

  function resolveLink(hash) {
    const match = /^#paper\/([a-z0-9-]+)(?:\/([1-9]\d*))?$/.exec(hash);
    if (!match) return;
    const story = all().find(item => item.id === match[1]);
    const number = Number(match[2] || 0);
    if (!hasFigure(story) || (number && (!hasAnimation(story) || number > story.steps.length))) return;
    return {story, number};
  }

  // Fit the union of all highlighted branches, including disjoint regions in parallel modules.
  function focusedRegion(regions, width, height, imageWidth, imageHeight) {
    const group = regionGroup(regions);
    const left = Math.min(...group.map(r => r.x));
    const right = Math.max(...group.map(r => r.x + r.width));
    const top = Math.min(...group.map(r => r.y));
    const bottom = Math.max(...group.map(r => r.y + r.height));
    const scale = Math.min(.94 * width / ((right - left) * imageWidth), .94 * height / ((bottom - top) * imageHeight));
    return {x: (left + right) / 2, y: (top + bottom) / 2, scale: Math.max(1, Math.min(4, scale))};
  }

  function setZoom(next) {
    const stage = viewport.firstElementChild;
    const figure = step ? walkthroughFigure(current) : current.figure;
    const height = parseFloat(getComputedStyle(viewport).maxHeight);
    const width = viewport.clientWidth;
    const fitWidth = Math.min(width, height * figure.width / figure.height);
    const fitHeight = fitWidth * figure.height / figure.width;
    let x = .5, y = .5;
    if (next === "focus") {
      const region = focusedRegion(figure.regions[step - 1], width, height, fitWidth, fitHeight);
      x = region.x;
      y = region.y;
      zoom = region.scale;
    } else {
      // Manual zoom follows the part of the figure the reader has panned to.
      if (stage.clientWidth > width) x = (viewport.scrollLeft + width / 2) / stage.clientWidth;
      if (stage.clientHeight > viewport.clientHeight) y = (viewport.scrollTop + viewport.clientHeight / 2) / stage.clientHeight;
      zoom = Math.max(1, Math.min(4, next));
    }
    stage.style.width = fitWidth * zoom + "px";
    viewport.scrollLeft = x * stage.clientWidth - viewport.clientWidth / 2;
    viewport.scrollTop = y * stage.clientHeight - viewport.clientHeight / 2;
    byId("zoom-level").textContent = Math.round(zoom * 100) + "%";
    byId("zoom-out").disabled = zoom === 1;
    byId("zoom-in").disabled = zoom === 4;
  }

  function setPlaying(play) {
    clearInterval(timer);
    timer = play ? setInterval(() => {
      if (step === current.steps.length) setPlaying(false);
      else showStep(step + 1);
    }, 12000) : undefined;
    dialog.classList.toggle("is-playing", play);
    byId("play").textContent = play ? "Pause" : "Play";
    byId("play").setAttribute("aria-pressed", String(play));
    byId("play").disabled = !!reduced?.matches;
    byId("motion-note").hidden = !step || !reduced?.matches;
    byId("caption").setAttribute("aria-live", play ? "off" : "polite");
  }

  function showStep(number) {
    step = number;
    const mode = step ? "animation" : "abstract";
    const hash = paperHash(current, step);
    if (location.hash !== hash) history.replaceState(history.state, "", hash);
    byId("copy").dataset.copy = new URL(hash, document.querySelector('link[rel="canonical"]').href).href;
    if (dialog.dataset.mode !== mode) {
      dialog.dataset.mode = mode;
      viewport.innerHTML = figureMarkup(current, {presentation: mode});
      byId("playback").hidden = !step;
      byId("zoom-focus").hidden = !step;
      byId("motion-note").hidden = !step || !reduced?.matches;
      dialog.querySelectorAll("[data-pe-mode]").forEach(button => {
        button.setAttribute("aria-pressed", String(button.dataset.peMode === mode));
      });
    }
    dialog.querySelectorAll("[data-pe-region]").forEach(el => {
      el.hidden = Number(el.dataset.peRegion) !== step - 1;
    });
    dialog.querySelectorAll("[data-pe-step]").forEach((button, index) => {
      button.setAttribute("aria-pressed", String(index === step - 1));
    });
    if (step) {
      const item = current.steps[step - 1];
      const phase = phaseLabels[item.phase];
      byId("progress").textContent = "Figure " + walkthroughFigure(current).sourceFigureNumber +
        " · Step " + step + " of " + current.steps.length + (phase ? " · " + phase : "");
      byId("heading").textContent = item.label;
      byId("description").textContent = item.description;
    } else {
      byId("progress").textContent = current.figure.label || "Original paper figure";
      byId("heading").textContent = "";
      byId("description").textContent = hasReviewedContent(current) ? current.summary : "";
    }
    setZoom(step && viewport.clientWidth <= 640 ? "focus" : 1);
  }

  function open(story, number) {
    current = story;
    const reviewed = hasReviewedContent(story);
    const guided = hasAnimation(story);
    byId("title").textContent = story.shortName;
    byId("publication").textContent = story.title;
    byId("subtitle").textContent = story.presentationLabel || "Original paper framework";
    byId("context").hidden = !reviewed;
    byId("problem").textContent = reviewed ? story.problem : "";
    byId("takeaway").textContent = reviewed ? story.takeaway : "";
    byId("note").hidden = !guided || !story.walkthroughNote;
    byId("note").textContent = guided ? story.walkthroughNote || "" : "";
    dialog.querySelector('[data-pe-mode="animation"]').hidden = !guided;
    byId("steps").innerHTML = guided ? story.steps.map((item, index) =>
      `<button type="button" data-pe-step="${index}" aria-label="Step ${index+1}, ${esc(item.label)}"><span>${index+1}</span><strong>${esc(item.label)}</strong></button>`
    ).join("") : "";
    const source = byId("source");
    const accepted = story.publicationStatus === "accepted" || window.siteData.publications.some(p => p.storyId === story.id && p.status === "accepted");
    const sourceUrl = accepted ? "" : story.figure.sourceUrl || story.evidenceUrl || story.link;
    source.hidden = !sourceUrl;
    if (sourceUrl) source.href = sourceUrl;
    else source.removeAttribute("href");

    if (!dialog.open) dialog.showModal();
    document.body.classList.add("pe-modal-open");
    delete dialog.dataset.mode;
    setPlaying(false);
    showStep(number);
    dialog.scrollTop = 0;
    byId("close").focus({preventScroll: true});
  }

  function followLink(event) {
    const link = resolveLink(location.hash);
    if (link) {
      if (!history.state?.paperOverlay) opener = null;
      open(link.story, link.number);
    }
    else {
      if (dialog.open) dialog.close();
      // Back can jump to an older paper fragment even after reading further down.
      if (event?.oldURL.includes("#paper/") && opener?.button.isConnected && location.hash === opener.hash) {
        window.scrollTo({ top: opener.y, behavior: "instant" });
      }
    }
  }

  function downloadFigure() {
    const figure = step ? walkthroughFigure(current) : current.figure;
    const link = document.createElement("a");
    link.href = figure.src;
    link.download = current.id + (step ? "-paper-method." : "-paper-framework.") + figure.src.split("?")[0].split(".").pop();
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  window.paperExplainer = {find, buttons, figureMarkup, hasFigure, hasReviewedContent, hasAnimation, renderNewsCards, resolveLink, focusedRegion};
  document.addEventListener("DOMContentLoaded", () => {
    dialog = document.getElementById("paper-dialog");
    if (!dialog) return;
    viewport = byId("figure");
    renderNewsCards();
    // With scripting off these links still go to the static bibliography.
    for (const link of document.querySelectorAll('.direction-papers a')) {
      link.href = "#paper/" + link.hash.slice("#paper-".length) + "/1";
    }
    document.addEventListener("click", event => {
      const button = event.target.closest('[data-story], a[href^="#paper/"]');
      if (!button) return;
      if (button.hash && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
      const link = resolveLink(button.hash || "#paper/" + button.dataset.story + (button.dataset.mode === "animation" ? "/1" : ""));
      if (!link) return;
      event.preventDefault();
      opener = { button, hash: location.hash, y: window.scrollY };
      // One history entry per dialog. Changing steps never makes Back retrace a presentation.
      history.pushState({paperOverlay: true}, "", paperHash(link.story, link.number));
      open(link.story, link.number);
    });
    dialog.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) {
        if (event.target !== dialog) return;
        const r = dialog.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
        return;
      }
      if (button.id === "pe-play") {
        if (!timer && step === current.steps.length) showStep(1);
        setPlaying(!timer);
        return;
      }
      if (timer) setPlaying(false);
      if (button.dataset.peMode) showStep(button.dataset.peMode === "animation" ? 1 : 0);
      if (button.hasAttribute("data-pe-step")) showStep(Number(button.dataset.peStep) + 1);
      if (button.id === "pe-restart") showStep(1);
      if (button.id === "pe-zoom-in") setZoom(zoom + .5);
      if (button.id === "pe-zoom-out") setZoom(zoom - .5);
      if (button.id === "pe-zoom-fit") setZoom(1);
      if (button.id === "pe-zoom-focus") setZoom("focus");
      if (button.id === "pe-download") downloadFigure();
      if (button.id === "pe-close") dialog.close();
    });
    dialog.addEventListener("close", () => {
      setPlaying(false);
      document.body.classList.remove("pe-modal-open");
      if (opener?.button.isConnected) opener.button.focus({preventScroll: true});
      if (location.hash !== paperHash(current, step)) return; // Back already left the dialog.
      if (history.state?.paperOverlay) history.back();
      else {
        // The archive handles the paper- anchor and reveals non-selected papers on demand.
        window.addEventListener("hashchange", () => {
          const mode = step ? "animation" : "abstract";
          const triggers = document.querySelectorAll('#paper-' + current.id + ' [data-mode="' + mode + '"]');
          const trigger = [...triggers].find(button => button.getClientRects().length);
          (trigger || document.getElementById("publication-search"))?.focus({preventScroll: true});
        }, {once: true});
        location.replace("#paper-" + current.id);
      }
    });
    window.addEventListener("hashchange", followLink);
    window.addEventListener("resize", () => {
      if (dialog.open) setZoom(step && viewport.clientWidth <= 640 ? "focus" : zoom);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden && timer) setPlaying(false); });
    reduced?.addEventListener("change", () => { if (dialog.open) setPlaying(false); });
    followLink();
  });
})();

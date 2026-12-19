/* Original procedural studies, inspired by React Bits Threads and Magic UI
   Animated Beam. These are generative illustrations, not measured results.
   One visibility-aware clock serves all canvases; no library or GPU required. */
(() => {
  "use strict";
  // Coordinates follow the three WebP originals. Only the moving details are redrawn.
  function drawCat(ctx, image, scene, t) {
    const phase = t * 2 * Math.PI / 7.2;
    ctx.drawImage(image, 0, 0);
    ctx.save();
    ctx.fillStyle = "#fff";
    ctx.lineCap = "round";
    if (scene === "reading") {
      // The tail curls from a fixed point behind the book.
      ctx.fillRect(65, 32, 59, 115);
      const swing = 15 * Math.sin(phase * 2) + 4 * Math.sin(phase * 3);
      const tip = 92 + swing, height = 49 + swing * .34;
      ctx.fillStyle = "#1c282a";
      ctx.beginPath();
      ctx.moveTo(101, 148);
      ctx.bezierCurveTo(76, 108, 126 + swing * .6, 71, tip - 4, height + 9);
      ctx.bezierCurveTo(tip - 16, height + 4, tip - 11, height - 12, tip + 3, height - 10);
      ctx.bezierCurveTo(158 + swing * .6, 59, 90, 108, 129, 147);
      ctx.fill();
      const blink = 1 - Math.min(...[1.1, 4.3, 4.68].map(at => Math.abs(t - at))) / .16;
      if (blink > 0) {
        ctx.strokeStyle = "#9a8357";
        ctx.lineWidth = 2;
        for (const [x, y, angle] of [[203, 89, .35], [251, 88, -.35]]) {
          ctx.beginPath();
          ctx.ellipse(x, y - 9 + 9 * blink, 14, 11, angle, 0, 2 * Math.PI);
          ctx.fill();
          if (blink > .72) {
            ctx.beginPath();
            ctx.moveTo(x - 9, y);
            ctx.quadraticCurveTo(x, y + 6, x + 8, y);
            ctx.stroke();
          }
        }
      }
    } else if (scene === "mountains" && document.documentElement.dataset.theme === "dark") {
      // The three guiding stars in “One Mountain After Another”.
      ctx.fillRect(290, 7, 48, 48);
      ctx.fillStyle = "#efbd68";
      ctx.beginPath();
      ctx.arc(314, 37, 24, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(325, 28, 21, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = "#f4ca7b";
      for (const [x, y, size] of [[251, 45, 10], [366, 22, 8], [416, 50, 12]]) {
        const r = size + 2 * Math.sin(phase * 2 + x);
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x + 1, y - 1, x + r * .8, y);
        ctx.quadraticCurveTo(x + 1, y + 1, x, y + r);
        ctx.quadraticCurveTo(x - 1, y + 1, x - r * .8, y);
        ctx.quadraticCurveTo(x - 1, y - 1, x, y - r);
        ctx.fill();
      }
    } else if (scene === "mountains") {
      // Sunrise and two swallows above the ridge.
      ctx.fillRect(290, 7, 48, 48);
      ctx.drawImage(image, 290, 7, 48, 48, 290, 20 + 13 * Math.cos(phase), 48, 48);
      ctx.strokeStyle = "#264648";
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = Math.min(1, t, 7.2 - t);
      for (const offset of [0, 31]) {
        const x = 232 + 24 * t + offset;
        const y = 74 + offset * .28 - 3.4 * t + 2.7 * Math.sin(phase * 2 + offset);
        const lift = 4 + 5 * Math.sin(phase * 8 + offset / 9);
        ctx.beginPath();
        ctx.moveTo(x - 10, y - lift);
        ctx.quadraticCurveTo(x - 4, y - 5, x, y);
        ctx.quadraticCurveTo(x + 4, y - 5, x + 10, y - lift);
        ctx.stroke();
      }
    } else if (scene === "flight") {
      // The paper plane leaves the paw, banks, glides and flies out of frame.
      ctx.fillRect(274, 7, 110, 125);
      ctx.fillRect(279, 132, 26, 67);
      ctx.fillRect(266, 178, 16, 24);
      const progress = Math.min(1, t / 2.8);
      const p = 1 - (1 - progress) ** 2;
      const exit = Math.max(0, t - 6.2) ** 2;
      const lift = 5 * Math.sin(phase * 3) * p;
      const trailX = u => 289 + 39 * u + 25 * Math.sin(u * Math.PI * 2);
      ctx.globalAlpha = Math.min(1, t * 4, 1 - exit);
      ctx.strokeStyle = "#25393a";
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 10]);
      ctx.lineDashOffset = -t * 12;
      ctx.beginPath();
      ctx.moveTo(274, 145);
      for (let u = 0; u < p; u += .02) ctx.lineTo(trailX(u), 140 - u * 96);
      ctx.stroke();
      ctx.translate(trailX(p) + exit * 13, 140 - p * 96 + lift - exit * 8);
      ctx.rotate(.28 * (Math.cos(p * Math.PI * 2) - 1) + .06 * Math.sin(phase * 3));
      const scale = .24 + .76 * p;
      ctx.scale(scale, scale);
      ctx.drawImage(image, 277, 8, 105, 70, -51, -36, 105, 70);
    }
    ctx.restore();
  }

  function init() {
    const hero = document.querySelector(".hero");
    const panel = document.getElementById("signal-study");
    const heroCanvas = document.getElementById("signal-canvas");
    const studyCanvas = document.getElementById("study-canvas");
    if (!hero || !panel || !heroCanvas || !studyCanvas) return;
    const heroCtx = heroCanvas.getContext("2d");
    const studyCtx = studyCanvas.getContext("2d");
    if (!heroCtx || !studyCtx) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const mobile = matchMedia("(max-width: 820px)");
    const studies = [
      ["Wearable sensing", "What if we see only part of an action?", "PSDNet combines the current sensor window with recent motion and checks the sequence of phases when the prediction is uncertain."],
      ["Efficient networks", "From many branches to one.", "RepHAR trains several convolutional branches, then merges them into a single path for inference."],
      ["Time series", "Which signals deserve attention?", "DanHAR learns weights for feature channels and for moments in time. Both help the classifier interpret a sensor window."],
      ["Nonlinear dynamics", "Learning the motion behind a trajectory.", "A multistep neural model learns how a system changes from observations. The curve illustrates the Lorenz system."],
      ["Graph learning", "How much agreement is useful?", "MIRAGE learns a separate alignment target for each node. The two views illustrate how local connections can change."]
    ];
    let lastInput = performance.now();
    let mode = 0, paused = false, frame = 0, last = 0, elapsed = 18, colors;
    const pointer = { x: .6, y: .5 };
    const surfaces = [
      { canvas: heroCanvas, ctx: heroCtx, host: hero, visible: false, width: 0, height: 0 },
      { canvas: studyCanvas, ctx: studyCtx, host: panel, visible: false, width: 0, height: 0 }
    ];
    const spots = Array.from(document.querySelectorAll("img[data-scene]"), image => ({
      host: image.parentElement, image, visible: false, start: 0
    }));
    const observed = [...surfaces, ...spots];
    panel.hidden = false;
    document.querySelector(".research-explorer").classList.add("is-interactive");
    const heroToggle = document.createElement("button");
    heroToggle.type = "button";
    heroToggle.className = "hero-motion";
    hero.append(heroToggle);
    const motionButtons = [heroToggle, document.getElementById("study-motion")];

    function size(surface) {
      const rect = surface.canvas.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      surface.width = rect.width;
      surface.height = rect.height;
      surface.canvas.width = Math.round(rect.width * dpr);
      surface.canvas.height = Math.round(rect.height * dpr);
      surface.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function line(ctx, points, color, alpha = 1, width = 1) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    function dot(ctx, x, y, radius, color, alpha = 1) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    function text(ctx, label, x, y, color = colors["ink-2"]) {
      ctx.fillStyle = color;
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillText(label, x, y);
    }

    function drawHero(t) {
      const { ctx, width:w, height:h } = surfaces[0];
      ctx.clearRect(0,0,w,h);
      const count = mobile.matches ? 22 : 44;
      for (let j = 0; j < count; j++) {
        const points = [];
        for (let step = 0; step <= 110; step++) {
          const u = step / 110;
          const y = h * .52 + Math.sin(u * 5.6 - t * .13) * h * .12 +
            (j - count / 2) * (mobile.matches ? 5 : 5.8) * Math.cos(u * 3.6 + t * .055) +
            Math.sin(u * 9 + j * .05 + t * .2) * 13 + (pointer.y - .5) * 16 * Math.sin(u * Math.PI);
          points.push([u * w, y]);
        }
        const wash = ctx.createLinearGradient(0,0,w,0);
        wash.addColorStop(0, "transparent");
        wash.addColorStop(.24, "transparent");
        wash.addColorStop(.64, j % 6 === 0 ? colors.gold : colors.teal);
        wash.addColorStop(1, "transparent");
        line(ctx, points, wash, j % 6 === 0 ? .55 : .24, .8);
        if (j % 7 === 0) {
          const start = Math.floor(((t * .055 + j / count) % 1) * 98);
          line(ctx, points.slice(start, start + 9), colors.gold, .26, 1.2);
        }
      }
    }

    // Lorenz system, integrated once using a small fixed time step.
    const trajectory = [];
    let x = .1, y = 0, z = 0;
    for (let i = 0; i < 4200; i++) {
      const dt = .005;
      const dx = 10 * (y-x), dy = x * (28-z) - y, dz = x*y - (8/3)*z;
      x += dx*dt; y += dy*dt; z += dz*dt;
      if (i > 350) trajectory.push([x,y,z]);
    }

    function drawStudy(t) {
      const {ctx, width:w, height:h} = surfaces[1];
      ctx.clearRect(0,0,w,h);
      for (let x = 24; x < w-15; x += 24) for (let y = 25; y < h-12; y += 24) dot(ctx,x,y,.65,colors.teal,.16);
      if (mode === 0) {
        for (let channel = 0; channel < 5; channel++) {
          const baseline = 56 + channel * (h-104)/4;
          const points = [];
          for (let i = 0; i <= 150; i++) {
            const u = i/150;
            const envelope = .2 + .8*Math.pow(Math.sin(u*Math.PI),2);
            const value = Math.sin(u*22-t*1.1+channel*.85)*.7 + Math.sin(u*45+t*.8+channel)*.3;
            points.push([52+u*(w-78), baseline + value * 16 * envelope]);
          }
          text(ctx, `0${channel+1}`, 20, baseline+3);
          line(ctx,points,channel===2?colors.gold:colors.teal,channel===2?.95:.55,channel===2?1.6:1);
          const at = Math.floor(((t*.11+channel*.07)%1)*150);
          const [x,y] = points[at];
          dot(ctx,x,y,6,colors["paper-elev"],.7);
          dot(ctx,x,y,2.8,channel===2?colors.gold:colors.teal);
        }
        const sx = 52 + ((t*.07)%1)*(w-78);
        line(ctx,[[sx,32],[sx,h-27]],colors.gold,.35);
      } else if (mode === 1) {
        const sizes = [5,4,3,2];
        const layers = sizes.map((n,l) => Array.from({length:n},(_,i)=>[w*(.14+l*.24), h*.5+(i-(n-1)/2)*39]));
        layers.slice(0,-1).forEach((nodes,l) => nodes.forEach((from,i) => layers[l+1].forEach((to,j) => {
          line(ctx,[from,to],colors.teal,.14);
          if ((i+j)%2) return;
          const u = (t*.3+l*.24+i*.13+j*.19)%1;
          const v = Math.max(0,u-.13);
          line(ctx,[[from[0]+(to[0]-from[0])*v,from[1]+(to[1]-from[1])*v],[from[0]+(to[0]-from[0])*u,from[1]+(to[1]-from[1])*u]],colors.gold,.8,1.7);
        })));
        layers.forEach((nodes,l)=>nodes.forEach(([x,y],i)=>{
          dot(ctx,x,y,8,colors["paper-elev"]);
          dot(ctx,x,y,5,l===3?colors.gold:colors.teal,.6+.3*Math.sin(t*2-l+i));
          dot(ctx,x,y,2,colors["paper-elev"]);
        }));
        ["INPUT", "LOCAL", "COMPACT", "OUTPUT"].forEach((label,i)=>text(ctx,label,w*(.14+i*.24)-17,h-22));
      } else if (mode === 2) {
        const cols = 15, rows = 7, gap = 4;
        const cell = Math.min((w-80)/cols, (h-100)/rows);
        const left = (w-cols*cell)/2, top = (h-rows*cell)/2;
        const focus = (Math.sin(t*.6)+1)*6.5;
        for (let row=0;row<rows;row++) for(let col=0;col<cols;col++) {
          const weight = Math.exp(-Math.pow(col-focus,2)/6)*(.4+.6*Math.pow(Math.sin(row*.9+col*.4),2));
          ctx.globalAlpha = .08 + weight*.9;
          ctx.fillStyle = weight>.4?colors.gold:colors.teal;
          ctx.fillRect(left+col*cell,top+row*cell,cell-gap,cell-gap);
        }
        ctx.globalAlpha=1;
        text(ctx,"CHANNEL",left,top-16);
        text(ctx,"TIME →",left+cols*cell-45,top+rows*cell+22);
        line(ctx,[[left+focus*cell,top-5],[left+focus*cell,top+rows*cell]],colors.gold,.7,1);
      } else if (mode === 3) {
        const rotation = Math.sin(t*.12)*.42;
        const scale = Math.min(w/53,h/53);
        const projected = trajectory.map(([x,y,z])=>[w*.5+(x*Math.cos(rotation)+y*Math.sin(rotation))*scale,h*.87-z*scale*.81]);
        line(ctx,projected,colors.teal,.38,.7);
        const at = Math.floor((t*.1%1)*(projected.length-150));
        line(ctx,projected.slice(at,at+150),colors.gold,.95,1.4);
        const [px,py]=projected[at+149];
        dot(ctx,px,py,3,colors.gold);
        text(ctx,"LORENZ / σ 10 · ρ 28 · β 8/3",22,h-17);
      } else {
        // Corresponding nodes occupy the same relative position in each view.
        const nodes = [[-.13,.05],[-.07,-.25],[.08,-.2],[.14,.02],[.05,.25],[-.08,.18],[0,0]];
        const views = [.25,.75].map(cx => nodes.map(([u,v]) => [(cx+u)*w,(.47+v)*h]));
        const active = [1,3,5][Math.floor(t / 2) % 3];
        line(ctx,views.map(points => points[active]),colors.gold,.55,1.4);
        views.forEach((points,view) => {
          for (const [i,j] of [[0,1],[1,2],[2,3],[3,4],[4,5],[0,5],[6,0],[6,2],[6,4],...(view ? [[6,5]] : [[6,1],[6,3]])]) {
            line(ctx,[points[i],points[j]],colors.teal,.4,1.2);
          }
          points.forEach(([x,y],i) => {
            if (active === i) dot(ctx,x,y,10+2*Math.sin(t*3),colors.gold,.2);
            dot(ctx,x,y,5,colors["paper-elev"]);
            dot(ctx,x,y,4,active === i ? colors.gold : colors.teal);
          });
          text(ctx,view ? "VIEW B" : "VIEW A",w*(.25+.5*view)-18,h-15);
        });
      }
    }
    function render() {
      // WebKit can fire DOMContentLoaded before the theme stylesheet is ready.
      if (!colors) {
        const style = getComputedStyle(document.documentElement);
        const palette = Object.fromEntries(["teal", "gold", "ink-2", "line-soft", "paper-elev"]
          .map(key => [key, style.getPropertyValue(`--${key}`).trim()]));
        if (!palette.gold) return;
        colors = palette;
      }
      if (surfaces[0].visible) drawHero(elapsed);
      if (surfaces[1].visible) drawStudy(elapsed);
      for (const spot of spots) {
        const { image } = spot;
        if (!spot.visible || !image.naturalWidth) continue;
        if ((paused || reduced.matches) && image.dataset.scene !== "mountains") continue;
        if (!spot.ctx) {
          const canvas = document.createElement("canvas");
          canvas.className = image.className;
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          canvas.setAttribute("aria-hidden", "true");
          spot.ctx = canvas.getContext("2d");
          image.replaceWith(canvas);
          spot.start = elapsed;
        }
        drawCat(spot.ctx, image, image.dataset.scene, (elapsed - spot.start) % 7.2);
      }
    }
    function shouldRun() { return !paused && !reduced.matches && !document.hidden && performance.now() - lastInput < 20000 && observed.some(s=>s.visible); }
    function loop(now) {
      frame = 0;
      if (!shouldRun()) { last = 0; return; }
      if (!last || now-last >= 1000/30) {
        elapsed += last ? Math.min((now-last)/1000,.07) : 0;
        last = now;
        render();
      }
      frame = requestAnimationFrame(loop);
    }
    function wake() {
      lastInput = performance.now();
      if (!frame && shouldRun()) frame = requestAnimationFrame(loop);
    }
    for (const event of ["pointermove", "pointerdown", "scroll", "keydown"]) {
      window.addEventListener(event, wake, {passive:true});
    }
    function sync() {
      const stopped=String(paused || reduced.matches);
      if(document.documentElement.dataset.motionPaused!==stopped) {
        document.documentElement.dataset.motionPaused=stopped;
        document.dispatchEvent(new CustomEvent("qt-motionchange"));
      }
      motionButtons.forEach(button=>{
        button.textContent = reduced.matches ? "Motion reduced" : paused ? "Resume motion" : "Pause motion";
        button.setAttribute("aria-pressed",String(paused || reduced.matches));
        button.setAttribute("aria-label",reduced.matches ? "Ambient motion disabled by system preference" : paused ? "Resume ambient motion" : "Pause ambient motion");
        button.disabled = reduced.matches;
      });
      if (frame) cancelAnimationFrame(frame);
      frame = 0; last = 0;
      render();
      wake();
    }
    motionButtons.forEach(button=>button.addEventListener("click",()=>{paused=!paused;sync();}));

    function animateStudyChange() {
      if (paused || reduced.matches || document.hidden || !Element.prototype.animate) return;
      panel.querySelectorAll(".study-viewport, .study-caption").forEach((element, index) => {
        element.animate([
          {opacity: .28, translate: "0 7px"},
          {opacity: 1, translate: "0 0"}
        ], {duration: 460, delay: index * 45, easing: "cubic-bezier(.16,1,.3,1)"});
      });
    }

    const rows = Array.from(document.querySelectorAll(".direction-row"));
    const linkedStudy = () => rows.findIndex(row => "#" + row.id === location.hash);
    panel.tabIndex = -1;
    const buttons = rows.map((row, index) => {
      const heading = row.querySelector("h3");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "direction-trigger";
      button.textContent = heading.textContent;
      button.setAttribute("aria-controls", panel.id);
      heading.replaceChildren(button);
      button.addEventListener("click", () => {
        if (linkedStudy() !== -1) history.replaceState(history.state, "", "#" + row.id);
        selectStudy(index, mobile.matches);
      });
      return button;
    });

    function selectStudy(index, navigate) {
      const changed = mode !== index;
      mode = index;
      rows.forEach((row, i) => {
        row.classList.toggle("is-active", i === index);
        buttons[i].setAttribute("aria-pressed", String(i === index));
      });
      document.getElementById("study-index").textContent = `0${index + 1} / 0${rows.length}`;
      ["study-eyebrow", "study-title", "study-description"].forEach((id, i) => {
        document.getElementById(id).textContent = studies[index][i];
      });
      if (changed) {
        drawStudy(elapsed);
        animateStudyChange();
      }
      if (!navigate) return;
      // On narrow screens the illustration sits above the whole list.
      (mobile.matches ? panel : buttons[index]).focus({preventScroll: true});
      (mobile.matches ? panel : rows[index]).scrollIntoView({
        behavior: reduced.matches || paused ? "instant" : "smooth",
        block: mobile.matches ? "start" : "center"
      });
    }

    function followStudyLink() {
      const index = linkedStudy();
      if (index !== -1) selectStudy(index, true);
    }
    for (const link of document.querySelectorAll(".keyword-row a")) {
      link.addEventListener("click", event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, "", link.hash);
        followStudyLink();
      });
    }
    window.addEventListener("hashchange", event => {
      // Closing a paper restores focus to its own launch link.
      if (!new URL(event.oldURL).hash.startsWith("#paper/")) followStudyLink();
    });
    if (fine.matches) {
      hero.addEventListener("pointermove",event=>{
        if (reduced.matches || paused) return;
        const rect=hero.getBoundingClientRect();
        pointer.x=(event.clientX-rect.left)/rect.width;
        pointer.y=(event.clientY-rect.top)/rect.height;
      },{passive:true});
    }
    surfaces.forEach(size);
    // A lazy-loaded night sky also needs its first frame when motion is off.
    for (const { image } of spots) image.addEventListener("load", render, { once: true });
    const initialStudy = linkedStudy();
    selectStudy(Math.max(0, initialStudy), false);
    if (initialStudy !== -1) window.addEventListener("load", followStudyLink, {once: true});
    if ("ResizeObserver" in window) {
      const resize=new ResizeObserver(()=>{surfaces.forEach(size);render();});
      surfaces.forEach(s=>resize.observe(s.canvas));
    } else window.addEventListener("resize",()=>{surfaces.forEach(size);render();});
    if ("IntersectionObserver" in window) {
      const observer=new IntersectionObserver(entries=>{
        entries.forEach(entry=>{observed.find(s=>s.host===entry.target).visible=entry.isIntersecting;});
        sync();
      },{threshold:0});
      observed.forEach(s=>observer.observe(s.host));
    } else {observed.forEach(s=>s.visible=true);sync();}
    document.addEventListener("visibilitychange",sync);
    reduced.addEventListener("change",sync);
    document.addEventListener("qt-themechange",()=>{colors=null;render();});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init);
  else init();
})();

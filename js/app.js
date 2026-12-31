(function () {
  "use strict";
  const P = window.Planner;
  const $ = (id) => document.getElementById(id);
  const form = $("form");
  const owned = {}, prices = {};
  const WHEN = { 1: "Do first", 2: "Do next", 3: "Worth adding" };
  let current;

  const fields = Object.keys(P.DEFAULTS);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const money = (n) => "Rs " + Math.round(n).toLocaleString("en-PK");
  const letter = (i) => String.fromCharCode(65 + i);
  const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");

  function setDefaults() {
    for (const f of fields) {
      if (typeof P.DEFAULTS[f] === "boolean") $(f).checked = P.DEFAULTS[f];
      else $(f).value = P.DEFAULTS[f];
    }
  }
  function read() {
    const out = {};
    for (const f of fields) out[f] = $(f).type === "checkbox" ? $(f).checked : $(f).value;
    return out;
  }

  function drawing(plan) {
    const h = plan.home, FH = 84, L = 190, R = 530, W = 720;
    const levels = h.home === "house" ? h.floors : 3;
    const mine = h.home === "house" ? null : { ground: 0, middle: 1, top: 2 }[h.home];
    const topY = 62, groundY = topY + levels * FH, H = groundY + 34;
    const key = {};
    plan.items.forEach((it, i) => { key[it.id] = letter(i); });
    const marks = [], p = [];
    const mark = (id, x, y) => { if (key[id]) marks.push([key[id], x, y]); };
    const floorY = (n) => groundY - n * FH;            // floor line of level n
    p.push(`<rect x="0" y="${groundY}" width="${W}" height="${H - groundY}" fill="#0d1520"/>`);
    p.push(`<circle cx="650" cy="40" r="15" fill="#e9edf4" opacity=".85"/>`);
    for (let n = 0; n < levels; n++) {
      const y = floorY(n + 1), live = mine === null || mine === n;
      p.push(`<rect x="${L}" y="${y}" width="${R - L}" height="${FH}" fill="${live ? "#f6e3b8" : "#33415c"}" stroke="#0d1520" stroke-width="4"/>`);
      if (!live) { p.push(`<text x="360" y="${y + 48}" fill="#c3cddd" font-size="15" text-anchor="middle">Another home</text>`); continue; }
      p.push(`<line x1="390" y1="${y}" x2="390" y2="${y + FH}" stroke="#0d1520" stroke-width="2"/>`);
      // stairs
      if (h.home === "house" && (n < levels - 1 || h.roof === "private")) {
        let d = `M300 ${y + FH - 2}`;
        for (let s = 0; s < 6; s++) d += ` v-13 h13`;
        p.push(`<path d="${d}" fill="none" stroke="#8a7440" stroke-width="3"/>`);
      }
      // windows on the front wall
      if (n > 0 || mine !== null) p.push(`<rect x="${L - 4}" y="${y + 24}" width="8" height="34" fill="#9cc0ff"/>`);
      p.push(`<rect x="${R - 4}" y="${y + 20}" width="8" height="28" fill="#9cc0ff"/>`);
      mark("smoke", 455, y + 18);
      mark("co", 418, y + 18);
      mark("extinguisher", 418, y + FH - 18);
      if (n === 0 || live && mine !== null) {
        p.push(`<rect x="${L - 5}" y="${y + FH - 50}" width="10" height="48" fill="#7a4a21"/>`);
        mark("lock", L + 22, y + FH - 24); mark("strike", L + 49, y + FH - 24);
        mark("viewer", L - 24, y + FH - 40);
        mark("contact", L + 22, y + FH - 52);
        mark("motion", 268, y + 18); mark("siren", 300, y + 18);
        mark("gas", 508, h.fuel === "lpg" ? y + FH - 18 : y + 18);
        mark("glasslock", R + 20, y + FH - 18);
        mark("winlock", R + 20, y + 34);
        mark("safe", 458, y + FH - 18);
        mark("keys", L - 24, y + FH - 14);
      }
    }
    if (h.roof === "private") {
      p.push(`<path d="M340 ${topY}v-40h62v40z" fill="#c9b27a" stroke="#0d1520" stroke-width="3"/><rect x="${398}" y="${topY - 32}" width="8" height="30" fill="#7a4a21"/>`);
      mark("camera", 424, topY - 28); mark("light", 451, topY - 28); mark("lock", 371, topY - 18);
    }
    if (h.frontSpace) {
      p.push(`<path d="M70 ${groundY}v-34M40 ${groundY}v-34M40 ${groundY - 30}h30M40 ${groundY - 16}h30" stroke="#a9b4c6" stroke-width="3" fill="none"/>`);
      mark("camera", L - 24, floorY(1) + 6); mark("light", L - 51, floorY(1) + 6);
    }
    if (h.rearSpace) {
      p.push(`<path d="M680 ${groundY}v-44" stroke="#a9b4c6" stroke-width="6"/>`);
      mark("camera", R + 24, floorY(1) + 4); mark("light", R + 51, floorY(1) + 4);
    }
    if (!h.frontSpace) mark("light", L - 51, floorY(mine || 0) - 40);
    const labels = `<text x="${h.frontSpace ? 88 : 30}" y="${groundY + 22}" fill="#c3cddd" font-size="14">Front</text><text x="${R + 60}" y="${groundY + 22}" fill="#c3cddd" font-size="14">Rear</text>`;
    const dots = marks.map(([k, x, y]) => `<circle cx="${x}" cy="${y}" r="12" fill="#f2b84b" stroke="#0d1520" stroke-width="1.5"/><text x="${x}" y="${y + 4.5}" font-size="13" font-weight="700" text-anchor="middle" fill="#0d1520">${k}</text>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Side view of the home with lettered markers for each item" font-family="inherit">${p.join("")}${labels}${dots}</svg>`;
  }

  function renderGroups(plan) {
    const names = [...new Set(plan.items.map((i) => i.group))];
    $("groups").innerHTML = names.map((g) => `<h2>${esc(g)}</h2><div class="scroll"><table>
      <thead><tr><th>Key</th><th>What and where</th><th class="num">Need</th><th>When</th><th class="num">Have</th><th class="num">Price each (Rs)</th></tr></thead><tbody>${
      plan.items.map((it, i) => it.group !== g ? "" : `<tr>
        <td><span class="key">${letter(i)}</span></td>
        <td class="item"><strong>${esc(it.name)}</strong><span>${esc(it.where)}.</span><span class="why">${esc(it.why)}</span></td>
        <td class="num">${it.qty}</td><td class="first">${WHEN[it.priority]}</td>
        <td class="num have"><input type="number" min="0" max="99" inputmode="numeric" data-own="${it.id}" value="${owned[it.id] || ""}" placeholder="0" aria-label="How many you have: ${esc(it.name)}"></td>
        <td class="num cost"><input class="price" type="number" min="0" inputmode="numeric" data-price="${it.id}" value="${prices[it.id] || ""}" aria-label="Price each in rupees: ${esc(it.name)}"></td></tr>`).join("")
      }</tbody></table></div>`).join("");
  }

  function budgetText() {
    const b = P.budget(current.items, owned, prices);
    if (!b.toBuy) return ["Nothing left to buy", "You already have everything on this list."];
    if (!b.total) return [plural(b.toBuy, "piece") + " to buy", "Type local prices into the list to see a total. No prices are assumed."];
    return [money(b.total), plural(b.toBuy, "piece") + " to buy." + (b.unpriced ? " " + plural(b.unpriced, "item") + " on the list still without a price." : "") + " Fitting costs are not included."];
  }
  function storageText() {
    const s = current.storage, h = current.home;
    if (!current.cameras) return ["None needed", "This plan has no outdoor cameras to record."];
    const use = s.tb.toFixed(1) + " TB for " + plural(h.retentionDays, "day") + " from " + plural(current.cameras, "camera") + ".";
    return s.disk ? [s.disk + " TB disk", "Recording needs about " + use] : ["More than one disk", "Recording needs about " + use + " Keep fewer days or lower the quality to fit a single disk."];
  }
  function backupText() {
    const b = current.backup, hrs = current.home.outageHours;
    if (!hrs) return ["Not planned", "Enter the hours of power cut you want to cover."];
    const load = current.cameras ? "cameras, recorder and router" : "internet router";
    return ["12 V, " + b.leadAcidAh + " Ah", "Lead-acid battery, or " + b.lithiumAh + " Ah lithium, to run the " + load + " (about " + b.watts + " W) for " + plural(hrs, "hour") + ". Choose the next size up."];
  }
  const card = ([big, small]) => `<b>${esc(big)}</b>${esc(small)}`;

  function summary() {
    const first = current.items.filter((i) => i.priority === 1);
    return `${current.items.length} kinds of item for this home. Start with the ${first.length} marked "Do first", mostly locks and fire safety. Cameras come after them.`;
  }

  function update() {
    current = P.plan(read());
    const type = current.home.home;
    document.querySelectorAll("[data-only]").forEach((el) => { el.hidden = !el.dataset.only.split(" ").includes(type); });
    const priv = $("roof").querySelector('[value="private"]');
    priv.disabled = type === "ground" || type === "middle";
    if (priv.disabled && $("roof").value === "private") $("roof").value = "shared";
    $("summary").textContent = summary();
    $("drawing").innerHTML = drawing(current);
    renderGroups(current);
    $("storage").innerHTML = card(storageText());
    $("backup").innerHTML = card(backupText());
    $("budget").innerHTML = card(budgetText());
  }

  function asText() {
    const lines = ["TOWNHOUSE SECURITY PLAN", ""];
    let group = "";
    for (const it of current.items) {
      if (it.group !== group) { group = it.group; lines.push(group.toUpperCase()); }
      const have = Math.min(it.qty, owned[it.id] || 0);
      lines.push(`- ${it.name}: ${it.qty}${have ? ` (have ${have})` : ""}. ${it.where}. ${WHEN[it.priority]}.`);
    }
    lines.push("", "Camera storage: " + storageText().join(". "), "Backup power: " + backupText().join(". "), "Budget: " + budgetText().join(". "));
    return lines.join("\n");
  }

  form.addEventListener("input", update);
  form.addEventListener("change", (e) => {
    // Show the value actually used when someone types a number outside the range.
    if (e.target.type === "number") e.target.value = current.home[e.target.name];
  });
  form.addEventListener("reset", (e) => { e.preventDefault(); setDefaults(); update(); });
  form.addEventListener("submit", (e) => e.preventDefault());
  $("groups").addEventListener("input", (e) => {
    const { own, price } = e.target.dataset;
    if (own) owned[own] = Math.max(0, Math.floor(Number(e.target.value) || 0));
    if (price) prices[price] = Math.max(0, Number(e.target.value) || 0);
    $("budget").innerHTML = card(budgetText());
  });
  $("print").addEventListener("click", () => window.print());
  $("copy").addEventListener("click", async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(asText()); } catch (err) { ok = false; }
    $("copy").textContent = ok ? "Copied" : "Copy blocked, use Print";
    setTimeout(() => { $("copy").textContent = "Copy as text"; }, 2000);
  });

  setDefaults();
  update();
})();

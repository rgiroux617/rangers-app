/* ============================================================
   EARTHBORNE RANGERS — SHARED CARD RENDER ENGINE
   ------------------------------------------------------------
   Loaded by BOTH card_builder.html and index.html via
   <script src="card_render.js"></script>. This is the single
   source of truth for how a card object turns into HTML, so the
   two tools can never drift out of sync with each other again —
   there is only one copy of this code to edit.

   Card object -> renderCard(c) -> HTML string, dispatched by
   c.cardType to one of:
     renderPathCard()      path / weather / anything unrecognized
     renderLocationCard()  location
     renderMissionCard()   mission
   ============================================================ */

/* ============================================================
   ICON MANIFEST — one place to control filenames.
   Missing file = solid colored square in the preview.
   Terrain icons are optional: if a terrain has no file listed
   (or the file is missing), the circle shows the terrain's
   first letters instead.
   ============================================================ */
const ICONS = {
  progress:    "ER_Icons/progress.svg",
  harm:        "ER_Icons/harm.svg",
  conflict:    "ER_Icons/conflict.svg",
  connection:  "ER_Icons/connection.svg",
  exploration: "ER_Icons/exploration.svg",
  reason:      "ER_Icons/reason.svg",
  sun:         "ER_Icons/sun.svg",
  mountain:    "ER_Icons/mountain.svg",
  crest:       "ER_Icons/crest.svg",
  ranger:      "ER_Icons/ranger.svg",
  book:        "ER_Icons/book.svg",
  then:        "ER_Icons/then.svg",
  /* Mission material-tracking bubbles (Card Anatomy: mission subjects).
     One shared diamond file, stamped once per filled material slot.
     Drop your SVG at this path — or tell me the real filename and
     this is a one-line change. */
  material:    "ER_Icons/material.svg"
};

/* Terrain/set icons — keys match the dropdown, values are the
   exact filenames you gave me. */
const TERRAIN_ICONS = {
  woods:          "ER_Icons/woods.svg",
  grasslands:     "ER_Icons/grasslands.svg",
  lakeshore:      "ER_Icons/lakeshore.svg",
  mountainterrain:"ER_Icons/mountainterrain.svg",
  "old-growth":   "ER_Icons/old-growth.svg",
  ravine:         "ER_Icons/ravine.svg",
  river:          "ER_Icons/river.svg",
  swamp:          "ER_Icons/swamp.svg",
  pivotal:        "ER_Icons/pivotal.svg",
  valley_set:     "ER_Icons/valley_set.svg"
};

const TERRAIN_COLORS = {
  woods: "#2f7d3b", grasslands: "#7a9a2e", lakeshore: "#2e7d8f",
  mountainterrain: "#6b6f76", "old-growth": "#1e5b33", ravine: "#7a5230",
  river: "#3a6ea8", swamp: "#5c6b3c",
  pivotal: "#6a3d7c", valley_set: "#a97b0e"
};

/* ============================================================
   CARD TYPES — the top-level sort, independent of Deck/Set.
   Each key drives both the builder's dropdown AND which
   renderXCard() function renderCard() dispatches to below.
   ============================================================ */
const CARD_TYPES = {
  path:     "Path",
  location: "Location",
  mission:  "Mission",
  weather:  "Weather"
};

/* ============================================================
   DECK TABLE — path card sets only. Each deck has a fixed size;
   the footer line is generated as "LABEL - N OF SIZE". Locations
   and Missions are NOT path decks (you don't shuffle them into a
   path deck), so they are NOT in this table — see LOCATION_SET
   and MISSION_SET below instead.
   ============================================================ */
const DECKS = {
  /* label + deck size (drives the "LABEL - N OF SIZE" footer) + badge icon.
     Terrain decks reference their own terrain icon; location/new decks (and
     General, which has no terrain symbol) fall back to "pivotal" until they
     get custom art. Each icon value is a key in TERRAIN_ICONS.
     loc:true marks pivotal-location decks — these lead their deck grid with
     the landscape Location card and get a Cards button on the Valley map. */
  "branch":            { label: "Branch",            size: 5,  icon: "pivotal", loc: true },
  "fractured-wall":    { label: "Fractured Wall",    size: 3,  icon: "pivotal", loc: true },
  "general":           { label: "General",           size: 15, icon: "pivotal" },
  "grassland":         { label: "Grassland",         size: 12, icon: "grasslands" },
  "lakeshore":         { label: "Lakeshore",         size: 12, icon: "lakeshore" },
  "lone-tree-station": { label: "Lone Tree Station", size: 5,  icon: "pivotal", loc: true },
  "marsh-of-rebirth":  { label: "Marsh of Rebirth",  size: 2,  icon: "pivotal", loc: true },
  "meadow":            { label: "Meadow",            size: 4,  icon: "pivotal", loc: true },
  "mountain-pass":     { label: "Mountain Pass",     size: 12, icon: "mountainterrain" },
  "northern-outpost":  { label: "Northern Outpost",  size: 3,  icon: "pivotal", loc: true },
  "old-growth":        { label: "Old-Growth",        size: 12, icon: "old-growth" },
  "ravine":            { label: "Ravine",            size: 12, icon: "ravine" },
  "river":             { label: "River",             size: 12, icon: "river" },
  "spire":             { label: "Spire",             size: 6,  icon: "pivotal", loc: true },
  "swamp":             { label: "Swamp",             size: 12, icon: "swamp" },
  "tumbledown":        { label: "Tumbledown",        size: 3,  icon: "pivotal", loc: true },
  "valley":            { label: "Valley",            size: 14, icon: "valley_set" },
  "white-sky":         { label: "White Sky",         size: 4,  icon: "pivotal", loc: true },
  "woods":             { label: "Woods",             size: 12, icon: "woods" }
};

/* Locations and Missions are each their own fixed-size physical set
   (per the rulebook's component list: 37 Location Cards, 17 Mission
   Cards), so their footer just needs a card number — no deck picker. */
const LOCATION_SET = { label: "Locations", size: 37 };
const MISSION_SET  = { label: "Missions",  size: 17 };

/* ---------- shared helpers (same as test builder) ---------- */
function iconHTML(name) {
  const src = ICONS[name];
  if (!src) return "<span>[" + name + "?]</span>";
  return '<span class="icon" style="-webkit-mask-image:url(\'' + src +
         '\');mask-image:url(\'' + src + '\')" title="' + name + '"></span>';
}

function escapeHTML(raw) {
  return String(raw == null ? "" : raw).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* Like escapeHTML but also escapes double-quotes, so a string is safe to
   drop inside a double-quoted HTML attribute (used for the narrative
   excerpts we stash on the book icon as data-* attributes). */
function escapeAttr(raw) {
  return escapeHTML(raw).replace(/"/g, "&quot;");
}

function renderText(raw) {
  return escapeHTML(raw).replace(/\{(\w+)\}/g, function (_, name) {
    return iconHTML(name);   /* {then} now draws then.svg like any other icon */
  });
}

/* Renders one Mission content block by type. Returns "" for a block with
   nothing in it yet, so an in-progress block just doesn't show up in the
   preview (same "blank = hidden" convention as everywhere else). */
function renderMissionBlock(b) {
  if (!b) return "";
  switch (b.type) {
    case "flavor":
      if (!b.text) return "";
      return '<p class="rules-block mission-flavor">' + renderText(b.text) + '</p>';
    case "note":
      if (!b.text) return "";
      return '<p class="rules-block mission-note">' + renderText(b.text) + '</p>';
    case "instructions":
      if (!b.text) return "";
      return '<div class="mission-instructions">' + renderText(b.text) + '</div>';
    case "artwork":
      if (!b.src) return "";
      return '<div class="mission-artwork"><img src="' + escapeHTML(b.src) + '" alt=""></div>';
    case "response": {
      if (!b.text && !b.label) return "";
      let inner = "";
      if (b.icon) inner += iconHTML(b.icon) + " ";
      if (b.label) inner += '<span class="resp-label">' + escapeHTML(b.label) + ':</span> ';
      inner += renderText(b.text);
      return '<p class="rules-block mission-response">' + inner + '</p>';
    }
    case "border":
      return '<div class="mission-border"></div>';
    case "test":
      if (!b.verb && !b.effect) return "";
      return '<p class="rules-block test-line">' + renderTest(b) + '</p>';
    default:
      return "";
  }
}

function renderTest(t) {
  /* Opening cluster — aspect, "+", approach icon, colon —
     renders 20% larger than the body text */
  let html = '<span class="test-prefix">';
  html += '<span class="aspect ' + t.aspect + '">' + t.aspect + '</span>';
  html += ' + ' + iconHTML(t.approach) + ':';
  html += '</span> ';
  html += '<span class="verb">' + renderText(t.verb) + '</span> ';
  html += '<span class="difficulty">[' + t.difficulty + ']</span> ';
  if (t.flavor) html += '<span class="flavor">' + renderText(t.flavor) + '</span> ';
  html += renderText(t.effect);
  if (t.fail) html += ' <span class="fail">' + renderText(t.fail) + '</span>';
  return html;
}

/* Shared "Clear" line — sits just above the challenge bands. Used by
   any template that has a clear condition. */
function clearLineHTML(c) {
  if (!c.clear) return "";
  return '<div class="clear-line"><span class="clear-label">Clear</span> ' + renderText(c.clear) + '</div>';
}

/* Shared book-reference marker: gold book icon with the narrative entry
   number beneath it (later these will link to narrative excerpts).
   Templates decide where it sits; CSS scopes handle per-template position. */
function bookRefHTML(c) {
  if (c.bookRef === "" || c.bookRef == null) return "";

  /* Gather the up-to-three narrative excerpts. If at least one is filled,
     the icon becomes an interactive "button": we add the .has-narrative
     class (which the popup's click handler looks for) and stash each
     excerpt in a data-narr-N attribute for the modal to read on click. */
  var narr = [c.narrative1, c.narrative2, c.narrative3].map(function (s) {
    return (s == null) ? "" : String(s).trim();
  });
  var hasNarr = narr.some(function (s) { return s !== ""; });

  var attrs = ' class="book-ref' + (hasNarr ? ' has-narrative' : '') + '"';
  attrs += ' title="Narrative reference ' + escapeAttr(String(c.bookRef)) +
           (hasNarr ? ' \u2014 click to read' : '') + '"';
  if (hasNarr) {
    attrs += ' role="button" tabindex="0"';
    attrs += ' data-book-ref="' + escapeAttr(String(c.bookRef)) + '"';
    narr.forEach(function (s, i) {
      if (s) attrs += ' data-narr-' + (i + 1) + '="' + escapeAttr(s) + '"';
    });
  }

  return '<div' + attrs + '>' +
         '<img src="' + ICONS.book + '" alt="book">' +
         '<div class="num">' + escapeHTML(String(c.bookRef)) + '</div></div>';
}

/* Shared challenge bands (sun / mountain / crest). Used by any
   template whose card type can carry challenge effects. */
function challengeBandsHTML(c) {
  let html = "";
  const bands = [
    { key: "sun", cls: "sun" },
    { key: "mountain", cls: "mountain" },
    { key: "crest", cls: "crest" }
  ];
  bands.forEach(function (b) {
    const txt = (c.challenge || {})[b.key];
    if (!txt) return;
    html += '<div class="challenge-band ' + b.cls + '">';
    html += '<img class="badge-img" src="' + ICONS[b.key] + '" alt="' + b.key + '">';
    html += '<div class="band-text">' + renderText(txt) + '</div>';
    html += '</div>';
  });
  return html;
}

/* Shared deck-footer line. deckLine is the pre-built "LABEL - N OF
   SIZE" string (or blank); artist is optional (Location/Mission only,
   for now — Path cards don't pass one, so nothing changes for them). */
function footerHTML(deckLine, copyright, artist) {
  if (!deckLine && !copyright && !artist) return "";
  let html = '<div class="card-footer">';
  /* Always three spans, even if artist is blank — Location's footer is a
     3-column grid; dropping this span when empty made grid auto-placement
     shove deck-text/copyright into columns 1-2 instead of 2-3. An empty
     span is harmless in Path's flex footer, which doesn't use artist. */
  html += '<span class="deck-artist">' + escapeHTML(artist || "") + '</span>';
  html += '<span class="deck-text">' + escapeHTML(deckLine || "") + '</span>';
  html += '<span class="deck-copyright">' + escapeHTML(copyright || "") + '</span>';
  html += '</div>';
  return html;
}

/* ============================================================
   renderCard(card) — dispatches to the right template by type.
   This is THE function both the builder and the viewer call.
   ============================================================ */
function renderCard(c) {
  const type = (c && c.cardType) || "path";
  if (type === "location") return renderLocationCard(c);
  if (type === "mission")  return renderMissionCard(c);
  return renderPathCard(c);   /* path, weather (not yet built), and anything unrecognized */
}

/* ============================================================
   renderPathCard(card) — Being / Feature template.
   This is the ORIGINAL renderCard() body, unchanged, just
   renamed. Existing cards render byte-for-byte the same as
   before this refactor.
   ============================================================ */
function renderPathCard(c) {
  let html = "";

  /* ----- terrain badge + placement arrow (card-anchored,
     positioned to nest into the art template's notch) ----- */
  /* Terrain badge is driven by the selected deck/set (all "pivotal" for now;
     set DECKS[key].icon to a real terrain key per deck later). */
  const badgeDeck = (c.deck && c.deck.set) ? DECKS[c.deck.set] : null;
  const badgeIcon = badgeDeck ? (badgeDeck.icon || "pivotal") : "";
  if (badgeIcon) {
    const tSrc = TERRAIN_ICONS[badgeIcon];
    html += '<div class="terrain-badge" title="' + escapeHTML(badgeDeck.label || badgeIcon) + '">';
    if (tSrc) {
      html += '<img src="' + tSrc + '" alt="">';
    } else {
      const tColor = TERRAIN_COLORS[badgeIcon] || "#2f7d3b";
      html += '<div class="terrain-circle" style="background:' + tColor + '">' +
              '<span class="terrain-letter">' +
              escapeHTML(badgeIcon.slice(0, 2).toUpperCase()) +
              '</span></div>';
    }
    html += '</div>';
  }
  if (c.placement) {
    const dir = (c.placement === "on_the_way") ? "up" : "down";
    html += '<div class="placement-arrow ' + dir + '" title="' +
            escapeHTML(c.placement) + '"></div>';
  }

  /* ----- header band: name, keywords, presence ----- */
  html += '<div class="card-header">';
  html += '<div class="card-title">';
  html += '<div class="name">' + escapeHTML(c.name || "Untitled") + '</div>';
  if (c.keywords1) {
    html += '<div class="keywords">' + escapeHTML(c.keywords1) + '</div>';
  }
  html += '</div>';
  /* book marker sits between the title and the presence square (flex order) */
  html += bookRefHTML(c);
  if (c.presence !== "" && c.presence !== null && !isNaN(c.presence)) {
    html += '<div class="stat-square presence" title="Presence"><span>' + c.presence + '</span></div>';
  }
  html += '</div>'; /* /card-header */

  /* ----- artwork (image sets its own height) ----- */
  html += '<div class="card-art">';
  if (c.artwork) {
    html += '<img src="' + escapeHTML(c.artwork) + '" alt="">';
  } else {
    html += '<div class="art-placeholder">artwork</div>';
  }
  html += '</div>'; /* /card-art */

  /* Harm/progress squares live OUTSIDE card-art, anchored (via CSS) to the
     frame bottom line so the image's own height/bottom-bleed can't move them. */
  let statHTML = "";
  if (c.harm !== "" && c.harm !== null && !isNaN(c.harm)) {
    statHTML += '<div class="stat-square harm" title="Harm threshold"><span>' + c.harm + '</span></div>';
  }
  if (c.progress !== "" && c.progress !== null && !isNaN(c.progress)) {
    statHTML += '<div class="stat-square progress" title="Progress threshold"><span>' + c.progress + '</span></div>';
  }
  if (statHTML) html += '<div class="art-stats">' + statHTML + '</div>';

  /* ----- rules text ----- */
  /* Order below the artwork: keywords2 first, then
     condition1, condition2, then tests. */
  const blocks = [];
  if (c.keywords2) blocks.push('<p class="rules-block keywords-line">' + escapeHTML(c.keywords2) + '</p>');
  if (c.condition1) blocks.push('<p class="rules-block">' + renderText(c.condition1) + '</p>');
  if (c.condition2) blocks.push('<p class="rules-block">' + renderText(c.condition2) + '</p>');
  (c.tests || []).forEach(function (t) {
    blocks.push('<p class="rules-block test-line">' + renderTest(t) + '</p>');
  });
  if (blocks.length) {
    html += '<div class="card-text">' + blocks.join("") + '</div>';
  }

  /* ----- clear line (sits just above the challenge bands) ----- */
  html += clearLineHTML(c);

  /* ----- challenge bands, displayed sun / mountain / crest ----- */
  html += challengeBandsHTML(c);

  /* ----- deck footer ----- */
  const d = c.deck || {};
  let deckLine = "";
  if (d.set && DECKS[d.set]) {
    deckLine = DECKS[d.set].label.toUpperCase() + " - " +
               (d.number || "?") + " OF " + DECKS[d.set].size;
  } else if (d.text) {
    deckLine = d.text; /* legacy free-text fallback */
  }
  html += footerHTML(deckLine, d.copyright);

  return html;
}

/* ============================================================
   renderLocationCard(card) — Location template.
   Full-bleed art, spine with two independent bottom-to-top columns
   (title, then keywords to its right). Presence is pinned to a
   constant offset from the card's true bottom-left corner — same
   spot on every Location card, regardless of art or text length.
   Progress sits outside it, positioned from the Frame Height field
   the same way Path's stat squares are. Then rules text / tests
   below, then the usual clear line + challenge bands + footer
   (with artist), pushed to the true bottom of the card.

   Geometry is a first-pass estimate from Golden Shore/Atrox Mountain —
   tune the --loc-* variables in card_style.css once you've measured
   against the real card art, the same way the Path template was
   dialed in against Wolhound.png.
   ============================================================ */
function renderLocationCard(c) {
  let html = '<div class="tpl-location">';

  /* ----- vertical spine: title + keywords, running bottom-to-top ----- */
  html += '<div class="loc-spine">';
  html += '<div class="loc-title">' + escapeHTML(c.name || "Untitled") + '</div>';
  if (c.keywords1) html += '<div class="loc-keywords">' + escapeHTML(c.keywords1) + '</div>';
  html += '</div>';

  /* ----- full-bleed artwork ----- */
  html += '<div class="card-art loc-art">';
  if (c.artwork) {
    html += '<img src="' + escapeHTML(c.artwork) + '" alt="">';
  } else {
    html += '<div class="art-placeholder">artwork</div>';
  }
  html += '</div>';

  /* ----- presence: a constant position relative to the card itself.
     Now that .card has a fixed aspect-ratio (2.5x3.5), the card's total
     height no longer depends on content, so a plain constant offset is
     genuinely constant across every Location card — no art-tracking or
     frame-height math needed, unlike the previous attempt. ----- */
  if (c.presence !== "" && c.presence !== null && !isNaN(c.presence)) {
    html += '<div class="stat-square presence loc-presence" title="Presence"><span>' + c.presence + '</span></div>';
  }

  /* ----- progress, optionally x Rangers — positioned from the Frame
     Height field (same mechanism as the Path template's stat squares),
     so it can be nudged independently of the art's own rendered size ----- */
  if (c.progress !== "" && c.progress !== null && !isNaN(c.progress)) {
    html += '<div class="stat-square progress loc-progress" title="Progress threshold' +
            (c.progressPerRanger ? " (x number of Rangers)" : "") + '">' +
            '<span>' + c.progress + '</span>' +
            (c.progressPerRanger ? '<span class="per-ranger" title="Per Ranger">R</span>' : "") +
            '</div>';
  }

  /* ----- rules text: optional conditions, then the test(s) ----- */
  const blocks = [];
  if (c.condition1) blocks.push('<p class="rules-block">' + renderText(c.condition1) + '</p>');
  if (c.condition2) blocks.push('<p class="rules-block">' + renderText(c.condition2) + '</p>');
  (c.tests || []).forEach(function (t) {
    blocks.push('<p class="rules-block test-line">' + renderTest(t) + '</p>');
  });
  if (blocks.length) html += '<div class="card-text loc-text">' + blocks.join("") + '</div>';

  html += clearLineHTML(c);
  html += challengeBandsHTML(c);

  const d = c.deck || {};
  const deckLine = "LOCATIONS - " + (d.number || "?") + " OF " + LOCATION_SET.size;
  html += footerHTML(deckLine, d.copyright, c.artist);

  html += '</div>'; /* /tpl-location */
  return html;
}

/* ============================================================
   renderMissionCard(card) — Mission template.
   The header (your supplied headerArt image behind the name/keywords)
   is fixed, same as before. Everything below it is an ordered list of
   typed blocks — Test / Flavor / Artwork / Response / Instructions /
   Instruction (plain) / Border — added and sequenced from the builder's
   block list, so a mission can carry whatever mix of sections the real
   card needs. Challenge Effects and the Deck Line are fixed sections,
   same as the Path template.
   ============================================================ */
function renderMissionCard(c) {
  let html = '<div class="tpl-mission">';

  /* ----- header band: title art + name + keywords (fixed, not a block) ----- */
  html += '<div class="mission-header"' +
          (c.headerArt ? ' style="background-image:url(\'' + escapeHTML(c.headerArt) + '\')"' : '') +
          '>';
  if (!c.headerArt) html += '<div class="art-placeholder mission-art-placeholder">header artwork</div>';
  html += '<div class="mission-title">' + escapeHTML(c.name || "Untitled") + '</div>';
  if (c.keywords1) html += '<div class="mission-keywords">' + escapeHTML(c.keywords1) + '</div>';
  html += bookRefHTML(c);   /* pinned top-right of the header band by CSS */
  html += '</div>';

  /* ----- body: the ordered block list ----- */
  const blocks = (c.blocks || []).map(renderMissionBlock).filter(Boolean);
  if (blocks.length) html += '<div class="card-text mission-text">' + blocks.join("") + '</div>';

  html += clearLineHTML(c);
  html += challengeBandsHTML(c);

  const d = c.deck || {};
  const deckLine = d.number ? ("MISSIONS - " + d.number + " OF " + MISSION_SET.size) : "";
  html += footerHTML(deckLine, d.copyright);

  html += '</div>'; /* /tpl-mission */
  return html;
}

/* ============================================================
   BOOK-REF NARRATIVE POPUP  (shared by builder + viewer)
   ------------------------------------------------------------
   Call installBookRefModal(document) ONCE per page, any time
   after the page's <body> exists. It:
     - injects its own <style> (so nothing needs adding to
       card_style.css, and the two tools can't drift),
     - creates one reusable modal element on <body>,
     - installs a single click listener that opens the modal when
       a book icon carrying narratives is clicked, and closes it
       when anything else is clicked (Escape closes it too).

   The narrative text itself lives in data-narr-1/2/3 attributes
   that bookRefHTML() writes onto the icon — see above.

   TUNING KNOBS: the colors/sizes of the popup are all in the
   STYLE string just below (search "nm-box"). It's plain CSS.
   ============================================================ */
function installBookRefModal(doc) {
  doc = doc || document;
  if (doc.__bookRefModalInstalled) return;   /* run once, even if called twice */
  doc.__bookRefModalInstalled = true;

  /* ---- 1. inject styles (once) ---- */
  if (!doc.getElementById("book-ref-modal-style")) {
    var st = doc.createElement("style");
    st.id = "book-ref-modal-style";
    st.textContent =
      "#narrativeModal{position:fixed;inset:0;z-index:200;display:none;" +
      "align-items:center;justify-content:center;padding:20px;" +
      "background:rgba(0,0,0,0.55);}" +
      "#narrativeModal.show{display:flex;}" +
      "#narrativeModal .nm-box{max-width:520px;width:100%;max-height:80vh;overflow:auto;" +
      "background:#f4ecd8;color:#2a2118;border:1px solid #b89b5e;border-radius:10px;" +
      "box-shadow:0 12px 44px rgba(0,0,0,0.5);padding:18px 20px;" +
      "font-family:Georgia,'Times New Roman',serif;line-height:1.5;font-size:15px;}" +
      "#narrativeModal .nm-head{display:flex;align-items:center;gap:8px;" +
      "font-weight:700;margin-bottom:10px;color:#6b4f1d;}" +
      "#narrativeModal .nm-head img{width:20px;height:16px;object-fit:contain;}" +
      "#narrativeModal .nm-entry{padding:9px 0;border-top:1px solid #d9c79b;white-space:pre-wrap;}" +
      "#narrativeModal .nm-entry:first-of-type{border-top:none;}" +
      ".book-ref.has-narrative{cursor:pointer;}" +
      ".book-ref.has-narrative:hover{filter:brightness(1.18);}";
    (doc.head || doc.documentElement).appendChild(st);
  }

  /* ---- 2. build the reusable modal element (once) ---- */
  var modal = doc.getElementById("narrativeModal");
  if (!modal) {
    modal = doc.createElement("div");
    modal.id = "narrativeModal";
    modal.innerHTML = '<div class="nm-box"></div>';
    doc.body.appendChild(modal);
  }
  var box = modal.querySelector(".nm-box");

  function closeModal() { modal.classList.remove("show"); }

  function openFrom(el) {
    var ref = el.getAttribute("data-book-ref") || "";
    var html = '<div class="nm-head"><img src="' + ICONS.book + '" alt="">Narrative ' +
               escapeHTML(ref) + '</div>';
    for (var i = 1; i <= 3; i++) {
      var t = el.getAttribute("data-narr-" + i);
      if (t) html += '<div class="nm-entry">' + renderText(t) + '</div>';
    }
    box.innerHTML = html;
    modal.classList.add("show");
  }

  /* ---- 3. one listener does open + close ----
     Capture phase (the `true` below) means this runs BEFORE other click
     handlers on the way down. So when a book icon is clicked inside a
     viewer grid cell, we can stopPropagation() and the cell's own
     "expand this card" handler never fires. */
  doc.addEventListener("click", function (e) {
    var trigger = (e.target && e.target.closest)
      ? e.target.closest(".book-ref.has-narrative")
      : null;
    if (trigger) {
      e.stopPropagation();
      openFrom(trigger);
      return;
    }
    if (modal.classList.contains("show")) closeModal();
  }, true);

  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape" || e.keyCode === 27) closeModal();
  });
}

/**
 * OSFD DAO Discovery Pilot — Interactive Controller
 * Pure vanilla JS, zero external dependencies, local-only state.
 */

(function () {
  "use strict";

  const BASE_DATA = window.OSFD_PILOT_DATA;

  // Clone concepts into local mutable session state
  const state = {
    activeView: "discover",
    filter: "all",
    search: "",
    concepts: JSON.parse(JSON.stringify(BASE_DATA.concepts)),
    localDrafts: [],
    activeConceptId: null,
    activeDetailTab: "overview",
    lastFocusedBeforeModal: null,
    wizardStep: 1,
    certApproved: false,
    certChecksum: null
  };

  /* ------------------------------------------------------------------
     Bespoke Inline SVG Emblems (No external images or CDNs)
     ------------------------------------------------------------------ */
  function getEmblemSVG(key) {
    switch (key) {
      case "mayans":
        // Circular geometric emblem (Mayans)
        return `
          <svg viewBox="0 0 100 100" width="100%" height="100%" role="img" aria-label="Mayans circular emblem">
            <circle cx="50" cy="50" r="46" fill="#0f6e5c" />
            <circle cx="50" cy="50" r="39" fill="none" stroke="#f6d58c" stroke-width="2.5" stroke-dasharray="6 4" />
            <circle cx="50" cy="50" r="31" fill="#134e43" stroke="#e6f4f0" stroke-width="2" />
            <polygon points="50,18 56,28 44,28" fill="#f6d58c" />
            <polygon points="50,82 56,72 44,72" fill="#f6d58c" />
            <polygon points="18,50 28,44 28,56" fill="#f6d58c" />
            <polygon points="82,50 72,44 72,56" fill="#f6d58c" />
            <rect x="35" y="35" width="30" height="30" rx="4" fill="none" stroke="#f6d58c" stroke-width="2.2" transform="rotate(45 50 50)" />
            <circle cx="50" cy="50" r="11" fill="#f6d58c" />
            <circle cx="50" cy="50" r="5" fill="#0f6e5c" />
          </svg>
        `;

      case "cartography":
        // Pixel globe + Adventure Networks compass ticks (Cartography)
        return `
          <svg viewBox="0 0 100 100" width="100%" height="100%" shape-rendering="crispEdges" role="img" aria-label="Cartography pixel globe emblem">
            <rect x="0" y="0" width="100" height="100" rx="14" fill="#eaf3fc" />
            <!-- Pixel Globe Circle -->
            <rect x="34" y="14" width="32" height="6" fill="#1d5fa7" />
            <rect x="24" y="20" width="52" height="6" fill="#1d5fa7" />
            <rect x="18" y="26" width="64" height="8" fill="#1d5fa7" />
            <rect x="14" y="34" width="72" height="32" fill="#1d5fa7" />
            <rect x="18" y="66" width="64" height="8" fill="#1d5fa7" />
            <rect x="24" y="74" width="52" height="6" fill="#1d5fa7" />
            <rect x="34" y="80" width="32" height="6" fill="#1d5fa7" />
            <!-- Pixel Continents -->
            <rect x="28" y="24" width="14" height="8" fill="#46a57c" />
            <rect x="22" y="32" width="18" height="10" fill="#46a57c" />
            <rect x="28" y="42" width="10" height="8" fill="#46a57c" />
            <rect x="54" y="28" width="18" height="8" fill="#46a57c" />
            <rect x="50" y="36" width="24" height="12" fill="#46a57c" />
            <rect x="58" y="48" width="12" height="10" fill="#46a57c" />
            <rect x="34" y="56" width="14" height="10" fill="#5ec296" />
            <rect x="40" y="66" width="10" height="8" fill="#5ec296" />
            <!-- Adventure Network Waypoint Nodes -->
            <rect x="30" y="34" width="4" height="4" fill="#f6d58c" />
            <rect x="60" y="40" width="4" height="4" fill="#f6d58c" />
            <rect x="42" y="60" width="4" height="4" fill="#f6d58c" />
            <!-- Pixel grid highlight lines -->
            <rect x="14" y="48" width="72" height="2" fill="rgba(255,255,255,0.28)" />
            <rect x="49" y="14" width="2" height="72" fill="rgba(255,255,255,0.28)" />
          </svg>
        `;

      case "team-nouns":
        // Join-team modular visual (Team Nouns)
        return `
          <svg viewBox="0 0 100 100" width="100%" height="100%" shape-rendering="crispEdges" role="img" aria-label="Team Nouns join-team visual">
            <rect x="4" y="4" width="92" height="92" rx="14" fill="#fdf0ed" />
            <!-- Iconic blocky glasses cue -->
            <rect x="14" y="24" width="26" height="22" fill="#b8432e" />
            <rect x="48" y="24" width="26" height="22" fill="#b8432e" />
            <rect x="40" y="31" width="8" height="6" fill="#b8432e" />
            <rect x="74" y="31" width="10" height="6" fill="#b8432e" />
            <rect x="19" y="29" width="8" height="12" fill="#ffffff" />
            <rect x="27" y="29" width="8" height="12" fill="#17191e" />
            <rect x="53" y="29" width="8" height="12" fill="#ffffff" />
            <rect x="61" y="29" width="8" height="12" fill="#17191e" />
            <!-- Join-Team pill & plus badge -->
            <rect x="16" y="58" width="68" height="24" rx="6" fill="#17191e" />
            <rect x="25" y="68" width="12" height="4" fill="#f6d58c" />
            <rect x="29" y="64" width="4" height="12" fill="#f6d58c" />
            <rect x="44" y="66" width="30" height="4" fill="#ffffff" />
            <rect x="44" y="73" width="20" height="3" fill="#eab3a8" />
          </svg>
        `;

      case "channelxyz":
        // Rainbow spectrum mark (ChannelXYZ)
        return `
          <svg viewBox="0 0 100 100" width="100%" height="100%" role="img" aria-label="ChannelXYZ rainbow mark">
            <rect x="4" y="4" width="92" height="92" rx="14" fill="#17191e" />
            <path d="M 18 70 A 32 32 0 0 1 82 70" fill="none" stroke="#e5484d" stroke-width="7" stroke-linecap="round" />
            <path d="M 25 70 A 25 25 0 0 1 75 70" fill="none" stroke="#f5a623" stroke-width="7" stroke-linecap="round" />
            <path d="M 32 70 A 18 18 0 0 1 68 70" fill="none" stroke="#30a46c" stroke-width="7" stroke-linecap="round" />
            <path d="M 39 70 A 11 11 0 0 1 61 70" fill="none" stroke="#2d7ff9" stroke-width="7" stroke-linecap="round" />
            <circle cx="50" cy="70" r="5" fill="#b36ae2" />
          </svg>
        `;

      case "university":
      default:
        // Academic crest / columns (University)
        return `
          <svg viewBox="0 0 100 100" width="100%" height="100%" role="img" aria-label="University crest emblem">
            <rect x="4" y="4" width="92" height="92" rx="14" fill="#fcf5e8" />
            <polygon points="50,16 84,32 16,32" fill="#9a6412" />
            <rect x="18" y="34" width="64" height="5" fill="#17191e" />
            <rect x="24" y="42" width="8" height="28" fill="#9a6412" />
            <rect x="46" y="42" width="8" height="28" fill="#9a6412" />
            <rect x="68" y="42" width="8" height="28" fill="#9a6412" />
            <rect x="16" y="72" width="68" height="6" fill="#17191e" />
            <rect x="12" y="80" width="76" height="5" fill="#9a6412" />
          </svg>
        `;
    }
  }

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function announce(msg) {
    const el = document.getElementById("global-status");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(announce._timer);
    announce._timer = setTimeout(() => {
      el.hidden = true;
    }, 5000);
  }

  function getAllConcepts() {
    return [...state.concepts, ...state.localDrafts];
  }

  function findConcept(id) {
    return getAllConcepts().find((c) => c.id === id);
  }

  /* ------------------------------------------------------------------
     Top-Level Tab Navigation (with Arrow Key Accessibility)
     ------------------------------------------------------------------ */
  const topTabs = Array.from(document.querySelectorAll(".nav-tab"));
  const viewPanels = {
    discover: document.getElementById("panel-discover"),
    create: document.getElementById("panel-create"),
    certificate: document.getElementById("panel-certificate"),
    tezos: document.getElementById("panel-tezos")
  };

  function switchView(viewName, focusTab) {
    if (!viewPanels[viewName]) return;
    state.activeView = viewName;

    topTabs.forEach((tab) => {
      const isSelected = tab.dataset.view === viewName;
      tab.setAttribute("aria-selected", String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
      if (isSelected && focusTab) tab.focus();
    });

    Object.entries(viewPanels).forEach(([key, panel]) => {
      panel.hidden = key !== viewName;
    });

    if (viewName === "create") {
      renderWizardLiveCard();
    } else if (viewName === "certificate") {
      updateCertificatePreview();
    }
  }

  topTabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => switchView(tab.dataset.view, false));
    tab.addEventListener("keydown", (e) => {
      let nextIdx = null;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % topTabs.length;
      if (e.key === "ArrowLeft") nextIdx = (idx - 1 + topTabs.length) % topTabs.length;
      if (e.key === "Home") nextIdx = 0;
      if (e.key === "End") nextIdx = topTabs.length - 1;
      if (nextIdx !== null) {
        e.preventDefault();
        switchView(topTabs[nextIdx].dataset.view, true);
      }
    });
  });

  document.getElementById("brand-home").addEventListener("click", (e) => {
    e.preventDefault();
    switchView("discover", false);
  });

  document.querySelectorAll("[data-jump-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchView(btn.dataset.jumpView, false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  /* ------------------------------------------------------------------
     Discover DAO Offerings — Rendering & Filtering
     ------------------------------------------------------------------ */
  function buildConceptCardHTML(concept, isFeatured) {
    const firstQ = concept.openQuestions[0];
    const proposalCount = concept.proposals.length;
    const recordCount = concept.fictionalRecords.length;
    const isLocal = Boolean(concept.isLocalDraft);
    const bspCode = isLocal
      ? "BSP 900-000-LOC"
      : concept.priority === "featured"
      ? `BSP 100-00${concept.priorityRank}-PRI`
      : `BSP 200-00${concept.priorityRank}-PIP`;

    return `
      <article
        class="concept-card ${isFeatured ? "is-featured" : ""}"
        style="--card-accent: ${concept.accent}; --card-soft: ${concept.accentSoft}; --card-border: ${concept.accentBorder};"
      >
        <div class="card-visual">
          <div class="emblem-frame">${getEmblemSVG(concept.emblemKey || concept.id)}</div>
          <div class="card-visual-meta">
            <div class="bsp-code">${bspCode} • ${escapeHTML(concept.category)}</div>
            <div class="badge-row">
              ${
                isFeatured
                  ? `<span class="badge badge-priority">Priority Focus</span>`
                  : isLocal
                  ? `<span class="badge badge-local">Local Draft</span>`
                  : `<span class="badge badge-draft">Pipeline Concept</span>`
              }
              <span class="badge badge-fictional">Fictional Samples</span>
            </div>
            <h3 class="card-title">${escapeHTML(concept.name)}</h3>
            <p class="card-subtitle">${escapeHTML(concept.subtitle)}</p>
          </div>
        </div>

        <div class="card-body">
          <p class="card-summary">${escapeHTML(concept.summary)}</p>

          ${
            firstQ
              ? `<div class="card-question-preview">
                   <strong>? Open Question (${escapeHTML(firstQ.topic)})</strong>
                   ${escapeHTML(firstQ.question)}
                 </div>`
              : ""
          }

          <div class="card-footer">
            <span class="card-meta-stats">
              ${concept.openQuestions.length} questions • ${recordCount} sample${recordCount === 1 ? "" : "s"} • ${proposalCount} draft${proposalCount === 1 ? "" : "s"}
            </span>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-explore-id="${escapeHTML(concept.id)}"
              >
                Explore Concept
              </button>
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                data-explore-id="${escapeHTML(concept.id)}"
                data-explore-tab="proposals"
              >
                Proposal Draft
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function matchesSearchAndFilter(concept) {
    if (state.filter === "featured" && concept.priority !== "featured") return false;
    if (state.filter === "pipeline" && concept.priority !== "pipeline") return false;

    const q = state.search.trim().toLowerCase();
    if (!q) return true;

    const haystack = [
      concept.name,
      concept.subtitle,
      concept.category,
      concept.summary,
      ...concept.openQuestions.map((item) => `${item.topic} ${item.question}`)
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  }

  function renderDiscover() {
    const featured = state.concepts.filter((c) => c.priority === "featured" && matchesSearchAndFilter(c));
    const pipeline = state.concepts.filter((c) => c.priority === "pipeline" && matchesSearchAndFilter(c));
    const locals = state.localDrafts.filter((c) => matchesSearchAndFilter(c));

    const featuredSection = document.getElementById("featured-section");
    const pipelineSection = document.getElementById("pipeline-section");
    const localSection = document.getElementById("local-drafts-section");
    const emptyMsg = document.getElementById("empty-filter-msg");

    document.getElementById("featured-grid").innerHTML = featured
      .map((c) => buildConceptCardHTML(c, true))
      .join("");
    document.getElementById("pipeline-grid").innerHTML = pipeline
      .map((c) => buildConceptCardHTML(c, false))
      .join("");
    document.getElementById("local-drafts-grid").innerHTML = locals
      .map((c) => buildConceptCardHTML(c, false))
      .join("");

    featuredSection.hidden = featured.length === 0;
    pipelineSection.hidden = pipeline.length === 0;
    localSection.hidden = locals.length === 0;
    emptyMsg.hidden = featured.length + pipeline.length + locals.length > 0;

    document.getElementById("discover-count").textContent = String(getAllConcepts().length);

    // Bind Explore buttons
    document.querySelectorAll("[data-explore-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.exploreId;
        const tab = btn.dataset.exploreTab || "overview";
        openDetailModal(id, tab, btn);
      });
    });
  }

  document.getElementById("offering-search").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderDiscover();
  });

  document.querySelectorAll(".filter-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      state.filter = pill.dataset.filter;
      document.querySelectorAll(".filter-pill").forEach((p) => {
        p.setAttribute("aria-pressed", String(p === pill));
      });
      renderDiscover();
    });
  });

  /* ------------------------------------------------------------------
     Explore / Detail Modal (Accessible Dialog + Focus Trap + Proposals)
     ------------------------------------------------------------------ */
  const detailBackdrop = document.getElementById("detail-backdrop");
  const detailModal = document.getElementById("detail-modal");
  const detailTabs = Array.from(document.querySelectorAll(".detail-tab"));

  function openDetailModal(conceptId, initialTab, triggerEl) {
    const concept = findConcept(conceptId);
    if (!concept) return;

    state.activeConceptId = conceptId;
    state.activeDetailTab = initialTab || "overview";
    state.lastFocusedBeforeModal = triggerEl || document.activeElement;

    document.getElementById("detail-header").style.setProperty("--detail-soft", concept.accentSoft);
    document.getElementById("detail-emblem").innerHTML = getEmblemSVG(concept.emblemKey || concept.id);
    document.getElementById("detail-title").textContent = concept.name;
    document.getElementById("detail-subtitle").textContent = `${concept.subtitle} • ${concept.category}`;
    document.getElementById("detail-badges").innerHTML = `
      <span class="badge ${concept.priority === "featured" ? "badge-priority" : "badge-draft"}" style="--card-accent: ${concept.accent};">
        ${escapeHTML(concept.statusBadge)}
      </span>
      <span class="badge badge-question">Unknowns = Open Questions</span>
      <span class="badge badge-fictional">Fictional Sample Data</span>
    `;

    renderDetailPanels(concept);
    switchDetailTab(state.activeDetailTab, false);

    detailBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    detailModal.focus();
  }

  function closeDetailModal() {
    if (detailBackdrop.hidden) return;
    detailBackdrop.hidden = true;
    document.body.style.overflow = "";
    state.activeConceptId = null;
    if (state.lastFocusedBeforeModal && typeof state.lastFocusedBeforeModal.focus === "function") {
      state.lastFocusedBeforeModal.focus();
    }
  }

  function switchDetailTab(tabName, focusTab) {
    state.activeDetailTab = tabName;
    detailTabs.forEach((tab) => {
      const selected = tab.dataset.dtab === tabName;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) tab.focus();
    });

    ["overview", "records", "proposals"].forEach((name) => {
      document.getElementById(`dpanel-${name}`).hidden = name !== tabName;
    });
  }

  detailTabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => switchDetailTab(tab.dataset.dtab, false));
    tab.addEventListener("keydown", (e) => {
      let nextIdx = null;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % detailTabs.length;
      if (e.key === "ArrowLeft") nextIdx = (idx - 1 + detailTabs.length) % detailTabs.length;
      if (nextIdx !== null) {
        e.preventDefault();
        switchDetailTab(detailTabs[nextIdx].dataset.dtab, true);
      }
    });
  });

  document.getElementById("detail-close-btn").addEventListener("click", closeDetailModal);
  detailBackdrop.addEventListener("click", (e) => {
    if (e.target === detailBackdrop) closeDetailModal();
  });

  document.getElementById("detail-open-cert").addEventListener("click", () => {
    const concept = findConcept(state.activeConceptId);
    if (concept && concept.certificatePreset) {
      applyCertificatePreset(concept.certificatePreset);
    }
    closeDetailModal();
    switchView("certificate", false);
    announce(`Loaded fictional certificate draft preset for ${concept ? concept.name : "concept"}.`);
  });

  // Escape & focus trap inside modal
  document.addEventListener("keydown", (e) => {
    if (detailBackdrop.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeDetailModal();
      return;
    }
    if (e.key === "Tab") {
      const focusable = detailModal.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  function renderDetailPanels(concept) {
    // 1. Overview & Open Questions
    document.getElementById("dpanel-overview").innerHTML = `
      <p style="margin-top: 0; font-size: 1rem; color: var(--text-primary);">${escapeHTML(concept.summary)}</p>
      <div class="info-callout">
        <strong>Archival Creative Note:</strong> ${escapeHTML(concept.historicalNote)}
      </div>
      <h3 style="margin: 18px 0 6px; font-family: var(--font-display);">Open Questions (Unknowns — Not Stated as Facts)</h3>
      <p class="section-sub" style="margin-bottom: 12px;">
        Missions, affiliations, people, and histories for this concept remain unverified and are intentionally tracked as questions.
      </p>
      <div class="questions-grid">
        ${concept.openQuestions
          .map(
            (q) => `
          <div class="question-card">
            <div class="question-topic"><span aria-hidden="true">?</span> ${escapeHTML(q.topic)}</div>
            <p>${escapeHTML(q.question)}</p>
          </div>
        `
          )
          .join("")}
      </div>
    `;

    // 2. Fictional Sample Records
    document.getElementById("dpanel-records").innerHTML = `
      <div class="info-callout">
        <strong>Clearly Fictional Samples:</strong> The records below are placeholder examples demonstrating directory structure. They do not represent real people, commitments, or published outputs.
      </div>
      <div class="record-list">
        ${concept.fictionalRecords
          .map(
            (rec) => `
          <div class="record-item">
            <div class="record-item-head">
              <h4>${escapeHTML(rec.title)}</h4>
              <span class="badge badge-fictional">${escapeHTML(rec.status)}</span>
            </div>
            <div class="record-meta">${escapeHTML(rec.id)} • ${escapeHTML(rec.steward)} • ${escapeHTML(rec.date)}</div>
            <p>${escapeHTML(rec.description)}</p>
          </div>
        `
          )
          .join("")}
      </div>
    `;

    // 3. Mock Proposal Draft & Discussion
    const proposalsHTML = concept.proposals
      .map(
        (prop) => `
        <article class="proposal-card">
          <div class="badge-row">
            <span class="badge badge-draft">${escapeHTML(prop.stage)}</span>
            <span class="badge badge-fictional">${escapeHTML(prop.id)}</span>
          </div>
          <h3>${escapeHTML(prop.title)}</h3>
          <div class="record-meta">Drafted by ${escapeHTML(prop.author)} • ${escapeHTML(prop.date)}</div>
          <p style="margin: 10px 0; color: var(--text-secondary);">${escapeHTML(prop.summary)}</p>
          ${
            prop.openItems && prop.openItems.length
              ? `<div>
                   <strong style="font-size: 0.84rem;">Open Questions in This Draft:</strong>
                   <ul class="proposal-open-list">
                     ${prop.openItems.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}
                   </ul>
                 </div>`
              : ""
          }
          <h4 style="margin: 14px 0 8px; font-size: 0.92rem;">Mock Discussion Thread (${prop.comments.length})</h4>
          <div class="comment-list">
            ${prop.comments
              .map(
                (c) => `
              <div class="comment-item">
                <div class="comment-head">
                  <strong>${escapeHTML(c.author)} <span style="font-weight: 400; color: var(--text-muted);">(${escapeHTML(c.role)})</span></strong>
                  <span class="badge ${c.tag === "Needs Clarification" ? "badge-question" : "badge-local"}">${escapeHTML(c.tag)}</span>
                </div>
                <p>${escapeHTML(c.body)}</p>
              </div>
            `
              )
              .join("")}
          </div>

          <form class="inline-form" data-comment-prop-id="${escapeHTML(prop.id)}">
            <strong style="font-size: 0.88rem;">Add Local Review Note (Mock — Not Published)</strong>
            <div class="form-row-2">
              <div class="field">
                <label for="comment-author-${escapeHTML(prop.id)}">Reviewer Name (Fictional/Local)</label>
                <input id="comment-author-${escapeHTML(prop.id)}" name="author" type="text" required value="Local Pilot Reviewer" />
              </div>
              <div class="field">
                <label for="comment-tag-${escapeHTML(prop.id)}">Non-Binding Review Tag</label>
                <select id="comment-tag-${escapeHTML(prop.id)}" name="tag">
                  <option value="Needs Clarification">Needs Clarification</option>
                  <option value="Ready for Review">Ready for Review</option>
                  <option value="Open Question">Open Question</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="comment-body-${escapeHTML(prop.id)}">Discussion Note</label>
              <textarea id="comment-body-${escapeHTML(prop.id)}" name="body" required placeholder="Add a local review question or feedback note…"></textarea>
            </div>
            <div>
              <button type="submit" class="btn btn-primary btn-sm">Post Local Discussion Note</button>
            </div>
          </form>
        </article>
      `
      )
      .join("");

    document.getElementById("dpanel-proposals").innerHTML = `
      <div class="info-callout">
        <strong>Non-Binding Mock Discussion:</strong> Proposals and notes below are local review drafts only. No on-chain voting, token thresholds, or external publication.
      </div>
      ${proposalsHTML}
    `;

    // Attach comment handlers
    document.querySelectorAll("[data-comment-prop-id]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const propId = form.dataset.commentPropId;
        const prop = concept.proposals.find((p) => p.id === propId);
        if (!prop) return;

        const author = form.elements.author.value.trim() || "Local Pilot Reviewer";
        const tag = form.elements.tag.value;
        const body = form.elements.body.value.trim();
        if (!body) return;

        prop.comments.push({
          id: `c-local-${Date.now()}`,
          author,
          role: "Local Session Reviewer",
          date: "2026-12-20",
          tag,
          body
        });

        renderDetailPanels(concept);
        switchDetailTab("proposals", false);
        announce(`Added local discussion note to ${concept.name}.`);
      });
    });
  }

  /* ------------------------------------------------------------------
     Guided "Create a DAO Offering" Draft Wizard
     ------------------------------------------------------------------ */
  const wizardForm = document.getElementById("create-offering-form");
  const stepperBtns = Array.from(document.querySelectorAll(".stepper-btn"));
  const stepPanels = Array.from(document.querySelectorAll(".wizard-step"));
  const wizardPrevBtn = document.getElementById("wizard-prev-btn");
  const wizardNextBtn = document.getElementById("wizard-next-btn");
  const wizardError = document.getElementById("wizard-error");

  function getWizardDraftObject() {
    const fd = new FormData(wizardForm);
    const name = (fd.get("name") || "").toString().trim() || "Untitled Offering Draft";
    const subtitle = (fd.get("subtitle") || "").toString().trim() || "Exploratory Concept Draft";
    const emblem = (fd.get("emblem") || "mayans").toString();
    const category = (fd.get("category") || "Mapping & Wayfinding Pipeline").toString();
    const summary =
      (fd.get("summary") || "").toString().trim() ||
      "Local exploratory DAO offering draft created in the OSFD discovery pilot. Non-financial, no live minting or pricing.";

    const paletteMap = {
      mayans: { accent: "#0f6e5c", soft: "#e6f4f0", border: "#9ad1c4" },
      cartography: { accent: "#1d5fa7", soft: "#eaf3fc", border: "#9ec2eb" },
      "team-nouns": { accent: "#b8432e", soft: "#fdf0ed", border: "#eab3a8" },
      channelxyz: { accent: "#7b3fa0", soft: "#f6eefb", border: "#cfb0e3" },
      university: { accent: "#9a6412", soft: "#fcf5e8", border: "#e4c48a" }
    };
    const pal = paletteMap[emblem] || paletteMap.mayans;

    return {
      id: `local-${Date.now()}`,
      emblemKey: emblem,
      name,
      subtitle,
      priority: "pipeline",
      isLocalDraft: true,
      category,
      statusBadge: "Local Session Draft",
      accent: pal.accent,
      accentSoft: pal.soft,
      accentBorder: pal.border,
      summary,
      historicalNote:
        "Created locally in this browser session. No prices, minting, wallet connections, or external publication.",
      openQuestions: [
        {
          topic: "Mission",
          question:
            (fd.get("qMission") || "").toString().trim() ||
            "What is the confirmed mission and public-goods boundary of this offering?"
        },
        {
          topic: "Affiliations",
          question:
            (fd.get("qAffiliations") || "").toString().trim() ||
            "Are any partner organizations formally affiliated yet?"
        },
        {
          topic: "People",
          question:
            (fd.get("qPeople") || "").toString().trim() ||
            "Who are the designated stewards or reviewers?"
        },
        {
          topic: "History",
          question:
            (fd.get("qHistory") || "").toString().trim() ||
            "What prior notes or community history inform this draft?"
        }
      ],
      fictionalRecords: [
        {
          id: "LOC-REC-01",
          title:
            (fd.get("sampleTitle") || "").toString().trim() ||
            "Fictional Sample: Discovery Charter Outline",
          type: "Fictional Sample Record",
          steward:
            (fd.get("sampleSteward") || "").toString().trim() ||
            "Casey Morgan (Fictional Sample)",
          date: "2026-12-20",
          status: "Local Draft Sample",
          description:
            "Illustrative local sample record generated via the guided Create a DAO Offering flow."
        }
      ],
      proposals: [
        {
          id: "PROP-LOC-01",
          title:
            (fd.get("proposalTitle") || "").toString().trim() ||
            `[FICTIONAL DRAFT] Initial Discovery Review for ${name}`,
          author:
            (fd.get("sampleSteward") || "").toString().trim() ||
            "Casey Morgan (Fictional Sample)",
          date: "2026-12-20",
          stage: "Local Mock Draft",
          summary:
            "Non-binding discussion starter for reviewing open questions and sample structure.",
          openItems: [
            "Confirm which open questions must be answered before moving beyond pilot status."
          ],
          comments: []
        }
      ],
      certificatePreset: {
        template: emblem === "cartography" ? "cartographic" : emblem === "university" ? "guild" : "intaglio",
        recipient:
          (fd.get("sampleSteward") || "").toString().trim() ||
          "Casey Morgan (Fictional Sample)",
        project: `${name} — Local Pilot Draft`,
        achievement: "Authored Guided DAO Offering Draft & Open-Questions Checklist",
        startDate: "2026-12-01",
        endDate: "2026-12-20",
        issuer: "OSFD Discovery Pilot Review Circle (Mock)"
      }
    };
  }

  function renderWizardLiveCard() {
    const draft = getWizardDraftObject();
    document.getElementById("wizard-live-card").innerHTML = buildConceptCardHTML(draft, false);

    // Disable explore buttons inside the non-saved live preview card
    document.querySelectorAll("#wizard-live-card [data-explore-id]").forEach((btn) => {
      btn.disabled = true;
      btn.title = "Save draft in Step 4 to explore in the directory";
    });

    const summaryEl = document.getElementById("wizard-review-summary");
    summaryEl.innerHTML = `
      <div class="record-item-head">
        <h4>${escapeHTML(draft.name)}</h4>
        <span class="badge badge-local">Local Draft</span>
      </div>
      <div class="record-meta">${escapeHTML(draft.subtitle)} • ${escapeHTML(draft.category)}</div>
      <p>${escapeHTML(draft.summary)}</p>
      <p style="margin-top: 8px;"><strong>Open Questions Recorded:</strong> ${draft.openQuestions.length} (Mission, Affiliations, People, History)</p>
      <p style="margin-top: 4px;"><strong>Mock Proposal:</strong> ${escapeHTML(draft.proposals[0].title)}</p>
    `;
  }

  function setWizardStep(stepNum) {
    state.wizardStep = Math.max(1, Math.min(4, stepNum));
    wizardError.hidden = true;

    stepperBtns.forEach((btn) => {
      const isCurrent = Number(btn.dataset.step) === state.wizardStep;
      if (isCurrent) btn.setAttribute("aria-current", "step");
      else btn.removeAttribute("aria-current");
    });

    stepPanels.forEach((panel) => {
      panel.hidden = Number(panel.dataset.stepPanel) !== state.wizardStep;
    });

    wizardPrevBtn.disabled = state.wizardStep === 1;
    wizardNextBtn.hidden = state.wizardStep === 4;
    renderWizardLiveCard();
  }

  function validateStep1() {
    const nameVal = document.getElementById("draft-name").value.trim();
    const subVal = document.getElementById("draft-subtitle").value.trim();
    if (!nameVal || !subVal) {
      wizardError.textContent =
        "Please enter both an Offering / Concept Name and a Visual Cue or Subtitle before advancing.";
      wizardError.hidden = false;
      if (!nameVal) document.getElementById("draft-name").focus();
      else document.getElementById("draft-subtitle").focus();
      return false;
    }
    return true;
  }

  stepperBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = Number(btn.dataset.step);
      if (target > 1 && state.wizardStep === 1 && !validateStep1()) return;
      setWizardStep(target);
    });
  });

  wizardPrevBtn.addEventListener("click", () => setWizardStep(state.wizardStep - 1));
  wizardNextBtn.addEventListener("click", () => {
    if (state.wizardStep === 1 && !validateStep1()) return;
    setWizardStep(state.wizardStep + 1);
  });

  wizardForm.addEventListener("input", renderWizardLiveCard);
  wizardForm.addEventListener("change", renderWizardLiveCard);

  wizardForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateStep1()) {
      setWizardStep(1);
      return;
    }
    const draft = getWizardDraftObject();
    state.localDrafts.unshift(draft);
    renderDiscover();
    wizardForm.reset();
    setWizardStep(1);
    switchView("discover", false);
    announce(`Added local draft “${draft.name}” to Discover DAO Offerings (browser session only).`);
  });

  document.getElementById("wizard-reset-btn").addEventListener("click", () => {
    wizardForm.reset();
    setWizardStep(1);
    announce("Guided offering draft form reset.");
  });

  document.getElementById("wizard-export-json").addEventListener("click", () => {
    const draft = getWizardDraftObject();
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draft.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-draft.json`;
    a.click();
    URL.revokeObjectURL(url);
    announce("Downloaded local draft JSON file.");
  });

  /* ------------------------------------------------------------------
     Certificate Builder Mock (Templates, Fictional Presets, Approval)
     ------------------------------------------------------------------ */
  const certForm = document.getElementById("cert-form");
  const certPaper = document.getElementById("certificate-paper");
  const certChecks = Array.from(document.querySelectorAll(".cert-check"));
  const certVerifyStatus = document.getElementById("cert-verify-status");

  function renderCertPresets() {
    const container = document.getElementById("cert-presets");
    container.innerHTML = state.concepts
      .map(
        (c) => `
        <button type="button" class="btn btn-ghost btn-sm" data-cert-preset="${escapeHTML(c.id)}">
          ${escapeHTML(c.name)}
        </button>
      `
      )
      .join("");

    container.querySelectorAll("[data-cert-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const concept = findConcept(btn.dataset.certPreset);
        if (concept && concept.certificatePreset) {
          applyCertificatePreset(concept.certificatePreset);
          announce(`Loaded fictional preset for ${concept.name}.`);
        }
      });
    });
  }

  function applyCertificatePreset(preset) {
    document.getElementById("cert-template").value = preset.template || "intaglio";
    document.getElementById("cert-recipient").value = preset.recipient || "";
    document.getElementById("cert-project").value = preset.project || "";
    document.getElementById("cert-achievement").value = preset.achievement || "";
    document.getElementById("cert-start-date").value = preset.startDate || "2026-11-01";
    document.getElementById("cert-end-date").value = preset.endDate || "2026-12-20";
    document.getElementById("cert-issuer").value = preset.issuer || "";
    resetCertApproval(false);
    updateCertificatePreview();
  }

  function computeLocalPreviewCode(str) {
    // Simple deterministic non-cryptographic local review checksum (for mock UI only)
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return "MOCK-REV-" + hash.toString(16).toUpperCase().padStart(8, "0");
  }

  function updateCertificatePreview() {
    const tpl = document.getElementById("cert-template").value;
    const recipient = document.getElementById("cert-recipient").value.trim() || "Fictional Recipient Name";
    const project = document.getElementById("cert-project").value.trim() || "Fictional Project Concept";
    const achievement = document.getElementById("cert-achievement").value.trim() || "Fictional Achievement Description";
    const startDate = document.getElementById("cert-start-date").value || "YYYY-MM-DD";
    const endDate = document.getElementById("cert-end-date").value || "YYYY-MM-DD";
    const issuer = document.getElementById("cert-issuer").value.trim() || "Fictional Issuer Body (Mock)";
    const refId = document.getElementById("cert-ref").value.trim() || "DRAFT-MOCK-001";

    certPaper.className = `certificate-paper tpl-${tpl}`;

    const tplMeta = {
      intaglio: {
        kicker: "OSFD Discovery Pilot • Archival Intaglio Draft",
        emblem: "mayans"
      },
      cartographic: {
        kicker: "OSFD Discovery Pilot • Cartographic Expedition Ledger Draft",
        emblem: "cartography"
      },
      guild: {
        kicker: "OSFD Discovery Pilot • University & Guild Citation Draft",
        emblem: "university"
      }
    };
    const chosen = tplMeta[tpl] || tplMeta.intaglio;

    document.getElementById("preview-cert-kicker").textContent = chosen.kicker;
    document.getElementById("preview-cert-seal").innerHTML = getEmblemSVG(chosen.emblem);
    document.getElementById("preview-cert-recipient").textContent = recipient;
    document.getElementById("preview-cert-achievement").textContent = achievement;
    document.getElementById("preview-cert-project").textContent = project;
    document.getElementById("preview-cert-dates").textContent = `${startDate} → ${endDate}`;
    document.getElementById("preview-cert-issuer").textContent = issuer;
    document.getElementById("preview-cert-ref").textContent = refId;

    const statusText = state.certApproved
      ? `REVIEWED DRAFT (${state.certChecksum}) — NOT ISSUED`
      : "UNVERIFIED DRAFT — NOT ISSUED";
    document.getElementById("preview-cert-status").textContent = statusText;
    document.getElementById("cert-watermark-text").textContent = state.certApproved
      ? "REVIEWED DRAFT • NOT ISSUED"
      : "DRAFT • NOT ISSUED";
  }

  function resetCertApproval(showNotice) {
    state.certApproved = false;
    state.certChecksum = null;
    certChecks.forEach((chk) => {
      chk.checked = false;
    });
    certVerifyStatus.className = "verify-status is-warning";
    certVerifyStatus.textContent =
      "STATUS: UNVERIFIED DRAFT — Complete the review checklist below to run the mock verification check.";
    updateCertificatePreview();
    if (showNotice) announce("Certificate mock returned to Unverified Draft state.");
  }

  certForm.addEventListener("input", () => {
    if (state.certApproved) {
      state.certApproved = false;
      state.certChecksum = null;
      certVerifyStatus.className = "verify-status is-warning";
      certVerifyStatus.textContent =
        "STATUS: EDITED AFTER REVIEW — Re-run mock verification to update draft approval stamp.";
    }
    updateCertificatePreview();
  });

  certForm.addEventListener("change", updateCertificatePreview);

  document.getElementById("cert-verify-btn").addEventListener("click", () => {
    const requiredIds = [
      "cert-recipient",
      "cert-project",
      "cert-achievement",
      "cert-start-date",
      "cert-end-date",
      "cert-issuer"
    ];
    const missing = requiredIds.some((id) => !document.getElementById(id).value.trim());
    const allChecked = certChecks.every((chk) => chk.checked);

    if (missing) {
      certVerifyStatus.className = "verify-status is-warning";
      certVerifyStatus.textContent =
        "VERIFICATION BLOCKED (MOCK): Please fill in all required fictional certificate fields first.";
      return;
    }

    if (!allChecked) {
      certVerifyStatus.className = "verify-status is-warning";
      certVerifyStatus.textContent =
        "VERIFICATION BLOCKED (MOCK): Please check all three review guardrails before approving the draft.";
      return;
    }

    const payload = requiredIds.map((id) => document.getElementById(id).value.trim()).join("|");
    state.certChecksum = computeLocalPreviewCode(payload);
    state.certApproved = true;
    certVerifyStatus.className = "verify-status is-approved";
    certVerifyStatus.textContent =
      `STATUS: REVIEWED MOCK DRAFT APPROVED (${state.certChecksum}) — Local review stamp applied. Still watermarked DRAFT; no real certificate issued.`;
    updateCertificatePreview();
    announce(`Mock verification passed (${state.certChecksum}). Certificate remains a non-issued DRAFT.`);
  });

  document.getElementById("cert-reset-approval-btn").addEventListener("click", () => {
    resetCertApproval(true);
  });

  /* ------------------------------------------------------------------
     Initial Render
     ------------------------------------------------------------------ */
  renderDiscover();
  renderCertPresets();
  applyCertificatePreset(state.concepts[0].certificatePreset);
  setWizardStep(1);

  const initialHash = (window.location.hash || "").replace(/^#/, "");
  const qs = new URLSearchParams(window.location.search);
  if (viewPanels[initialHash]) {
    switchView(initialHash, false);
  } else if (qs.get("kt1")) {
    switchView("tezos", false);
  }
})();

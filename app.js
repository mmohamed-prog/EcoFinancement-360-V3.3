import { APP_CONFIG as CONF, EMAIL_RE } from "./config.js";
import * as Engine from "./services/aid-engine.js";

document.addEventListener("DOMContentLoaded", async function() {
  let st = Engine.emptyState();
  let lead = Engine.emptyLead();

  function el(id){ return document.getElementById(id); }
  function qsa(sel){ return Array.from(document.querySelectorAll(sel)); }

  try {
    await Engine.loadCatalog();
  } catch (error) {
    console.error(error);
  }

  function setSingleSelection(containerId, key){
    const container = el(containerId);
    if (!container) return;
    container.querySelectorAll("[data-v]").forEach((btn) => {
      btn.addEventListener("click", () => {
        container.querySelectorAll("[data-v]").forEach((node) => node.classList.remove("on"));
        btn.classList.add("on");
        st[key] = btn.getAttribute("data-v");
        updateNext();
      });
    });
  }

  function setMultiSelection(containerId, key){
    const container = el(containerId);
    if (!container) return;
    container.querySelectorAll("[data-v]").forEach((btn) => {
      btn.addEventListener("click", () => {
        btn.classList.toggle("on");
        const value = btn.getAttribute("data-v");
        const idx = st[key].indexOf(value);
        if (idx >= 0) st[key].splice(idx, 1);
        else st[key].push(value);

        if (key === "reglementaire") Engine.normalizeRegulatorySelections(st);

        container.querySelectorAll("[data-v]").forEach((node) => {
          const v = node.getAttribute("data-v");
          node.classList.toggle("on", st[key].includes(v));
        });

        updateNext();
      });
    });
  }

  setSingleSelection("c-struct","struct");
  setSingleSelection("c-sites","sites");
  setSingleSelection("c-surf","surf");
  setSingleSelection("c-maturite","maturite");
  setSingleSelection("c-budget","budget");
  setSingleSelection("c-objectif","objectif");
  setSingleSelection("c-conso","conso");
  setSingleSelection("c-historique","historique");
  setMultiSelection("c-projet","projet");
  setMultiSelection("c-reglementaire","reglementaire");

  if (el("f-cp")) {
    el("f-cp").addEventListener("input", function(){
      st.cp = this.value.trim();
      updateNext();
    });
  }

  function canNext(){
    if (st.step === 0) return !!st.struct;
    if (st.step === 1) return /^\d{5}$/.test(st.cp);
    if (st.step === 2) return !!st.surf;
    if (st.step === 3) return st.projet.length > 0;
    if (st.step === 4) return !!st.maturite;
    if (st.step === 5) return !!st.budget;
    if (st.step === 6) return !!st.objectif;
    if (st.step === 8) return !!st.conso;
    return true;
  }

  function showErrors(){
    const errMap = {0:"err-struct",1:"err-cp",2:"err-surf",3:"err-projet",4:"err-maturite",5:"err-budget",6:"err-objectif",8:"err-conso"};
    const target = errMap[st.step];
    if (!target) return;
    const node = el(target);
    if (node) {
      node.classList.add("show");
      setTimeout(() => node.classList.remove("show"), 3000);
    }
  }

  function updateNext(){
    const btn = el("nextBtn");
    if (!btn) return;
    const ok = canNext();
    const was = btn.disabled;
    btn.disabled = !ok;
    if (ok && was) {
      btn.classList.add("pulse");
      setTimeout(() => btn.classList.remove("pulse"), 1500);
    }
  }

  function renderScores() {
    const sc = Engine.computeScores(st);
    const circ = 175.9;

    function ring(id, pct, color){
      const node = el(id);
      if (!node) return;
      node.style.strokeDashoffset = (circ - (circ * pct / 100));
      node.style.stroke = color;
    }

    function value(id, pct){
      const node = el(id);
      if (node) node.textContent = pct + "%";
    }

    function tag(id, val, palette, labels){
      const node = el(id);
      if (!node) return;
      const index = val >= 70 ? 0 : val >= 40 ? 1 : 2;
      node.textContent = labels[index];
      node.style.background = palette[index][0];
      node.style.color = palette[index][1];
    }

    setTimeout(() => {
      ring("ring-maturite", sc.maturite, "#42df74");
      ring("ring-finance", sc.finance, "#f0c040");
      ring("ring-prio", sc.prio, "#7dd4f8");
    }, 100);

    value("val-maturite", sc.maturite);
    value("val-finance", sc.finance);
    value("val-prio", sc.prio);

    const G = [["rgba(24,180,91,.22)","#7ff5aa"],["rgba(240,192,64,.18)","#f0c040"],["rgba(80,80,80,.22)","rgba(255,255,255,.45)"]];
    const B = [["rgba(74,167,220,.22)","#7dd4f8"],["rgba(240,192,64,.18)","#f0c040"],["rgba(80,80,80,.22)","rgba(255,255,255,.45)"]];

    tag("tag-maturite", sc.maturite, G, ["Projet mature","En cours","Amont"]);
    tag("tag-finance", sc.finance, G, ["Fort potentiel","Potentiel moyen","À qualifier"]);
    tag("tag-prio", sc.prio, B, ["Priorité haute","Priorité moyenne","Priorité faible"]);
  }

  function renderFreePreview() {
    if (el("free-summary")) el("free-summary").textContent = Engine.buildStrategicSummary(st);
    if (el("free-next-action")) el("free-next-action").textContent = Engine.nextRecommendedAction(st);

    const bridges = el("eco-bridges");
    if (!bridges) return;
    bridges.innerHTML = "";

    if (Engine.shouldShowEcoEvalueCTA(st)) {
      const a = document.createElement("a");
      a.className = "btn btn-soft btn-sm";
      a.href = CONF.ECOEVALUE_URL;
      a.textContent = "Compléter avec EcoEvalue 360°";
      bridges.appendChild(a);
    }

    if (Engine.shouldShowOperatCTA(st)) {
      const a = document.createElement("a");
      a.className = "btn btn-outline btn-sm";
      a.href = CONF.OPERAT_URL;
      a.textContent = "Compléter avec EcoAssistance OPERAT";
      bridges.appendChild(a);
    }
  }

  async function renderRestitution() {
    const wrap = el("restitutionGrid");
    if (!wrap) return;
    wrap.innerHTML = "";

    const sc = Engine.computeScores(st);
    const zone = Engine.getZoneFromCP(st.cp) || "H2";
    const ceeTotal = Engine.computeCeeTotalRange(st);
    const ceeOps   = Engine.computeAllCeeOps(st);
    const families = await Engine.getEligibleAidFamilies(st);
    const checks   = await Engine.getChecks(st);

    // ── 1. Profil du projet ────────────────────────────────────────────────
    const profileBox = document.createElement("div");
    profileBox.className = "section-box";
    const profileRows = [
      ["Structure",             Engine.labelFor("struct", st.struct)],
      ["Code postal / zone",    (st.cp || "—") + " → Zone " + zone + " CEE"],
      ["Surface",               Engine.labelFor("surf", st.surf)],
      ["Types de travaux",      Engine.labelsForArray("projet", st.projet)],
      ["Obligations régl.",     Engine.labelsForArray("reglementaire", st.reglementaire)],
      ["Maturité projet",       Engine.labelFor("maturite", st.maturite)],
      ["Budget indicatif",      Engine.labelFor("budget", st.budget)],
      ["Objectif principal",    Engine.labelFor("objectif", st.objectif)],
      ["Données disponibles",   Engine.labelFor("conso", st.conso)],
    ].filter(function(r){ return r[1] && r[1] !== "—"; });

    profileBox.innerHTML = "<h4>Profil du projet analysé</h4>" +
      profileRows.map(function(r){
        return '<div class="detail-row"><span class="detail-key">' + r[0] +
               '</span><span class="detail-val">' + r[1] + '</span></div>';
      }).join("");
    wrap.appendChild(profileBox);

    // ── 2. CEE P6 — détail par opération ──────────────────────────────────
    if (ceeOps && ceeOps.length > 0) {
      const ceeBox = document.createElement("div");
      ceeBox.className = "section-box";

      const opsHTML = ceeOps.slice(0, 5).map(function(op) {
        const label = op.opKey.replace(/-/g, " ");
        const bonifBadge = op.hasFossileReplacement && op.cpMult > 1
          ? ' <span style="font-size:10px;background:rgba(240,192,64,.16);color:#f0c040;padding:2px 6px;border-radius:4px">'
            + '× ' + op.cpMult + ' Coup de Pouce</span>' : "";
        return '<div class="detail-row" style="align-items:flex-start">'
          + '<span class="detail-key" style="flex:1;text-transform:capitalize">' + label + bonifBadge + '</span>'
          + '<span class="detail-val" style="text-align:right">'
          +   '<span style="color:#f0c040;font-weight:800">' + op.primeLabel + '</span>'
          +   '<span style="display:block;font-size:10px;color:rgba(255,255,255,.4)">'
          +     op.kwhLabel + " · Zone " + op.zone
          +   "</span>"
          + "</span>"
          + "</div>";
      }).join("");

      const totalLine = ceeTotal.high > 0
        ? '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0 0;'
          + 'border-top:1px solid rgba(255,255,255,.08);margin-top:6px">'
          + '<span style="font-size:13px;font-weight:800;color:#fff">CEE estimatif total (3 principales opérations)</span>'
          + '<span style="font-size:18px;font-weight:900;color:#f0c040;letter-spacing:-.03em">' + ceeTotal.label + '</span>'
          + '</div>' : "";

      ceeBox.innerHTML =
        '<h4>Potentiel CEE estimé — P6 2026-2030</h4>'
        + '<p style="font-size:11px;color:rgba(255,255,255,.42);margin-bottom:10px">'
        + 'Formule officielle ADEME/ATEE : kWh cumac = base/m² × surface × zone × activité × bonif × P6. '
        + 'Prix marché : 5,5 à 9,5 €/MWh cumac.</p>'
        + opsHTML + totalLine;
      wrap.appendChild(ceeBox);
    }

    // ── 3. Toutes les familles d'aides détectées ───────────────────────────
    const confLabel = {fort:"Potentiel fort", moyen:"Potentiel moyen", confirmer:"À confirmer"};
    const confItemLabel = {fort:"Confiance forte", moyen:"Confiance moyenne", confirmer:"À confirmer"};

    if (families.length > 0) {
      const aidesTitle = document.createElement("div");
      aidesTitle.className = "section-box";
      aidesTitle.innerHTML = "<h4>Toutes les aides détectées — " + families.length + " famille(s)</h4>"
        + '<p style="font-size:12px;color:rgba(255,255,255,.45)">'
        + "Cliquez sur chaque famille pour voir le détail des dispositifs éligibles à votre profil.</p>";
      wrap.appendChild(aidesTitle);
    }

    families.forEach(function(family) {
      const familyNode = document.createElement("div");
      familyNode.className = "aid-family";
      familyNode.innerHTML =
        '<div class="aid-header" style="background:' + family.color + ';border-bottom:1px solid ' + family.border + '">'
          + '<div class="aid-header-left">'
            + '<div class="aid-icon">' + family.icon + '</div>'
            + '<div>'
              + '<div class="aid-name" style="color:' + family.text + '">' + family.name + '</div>'
              + '<div class="aid-summary">' + family.items.length + ' dispositif(s) détecté(s)</div>'
            + '</div>'
          + '</div>'
          + '<div class="aid-badges">'
            + '<span class="conf-pill ' + family.conf + '">' + confLabel[family.conf] + '</span>'
            + '<span class="aid-toggle" style="color:' + family.text + '">▼</span>'
          + '</div>'
        + '</div>'
        + '<div class="aid-body"><div class="aid-items" id="items-' + family.id + '"></div>'
          + '<div class="aid-disclaimer">⚠️ ' + family.disclaimer + '</div>'
        + '</div>';

      familyNode.querySelector(".aid-header").addEventListener("click", function(){
        familyNode.classList.toggle("open");
      });
      if (family.conf === "fort") familyNode.classList.add("open");
      wrap.appendChild(familyNode);

      const itemsWrap = familyNode.querySelector("#items-" + family.id);
      family.items.forEach(function(item) {
        const itemNode = document.createElement("div");
        itemNode.className = "aid-item";
        itemNode.innerHTML =
          '<div>'
            + '<div class="aid-item-name">' + item.name + '</div>'
            + '<div class="aid-item-desc">' + item.desc + '</div>'
            + '<div class="aid-item-meta">'
              + '<span class="conf-pill ' + item.conf + '" style="font-size:10px">'
                + confItemLabel[item.conf]
              + '</span>'
            + '</div>'
          + '</div>'
          + '<div class="aid-item-amt">'
            + '<div class="aid-item-amt-main">' + item.amount + '</div>'
            + (item.code ? '<div class="aid-item-amt-sub">' + item.code + '</div>' : '')
          + '</div>';
        itemsWrap.appendChild(itemNode);
      });
    });

    // ── 4. Points à confirmer ──────────────────────────────────────────────
    if (checks && checks.length > 0) {
      const checksBox = document.createElement("div");
      checksBox.className = "section-box";
      checksBox.innerHTML = "<h4>Points à confirmer avant montage dossier</h4>";
      checks.slice(0, 10).forEach(function(check) {
        const node = document.createElement("div");
        node.className = "check-item";
        node.innerHTML = '<div class="check-dot">!</div><span>' + check + '</span>';
        checksBox.appendChild(node);
      });
      wrap.appendChild(checksBox);
    }

    // ── 5. Lecture financement personnalisée ──────────────────────────────
    const finLines = [];
    if (sc.finance >= 70)
      finLines.push("Le profil présente un fort potentiel de financement : budget significatif, données disponibles et profil éligible aux principaux dispositifs.");
    else if (sc.finance >= 40)
      finLines.push("Le potentiel de financement est réel mais plusieurs paramètres doivent être consolidés avant le montage des dossiers.");
    else
      finLines.push("Le potentiel d'aides reste à confirmer. Un cadrage technique préalable est recommandé avant d'engager un montage complet.");

    if (st.reglementaire && (st.reglementaire.includes("decret-tertiaire") || st.reglementaire.includes("bacs")))
      finLines.push("Obligations réglementaires détectées (Décret Tertiaire / BACS) : un accompagnement croisé conformité + financement est pertinent.");

    if (st.struct === "collectivite" || st.struct === "etat")
      finLines.push("En tant que collectivité ou établissement public, vous avez accès au Fonds Vert, FEDER et Banque des Territoires — souvent cumulables avec les CEE.");

    if (st.projet && st.projet.includes("chauffage"))
      finLines.push("Point critique CEE chauffage : l'engagement avec l'obligé doit être formalisé AVANT la signature du devis de travaux.");

    const finBox = document.createElement("div");
    finBox.className = "section-box";
    finBox.innerHTML = "<h4>Lecture de financement</h4>"
      + finLines.map(function(l){
          return '<p style="font-size:13px;line-height:1.7;color:rgba(255,255,255,.80);margin-bottom:8px">' + l + '</p>';
        }).join("")
      + '<p style="font-size:11px;color:rgba(255,255,255,.38);margin-top:4px">'
      + '⚠️ Montants indicatifs — à confirmer par étude technique et instruction des dossiers.</p>';
    wrap.appendChild(finBox);

    // ── 6. Lecture territoriale + prochaine étape ─────────────────────────
    const territory = document.createElement("div");
    territory.className = "section-box";
    territory.innerHTML = "<h4>Lecture territoriale</h4><p style="font-size:13px;line-height:1.65;color:rgba(255,255,255,.78)">"
      + Engine.getRegionHintFromCP(st.cp) + "</p>";
    wrap.appendChild(territory);

    const reco = document.createElement("div");
    reco.className = "section-box";
    reco.innerHTML = "<h4>Prochaine étape recommandée</h4><p style="font-size:13px;line-height:1.65;color:rgba(255,255,255,.78)">"
      + Engine.nextRecommendedAction(st) + "</p>";
    wrap.appendChild(reco);
  }

  async function renderDetails() {
    // renderDetails désactivé — tout est maintenant dans renderRestitution
    return;
  }

  function goToStep(step){
    st.step = step;
    qsa(".step-panel").forEach((panel, idx) => panel.classList.toggle("active", idx === step));

    if (el("prevBtn")) el("prevBtn").style.display = (step > 0 && step !== 10) ? "inline-flex" : "none";

    const nextBtn = el("nextBtn");
    if (nextBtn) {
      if (step === 10) {
        nextBtn.style.display = "none";
        renderScores();
        renderFreePreview();
        if (el("restitutionPreviewGate")) el("restitutionPreviewGate").style.display = "block";
        if (el("fullResultsWrap")) el("fullResultsWrap").style.display = "none";
      } else {
        nextBtn.style.display = "inline-flex";
        nextBtn.disabled = !canNext();
        nextBtn.textContent = step === 9 ? "Voir mes résultats →" : "Suivant →";
      }
    }

    if (el("pFill")) el("pFill").style.width = Math.round((Math.min(step, 9) / 9) * 100) + "%";
    if (el("pTxt")) el("pTxt").textContent = "Étape " + (step + 1) + "/11";
    if (el("sNum")) el("sNum").textContent = step + 1;
    if (el("sName")) el("sName").textContent = CONF.STEP_NAMES[step] || "";
    if (el("qCount")) el("qCount").textContent = CONF.QCOUNTS[step] || "";
  }

  function validateGate() {
    const prenom = el("p-prenom")?.value.trim() || "";
    const nom = el("p-nom")?.value.trim() || "";
    const email = el("p-email")?.value.trim() || "";
    const entreprise = el("p-entreprise")?.value.trim() || "";
    const telephone = el("p-telephone")?.value.trim() || "";
    const rgpd = !!el("p-rgpd")?.checked;
    let ok = true;

    if (!prenom) { el("err-p-prenom")?.classList.add("show"); ok = false; } else { el("err-p-prenom")?.classList.remove("show"); }
    if (!nom) { el("err-p-nom")?.classList.add("show"); ok = false; } else { el("err-p-nom")?.classList.remove("show"); }
    if (!EMAIL_RE.test(email)) { el("err-p-email")?.classList.add("show"); ok = false; } else { el("err-p-email")?.classList.remove("show"); }
    if (!rgpd) { el("err-p-rgpd")?.classList.add("show"); ok = false; } else { el("err-p-rgpd")?.classList.remove("show"); }

    if (!ok) return false;
    lead = { prenom, nom, email, entreprise, telephone };
    return true;
  }

  async function submitLeadAndReveal() {
    if (!validateGate()) return;

    const scores = Engine.computeScores(st);
    const strategicSummary = Engine.buildStrategicSummary(st);
    const nextAction = Engine.nextRecommendedAction(st);
    const families = await Engine.getEligibleAidFamilies(st);
    const payload = Engine.buildLeadPayload(st, lead, { scores, strategicSummary, nextAction, families });

    fetch(CONF.WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        ...payload,
        _subject: "Nouveau lead - Détail aides EcoFinancement 360°",
        _replyto: lead.email
      })
    }).catch((error) => console.error("Erreur Formspree :", error));

    if (el("restitutionPreviewGate")) el("restitutionPreviewGate").style.display = "none";
    if (el("fullResultsWrap")) el("fullResultsWrap").style.display = "block";
    await renderRestitution();
  }

  function resetGate() {
    ["p-prenom","p-nom","p-email","p-entreprise","p-telephone"].forEach((id) => { if (el(id)) el(id).value = ""; });
    if (el("p-rgpd")) el("p-rgpd").checked = false;
    ["err-p-prenom","err-p-nom","err-p-email","err-p-rgpd"].forEach((id) => el(id)?.classList.remove("show"));
    if (el("restitutionPreviewGate")) el("restitutionPreviewGate").style.display = "block";
    if (el("fullResultsWrap")) el("fullResultsWrap").style.display = "none";
    if (el("restitutionGrid")) el("restitutionGrid").innerHTML = "";
    if (el("detailContent")) el("detailContent").innerHTML = "";
  }

  function openModal() {
    st = Engine.emptyState();
    lead = Engine.emptyLead();
    qsa(".chip.on").forEach((node) => node.classList.remove("on"));
    if (el("f-cp")) el("f-cp").value = "";
    resetGate();
    ["err-struct","err-cp","err-surf","err-projet","err-maturite","err-budget","err-objectif","err-conso"].forEach((id) => el(id)?.classList.remove("show"));
    if (el("modal-wizard")) el("modal-wizard").classList.add("open");
    document.body.style.overflow = "hidden";
    goToStep(0);
    updateNext();
  }

  function closeModal() {
    if (el("modal-wizard")) el("modal-wizard").classList.remove("open");
    document.body.style.overflow = "";
  }

  el("nextBtn")?.addEventListener("click", function(){
    if (!canNext()) { showErrors(); return; }
    goToStep(st.step + 1);
  });

  el("prevBtn")?.addEventListener("click", function(){ goToStep(st.step - 1); });
  el("preview-submit")?.addEventListener("click", submitLeadAndReveal);
  el("res-restart")?.addEventListener("click", openModal);
  el("close-wizard")?.addEventListener("click", closeModal);

  ["open-wizard","open-wizard-2"].forEach((id) => el(id)?.addEventListener("click", openModal));

  el("res-contact")?.addEventListener("click", function(){
    window.location.href = "mailto:" + encodeURIComponent(CONF.CONTACT_EMAIL) + "?subject=" + encodeURIComponent("Accompagnement transition énergétique — " + CONF.BRAND_NAME);
  });

  el("res-contact-top")?.addEventListener("click", function(){ el("res-contact")?.click(); });

  document.addEventListener("keydown", function(e){ if (e.key === "Escape") closeModal(); });
  el("modal-wizard")?.addEventListener("click", function(e){ if (e.target === el("modal-wizard")) closeModal(); });

  qsa(".faq-btn").forEach((btn) => {
    btn.addEventListener("click", function(){
      const item = btn.parentNode;
      const isOpen = item.classList.contains("open");
      qsa(".faq-item").forEach((node) => {
        node.classList.remove("open");
        const icon = node.querySelector(".faq-icon");
        if (icon) icon.textContent = "+";
      });
      if (!isOpen) {
        item.classList.add("open");
        const icon = item.querySelector(".faq-icon");
        if (icon) icon.textContent = "×";
      }
    });
  });

  updateNext();
});

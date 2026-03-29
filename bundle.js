// EcoFinancement 360° — bundle autonome — mars 2026

const APP_CONFIG = {
  BRAND_NAME: "EcoFinancement 360°",
  BRAND_VERSION: "V2",
  TOOL_SLUG: "eco-financement-360",
  WEBHOOK_URL: "https://formspree.io/f/mbdznjkw",
  CONTACT_EMAIL: "contact@ecovertaconsult.com",
  CATALOG_URL: "https://mmohamed-prog.github.io/ecofinancement360/data/aids-catalog.json",
  ECOEVALUE_URL: "https://www.ecovertaconsult.com/ecoevalue-3600",
  OPERAT_URL: "https://www.ecovertaconsult.com/ecoassistance-operat",
  STEP_NAMES: [
    "Type de structure","Localisation","Surface","Type de projet","Maturité",
    "Budget","Objectif","Obligations","Consommations","Historique aides","Vos résultats"
  ],
  QCOUNTS: [
    "1 obligatoire","Code postal obligatoire","1 obligatoire","1 minimum","1 obligatoire",
    "1 obligatoire","1 obligatoire","Optionnel","1 obligatoire","Optionnel",""
  ],
  BUDGET_ORDER: ["<50k","50-200k","200-500k","500k-2m",">2m"],
  MATURITY_ORDER: ["idee","etude","programme","conception","travaux"],
  LABELS: {
    struct: {
      pme:"PME / ETI", ge:"Grande entreprise", collectivite:"Collectivité territoriale",
      etat:"Établissement public d'État", bailleur:"Bailleur social / OPH",
      association:"Association / ESS", copro:"Copropriété", autre:"Autre"
    },
    sites: {"1":"1 site","2-5":"2 à 5 sites","6-20":"6 à 20 sites",">20":"Plus de 20 sites"},
    surf: {"<500":"Moins de 500 m²","500-2000":"500 à 2 000 m²","2000-10000":"2 000 à 10 000 m²","10000-50000":"10 000 à 50 000 m²",">50000":"Plus de 50 000 m²"},
    maturite: {idee:"Réflexion initiale", etude:"Étude de faisabilité", programme:"Programme défini", conception:"Conception / maîtrise d'œuvre", travaux:"Travaux engagés ou imminents"},
    budget: {"<50k":"Moins de 50 000 €","50-200k":"50 000 à 200 000 €","200-500k":"200 000 à 500 000 €","500k-2m":"500 000 € à 2 M€",">2m":"Plus de 2 M€"},
    objectif: {"reduction-conso":"Réduction des consommations","conformite":"Conformité réglementaire","decarbonation":"Décarbonation","roi":"Retour sur investissement","valorisation":"Valorisation patrimoniale","resilience":"Résilience énergétique"},
    conso: {"historique-3ans":"Historique 3 ans disponible","historique-1an":"Historique 1 an disponible","partiel":"Données partielles","non":"Pas de données"},
    historique: {jamais:"Jamais sollicité","cee-seul":"CEE uniquement","ademe-seul":"Aides ADEME","plusieurs":"Plusieurs dispositifs","ne-sait-pas":"Je ne sais pas"},
    reglementaire: {"decret-tertiaire":"Décret Tertiaire","bacs":"Décret BACS","beges":"BEGES / CSRD","dpe":"DPE / rénovation obligatoire","aper":"Loi APER","aucune":"Aucune identifiée","ne-sait-pas":"Je ne sais pas"},
    projet: {
      isolation:"Isolation enveloppe", chauffage:"Système de chauffage", eclairage:"Éclairage LED", gtb:"GTB / Pilotage",
      pv:"Photovoltaïque", irve:"Bornes IRVE", eau:"Gestion de l'eau", biodiversite:"Biodiversité",
      audit:"Audit / étude", "reno-globale-tertiaire":"Rénovation globale tertiaire", "autre-projet":"Autre"
    }
  },
  CEE_PERIOD: {
    label: "P6 2026-2030",
    versionDate: "2026-03-29",
    genericUplift: 1.15,
    upliftByProject: {
      isolation: 1.10,
      chauffage: 1.45,
      eclairage: 1.00,
      gtb: 1.12,
      "reno-globale-tertiaire": 1.30,
      "cpe": 1.08,
      "geothermie": 1.50
    }
  }
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function labelFor(group, value) {
  return (APP_CONFIG.LABELS[group] && APP_CONFIG.LABELS[group][value]) || value || "—";
}

function labelsForArray(group, values = []) {
  return values.map((value) => labelFor(group, value)).join(", ") || "—";
}

function budgetIndex(value) {
  return APP_CONFIG.BUDGET_ORDER.indexOf(value);
}

function maturityIndex(value) {
  return APP_CONFIG.MATURITY_ORDER.indexOf(value);
}

const IDF = new Set(["75","77","78","91","92","93","94","95"]);

function getDepartmentFromCP(cp = "") {
  if (!/^\d{5}$/.test(cp)) return "";
  if (cp.startsWith("97") || cp.startsWith("98")) return cp.slice(0, 3);
  return cp.slice(0, 2);
}

function getTerritoryContext(cp = "") {
  const department = getDepartmentFromCP(cp);
  const isIDF = IDF.has(department);
  return {
    department,
    isIDF,
    isOverseas: department.startsWith("97") || department.startsWith("98"),
    label: department ? (isIDF ? "Île-de-France" : "hors Île-de-France") : "non déterminé"
  };
}

function getRegionHintFromCP(cp = "") {
  const ctx = getTerritoryContext(cp);
  if (!ctx.department) return "Recherche territoriale à confirmer : région, département, intercommunalité et éventuel syndicat d’énergie à vérifier.";
  if (ctx.isIDF) {
    return "Le site semble situé en Île-de-France : vérifier en priorité les aides régionales IDF, les dispositifs départementaux, les syndicats d’énergie et les opportunités Fonds Vert.";
  }
  if (ctx.isOverseas) {
    return "Le site semble situé en outre-mer : vérifier les règles locales, les dispositifs spécifiques et les bonifications territoriales applicables.";
  }
  return "Une vérification ciblée des aides régionales, départementales, intercommunales et des syndicats d’énergie est recommandée selon le territoire.";
}

/**
 * Retourne la zone climatique CEE (H1 / H2 / H3) depuis un code postal.
 * Source : zonage ADEME / fiches BAT standardisées
 * H1 = nord, est (froid) | H2 = ouest, centre | H3 = sud, méditerranéen
 */
function getZoneFromCP(cp = "") {
  const dept = getDepartmentFromCP(cp);
  if (!dept) return "H2"; // défaut

  const H1 = new Set([
    "02","03","08","10","21","25","26","28","39","45","51","52","54","55","57",
    "58","60","67","68","70","71","72","77","80","88","89","90","10","55","88"
  ]);
  const H3 = new Set([
    "06","11","13","20","2A","2B","30","34","66","83","84","04","05"
  ]);
  // DOM — zone H3 par convention (températures élevées)
  if (dept.startsWith("97") || dept.startsWith("98")) return "H3";
  if (H1.has(dept)) return "H1";
  if (H3.has(dept)) return "H3";
  return "H2";
}

/**
 * EcoFinancement 360° — Moteur de scoring et calcul CEE
 * Version 2.1 — Mars 2026
 *
 * FORMULE CEE RÉELLE (fiches BAT standardisées) :
 *   kWh cumac = kWh_cumac_base/m² × surface × coeff_zone × coeff_activite × coeff_bonification
 *   Prime (€)  = kWh cumac × prix_marche_CEE (€/MWh cumac) / 1000
 *
 * Toutes les valeurs kWh/m² sont des ordres de grandeur issus des fiches officielles
 * et doivent être confirmées par étude technique. Les montants finaux dépendent
 * des justificatifs réels, de la version de la fiche applicable et du prix de marché.
 */


// ── PRIX MARCHÉ CEE P6 2026-2030 ────────────────────────────────────────────
// Source : marché EMMY — fourchette indicative P6 (jan 2026)
// En €/MWh cumac (= €/1000 kWh cumac)
const CEE_PRICE = {
  low:  5.5,   // marché bas / période d'abondance
  mid:  7.0,   // valeur centrale P6 observée
  high: 9.5    // marché tendu / bonification Coup de Pouce
};

// ── SURFACES DE RÉFÉRENCE (m²) selon déclaration utilisateur ─────────────────
const SURF_REF = {
  "<500":        300,
  "500-2000":    1100,
  "2000-10000":  5000,
  "10000-50000": 25000,
  ">50000":      75000
};

// ── COEFFICIENTS DE ZONE CLIMATIQUE ──────────────────────────────────────────
// H1 = nord/est (froid) | H2 = ouest/centre | H3 = sud (chaud)
// Source : fiches BAT officielles
const ZONE_COEFF = { H1: 1.1, H2: 0.9, H3: 0.6 }; // Source officielle BAT-TH-116 ADEME/ATEE

// ── COEFFICIENTS D'ACTIVITÉ (facteur correctif selon usage) ──────────────────
// Valeurs moyennes issue des fiches BAT (chauffage/GTB/ventilation)
// Bureaux = référence 1.0 ; restauration et santé = usage intensif
const ACT_COEFF = {
  pme:          1.0,   // bureaux / tertiaire standard
  ge:           1.0,
  collectivite: 1.1,   // usage intense, horaires étendus
  etat:         1.1,
  bailleur:     0.9,   // résidentiel collectif — usage moins intense
  association:  0.95,
  copro:        0.9,
  autre:        1.0
};

// ── BASE kWh cumac / m² par type d'opération ─────────────────────────────────
// Sources : fiches BAT officielles et retours d'opérateurs CEE
// Ces valeurs sont des ordres de grandeur AVANT zone et activité
/**
 * kWh cumac BRUTS par m² — valeurs officielles fiches BAT ADEME/ATEE (mars 2026)
 * Ces valeurs sont AVANT application du coefficient de zone (×0.6 à ×1.1)
 * et AVANT Bonification Coup de Pouce (×3 à ×5 selon fiche).
 *
 * Fourchette low/high reflète :
 *   low  = usage simple / électricité / petite surface
 *   high = usage combustible / multi-usages / grande surface
 *
 * Source : fiches officielles ADEME + fiche de calcul ATEE (pdf public)
 */
/**
 * kWh cumac NETS par m² de SURFACE TOTALE du bâtiment (référence H2, usage moyen)
 *
 * Ces valeurs intègrent :
 *   — les valeurs forfaitaires officielles des fiches BAT (ADEME/ATEE mars 2026)
 *   — un ratio de couverture surfacique par type d'opération :
 *       isolation combles/murs : ~35-40% de la surface totale isolable
 *       fenêtres : ~8% de la surface totale
 *       GTB/PAC/VMC : 100% (surface chauffée ≈ surface totale)
 *
 * Le moteur multiplie ensuite ces valeurs par :
 *   surface (m²) × zone (H1=1.1 / H2=0.9 / H3=0.6) × activité × bonif × P6
 *
 * Source : fiches BAT ADEME/ATEE (pdf officiels) + fiche de calcul BAT-TH-116
 * Valeurs de référence H2 / usage moyen tertiaire
 */
const KWH_BASE = {

  // ── ISOLATION ENVELOPPE ──────────────────────────────────────────────────
  // BAT-EN-101 H2 : 1700 (élec) à 2700 (comb) kWh/m² isolé × coverage 35%
  "isolation-combles":          { low:  595, high:  945 }, // BAT-EN-101 — 1700-2700 × 35%
  "isolation-murs":             { low:  440, high:  720 }, // BAT-EN-102 — 1100-1800 × 40%
  "isolation-plancher":         { low:  240, high:  390 }, // BAT-EN-103 — 800-1300 × 30%
  "isolation-fenetres":         { low:   22, high:   48 }, // BAT-EN-104 — 280-600 × 8%
  "isolation-toiture-terrasse": { low:  420, high:  840 }, // BAT-EN-107 — 1200-2400 × 35%
  "isolation-facade":           { low:  400, high:  720 }, // BAT-EN-113 — 1000-1800 × 40%

  // ── CHAUFFAGE / PAC / ENR ────────────────────────────────────────────────
  // Valeurs AVANT Bonification Coup de Pouce (×3/×4/×5 si fossile déposé)
  // Coverage 100% — surface chauffée ≈ surface totale
  "pac-aireau":                 { low:  800, high: 1800 }, // BAT-TH-163 (janv. 2026) — ×3 fossile
  "pac-eaueau":                 { low: 1000, high: 2200 }, // BAT-TH-164 (janv. 2026) — ×4 fossile
  "geothermie":                 { low: 1400, high: 3500 }, // BAT-TH-162 (janv. 2026) — ×5 fossile
  "pac-airair":                 { low:  600, high: 1200 }, // BAT-TH-158 — valide jusqu'à 2030
  "reseau-chaleur":             { low:  900, high: 2000 }, // BAT-TH-127 — Coup de Pouce possible

  // ── GTB / RÉGULATION ────────────────────────────────────────────────────
  // BAT-TH-116 fiche calcul officielle ATEE :
  //   Bureaux cl.A H2 chauffage seul : 240 kWh cumac/m²
  //   Bureaux cl.A H2 chauffage+ECS+clim+éclairage : 550 kWh cumac/m²
  //   Commerces cl.A H2 chauffage : 520 kWh cumac/m² (valeur haute)
  "gtb":                        { low:  240, high:  550 }, // BAT-TH-116 — cl.A bureaux H2
  "regulation-intermittence":   { low:   64, high:  160 }, // BAT-TH-108 — × coverage 80%
  "optimiseur-relance":         { low:   40, high:  104 }, // BAT-TH-109 — × coverage 80%
  "variation-vitesse":          { low:   36, high:   90 }, // BAT-TH-112 — × coverage 60%
  "destratification":           { low:   45, high:  100 }, // BAT-TH-142 — × coverage 50%
  "equilibrage":                { low:   32, high:   80 }, // BAT-SE-103 — × coverage 80%

  // ── VENTILATION ──────────────────────────────────────────────────────────
  "vmc-sf":                     { low:   72, high:  162 }, // BAT-TH-125 — × coverage 90%
  "vmc-df":                     { low:  108, high:  234 }, // BAT-TH-126 — × coverage 90%

  // ── SERVICES ─────────────────────────────────────────────────────────────
  "cpe":                        { low:   80, high:  200 }, // BAT-SE-104 — variable selon contrat

  // ── RÉNOVATION GLOBALE (fiche bouquet 2026) ───────────────────────────────
  "reno-globale":               { low:  300, high:  800 }, // Fiche en cours 2026
};

// ── BONIFICATIONS "COUP DE POUCE" ────────────────────────────────────────────
// Applicable si remplacement d'un équipement fossile (charbon, fioul, gaz)
// Source : arrêtés Coup de Pouce chauffage tertiaire
const COUP_DE_POUCE_MULT = {
  "pac-aireau":   3.0,   // BAT-TH-163
  "pac-eaueau":   4.0,   // BAT-TH-164
  "geothermie":   5.0,   // BAT-TH-162
  "reseau-chaleur": 2.5, // BAT-TH-127
};

// ── UPLIFT PÉRIODE P6 (2026-2030) ────────────────────────────────────────────
const P6_UPLIFT = APP_CONFIG.CEE_PERIOD.upliftByProject || {};

// ── FONCTIONS UTILITAIRES ─────────────────────────────────────────────────────
function budgetRef(state) {
  return {
    "<50k": 40000,
    "50-200k": 120000,
    "200-500k": 350000,
    "500k-2m": 1200000,
    ">2m": 4000000
  }[state.budget] || 200000;
}

function formatRange(min, max) {
  return (
    "~ " +
    Math.round(min).toLocaleString("fr-FR") +
    " à " +
    Math.round(max).toLocaleString("fr-FR") +
    " €"
  );
}

function formatKwhRange(min, max) {
  const fmt = (n) =>
    n >= 1e6
      ? (n / 1e6).toFixed(1) + " GWh cumac"
      : n >= 1000
      ? Math.round(n / 1000) + " MWh cumac"
      : Math.round(n) + " kWh cumac";
  return fmt(min) + " à " + fmt(max);
}

// ── MOTEUR CALCUL CEE ─────────────────────────────────────────────────────────
/**
 * Calcule la prime CEE estimative pour un type d'opération donné.
 *
 * @param {object} state  — réponses utilisateur
 * @param {string} opKey  — clé dans KWH_BASE (ex. "pac-aireau", "gtb")
 * @param {boolean} hasFossileReplacement — dépose chaudière fossile confirmée
 * @returns {{ kwhLow, kwhHigh, primeLow, primeHigh, label }}
 */
function computeCeeOp(state, opKey, hasFossileReplacement = false) {
  const base = KWH_BASE[opKey];
  if (!base) return null;

  // 1. Surface de référence
  const surfM2 = SURF_REF[state.surf] || 1100;

  // 2. Zone climatique depuis code postal
  const zone = getZoneFromCP(state.cp) || "H2";
  const zoneCoeff = ZONE_COEFF[zone] || 1.0;

  // 3. Facteur activité selon type de structure
  const actCoeff = ACT_COEFF[state.struct] || 1.0;

  // 4. Bonification Coup de Pouce (si fossile déposé)
  const cpMult = hasFossileReplacement && COUP_DE_POUCE_MULT[opKey]
    ? COUP_DE_POUCE_MULT[opKey]
    : 1.0;

  // 5. Uplift P6
  const p6 = P6_UPLIFT[opKey] || APP_CONFIG.CEE_PERIOD.genericUplift || 1.0;

  // 6. kWh cumac estimés
  const kwhLow  = Math.round(base.low  * surfM2 * zoneCoeff * actCoeff * cpMult * p6);
  const kwhHigh = Math.round(base.high * surfM2 * zoneCoeff * actCoeff * cpMult * p6);

  // 7. Prime en euros
  const primeLow  = Math.round(kwhLow  * CEE_PRICE.low  / 1000);
  const primeHigh = Math.round(kwhHigh * CEE_PRICE.high / 1000);

  return {
    opKey,
    zone,
    surfM2,
    kwhLow,
    kwhHigh,
    kwhLabel: formatKwhRange(kwhLow, kwhHigh),
    primeLow,
    primeHigh,
    primeLabel: formatRange(primeLow, primeHigh),
    hasFossileReplacement,
    cpMult,
    p6
  };
}

/**
 * Mappe les types de projets déclarés vers les opKey CEE correspondants.
 */
function getOpKeysForProject(projet = [], struct = "") {
  // Mapping complet des 11 types de projets déclarés vers les opKey CEE actifs P6
  // Note : BAT-EQ-127 (LED) abrogée fév. 2026 — pas d'opKey CEE pour éclairage
  // pv, irve, biodiversite → pas de fiche BAT directe, d'autres aides prennent le relais
  const map = {
    isolation:               ["isolation-combles","isolation-murs","isolation-toiture-terrasse","isolation-fenetres"],
    chauffage:               ["pac-aireau","reseau-chaleur","pac-airair"],
    gtb:                     ["gtb","regulation-intermittence","optimiseur-relance","variation-vitesse"],
    ventilation:             ["vmc-df","vmc-sf"],
    eclairage:               ["gtb"],           // LED abrogée → orienter vers GTB (pilotage éclairage)
    pv:                      ["reseau-chaleur"], // Pas de fiche CEE PV directe → réseau chaleur si pertinent
    irve:                    [],                 // Pas de fiche CEE IRVE — aides territoriales + ADEME
    eau:                     ["cpe"],            // Récupération eau → CPE Services + audit
    biodiversite:            [],                 // Pas de fiche CEE — Fonds Vert + ADEME
    audit:                   ["cpe","equilibrage"],
    "reno-globale-tertiaire":["reno-globale","isolation-combles","isolation-murs","gtb","pac-aireau"],
    "autre-projet":          ["gtb","equilibrage"],
  };

  const keys = new Set();
  projet.forEach((p) => {
    (map[p] || []).forEach((k) => keys.add(k));
  });

  // PAC eau/eau et géothermie : ajouter si chauffage sélectionné
  if (projet.includes("chauffage")) {
    keys.add("pac-eaueau");
    keys.add("geothermie");
  }

  // Déstratification : pertinent pour locaux grande hauteur (logistique, commerce)
  if (projet.includes("chauffage") || projet.includes("gtb")) {
    keys.add("destratification");
  }

  // VMC double flux : pertinent si ventilation OU rénovation globale
  if (projet.includes("ventilation") || projet.includes("reno-globale-tertiaire")) {
    keys.add("vmc-df");
  }

  // Isolation façade : pertinent si isolation + grande surface
  if (projet.includes("isolation")) {
    keys.add("isolation-facade");
    keys.add("isolation-toiture-terrasse");
  }

  return [...keys];
}

/**
 * Calcule l'ensemble des opérations CEE pertinentes pour le profil.
 * Retourne un tableau trié par prime décroissante.
 */
function computeAllCeeOps(state) {
  const hasFossile = ["gaz","fioul","charbon"].includes(state.chauffage);
  const opKeys = getOpKeysForProject(state.projet, state.struct);

  return opKeys
    .map((key) => computeCeeOp(state, key, hasFossile))
    .filter(Boolean)
    .sort((a, b) => b.primeMid - a.primeMid);
}

/**
 * Calcule la prime CEE totale agrégée (somme des opérations).
 * Utilisé pour l'affichage du montant global dans les résultats.
 */
function computeCeeTotalRange(state) {
  const ops = computeAllCeeOps(state);
  if (!ops.length) return { label: "Non estimable", low: 0, high: 0, ops: [] };

  // On garde les 3 meilleures opérations pour éviter le double comptage
  const top = ops.slice(0, 3);
  const totalLow  = top.reduce((s, o) => s + o.primeLow,  0);
  const totalHigh = top.reduce((s, o) => s + o.primeHigh, 0);

  return {
    label: formatRange(totalLow, totalHigh),
    low:  totalLow,
    high: totalHigh,
    ops:  top
  };
}

/**
 * Fonction legacy — conservée pour compatibilité avec aid-engine.js
 * Redirige vers computeCeeOp avec la logique surface/zone/activité.
 */
function ceeRange(state, projectKey, low, high) {
  // Mapping projectKey catalog → opKey moteur
  const keyMap = {
    isolation: "isolation-combles",
    chauffage: "pac-aireau",
    gtb: "gtb",
    "reno-globale-tertiaire": "reno-globale",
    cpe: "cpe",
    geothermie: "geothermie",
  };
  const opKey = keyMap[projectKey] || projectKey;
  const result = computeCeeOp(state, opKey, false);
  if (result) return result.primeLabel;
  // Fallback sur l'ancienne méthode budget × ratio si opKey inconnu
  const base = budgetRef(state);
  const uplift = APP_CONFIG.CEE_PERIOD.upliftByProject?.[projectKey] || APP_CONFIG.CEE_PERIOD.genericUplift || 1;
  return formatRange(base * low * uplift, base * high * uplift);
}

function loanRange(min, max) {
  return (
    Math.round(min).toLocaleString("fr-FR") +
    " € à " +
    Math.round(max).toLocaleString("fr-FR") +
    " €"
  );
}

// ── SCORING 3 AXES ─────────────────────────────────────────────────────────────
function computeScores(state) {
  const matMap = { idee: 20, etude: 40, programme: 60, conception: 80, travaux: 100 };
  const maturite = matMap[state.maturite] || 0;

  // Score finançabilité
  let finance = 0;
  if (state.surf && state.surf !== "<500") finance += 20;
  if (["500k-2m", ">2m"].includes(state.budget)) finance += 25;
  else if (["200-500k", "50-200k"].includes(state.budget)) finance += 15;
  if (state.conso === "historique-3ans") finance += 25;
  else if (state.conso === "historique-1an") finance += 15;
  else if (state.conso === "partiel") finance += 7;
  if (state.projet.length >= 3) finance += 15;
  if (["collectivite", "bailleur", "etat", "association"].includes(state.struct)) finance += 15;
  if (state.projet.includes("reno-globale-tertiaire")) finance += 10;
  finance = Math.min(finance, 100);

  // Score priorité commerciale
  let prio = 0;
  if (["programme", "conception", "travaux"].includes(state.maturite)) prio += 30;
  if (state.reglementaire.length > 0 && !state.reglementaire.includes("aucune")) prio += 20;
  if (["500k-2m", ">2m"].includes(state.budget)) prio += 20;
  if (state.historique === "jamais") prio += 15;
  if (state.objectif === "conformite") prio += 15;
  prio = Math.min(prio, 100);

  return { maturite, finance, prio };
}

// ── SYNTHÈSE STRATÉGIQUE ───────────────────────────────────────────────────────
function buildStrategicSummary(state) {
  const scores = computeScores(state);
  const zone = getZoneFromCP(state.cp);
  const ceeTotal = computeCeeTotalRange(state);
  const chunks = [];

  if (scores.maturite >= 70)
    chunks.push("Le projet présente un niveau de maturité avancé.");
  else if (scores.maturite >= 40)
    chunks.push("Le projet est en phase intermédiaire et peut être structuré rapidement.");
  else
    chunks.push("Le projet est encore en amont et gagnerait à être cadré techniquement.");

  if (scores.finance >= 70)
    chunks.push("Le potentiel de mobilisation d'aides et financements est élevé au vu du budget, du profil et des données disponibles.");
  else if (scores.finance >= 40)
    chunks.push("Le potentiel de financement est réel, mais plusieurs paramètres doivent être consolidés.");
  else
    chunks.push("Le potentiel d'aides reste à confirmer, notamment sur le périmètre, les données et l'éligibilité fine.");

  if (ceeTotal.high > 0)
    chunks.push(`Le potentiel CEE estimé pour ce profil est de l'ordre de ${ceeTotal.label} (zone ${zone}, P6 2026-2030).`);

  if (scores.prio >= 70)
    chunks.push("Le dossier mérite un traitement prioritaire.");
  else if (scores.prio >= 40)
    chunks.push("Le projet peut devenir une opportunité qualifiée avec un cadrage complémentaire.");
  else
    chunks.push("Une phase de qualification reste recommandée avant d'engager un montage complet.");

  if (state.reglementaire.includes("decret-tertiaire") || state.reglementaire.includes("bacs"))
    chunks.push("Des obligations réglementaires renforcent la pertinence d'un accompagnement croisé financement + conformité.");

  chunks.push(getRegionHintFromCP(state.cp));
  return chunks.join(" ");
}

function nextRecommendedAction(state) {
  const scores = computeScores(state);
  if (scores.maturite < 40)
    return "Réaliser un cadrage technique initial, une note d'opportunité ou une étude de faisabilité avant de viser un montage d'aides complet.";
  if (scores.finance >= 70 && scores.prio >= 70)
    return "Lancer rapidement une analyse d'éligibilité détaillée, la stratégie de cumul et le calendrier de dépôt des dossiers CEE.";
  if (state.reglementaire.includes("decret-tertiaire") || state.reglementaire.includes("bacs"))
    return "Croiser la stratégie de financement avec un plan d'action réglementaire et d'exploitation — les deux sujets sont liés.";
  if (scores.finance >= 40)
    return "Consolider les données techniques, les consommations réelles, les devis et le programme pour fiabiliser le plan de financement.";
  return "Qualifier plus finement le projet avant d'engager une démarche de financement structurée.";
}

function shouldShowOperatCTA(state) {
  return state.reglementaire.includes("decret-tertiaire") || state.reglementaire.includes("bacs");
}

function shouldShowEcoEvalueCTA(state) {
  return (
    state.reglementaire.length > 0 ||
    state.objectif === "conformite" ||
    state.projet.includes("gtb")
  );
}

function normalizeRegulatorySelections(state) {
  if (state.reglementaire.includes("aucune") && state.reglementaire.length > 1)
    state.reglementaire = state.reglementaire.filter((i) => i !== "aucune");
  if (state.reglementaire.includes("ne-sait-pas") && state.reglementaire.length > 1)
    state.reglementaire = state.reglementaire.filter((i) => i !== "ne-sait-pas");
  return state;
}


let catalogCache = null;

function emptyState() {
  return {
    step: 0,
    struct: null,
    cp: "",
    sites: null,
    surf: null,
    projet: [],
    maturite: null,
    budget: null,
    objectif: null,
    reglementaire: [],
    conso: null,
    historique: null
  };
}

function emptyLead() {
  return {
    prenom: "",
    nom: "",
    email: "",
    entreprise: "",
    telephone: ""
  };
}

// Catalogue inline — fallback si le fetch échoue (CORS, URL inexistante, file://)
const CATALOG_INLINE = {"families":[{"id":"cee","name":"CEE — Certificats d'Économies d'Énergie","icon":"⚡","color":"rgba(24,180,91,.18)","border":"rgba(24,180,91,.3)","text":"#7ff5aa","disclaimer":"Logique P6 2026-2030 intégrée. Les montants restent indicatifs et dépendent notamment de la date d’engagement, des justificatifs, du dimensionnement et de l’obligé choisi.","items":[{"id":"cee-isolation","name":"Isolation combles / toitures (métro)","code":"BAT-EN-101","trigger":{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.06,"high":0.18},"desc":"Fiche BAT-EN-101 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-101"]},{"id":"cee-isolation-murs","name":"Isolation des murs (métro)","code":"BAT-EN-102","trigger":{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.06,"high":0.18},"desc":"Fiche BAT-EN-102 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-102"]},{"id":"cee-isolation-plancher","name":"Isolation d'un plancher","code":"BAT-EN-103","trigger":{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.06,"high":0.18},"desc":"Fiche BAT-EN-103 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-103"]},{"id":"cee-isolation-fenetres","name":"Fenêtre / porte-fenêtre vitrage isolant","code":"BAT-EN-104","trigger":{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.06,"high":0.18},"desc":"Fiche BAT-EN-104 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-104"]},{"id":"cee-isolation-toiture-terrasse","name":"Isolation des toitures-terrasses","code":"BAT-EN-107","trigger":{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.06,"high":0.18},"desc":"Fiche BAT-EN-107 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-107"]},{"id":"cee-isolation-dom-combles","name":"Isolation combles / toitures (DOM)","code":"BAT-EN-106","trigger":{"allOf":[{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.03,"high":0.09},"desc":"Fiche BAT-EN-106 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-106"]},{"id":"cee-isolation-dom-murs","name":"Isolation des murs (DOM)","code":"BAT-EN-108","trigger":{"allOf":[{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.03,"high":0.09},"desc":"Fiche BAT-EN-108 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-108"]},{"id":"cee-isolation-dom-solaire","name":"Réduction apports solaires toiture (DOM)","code":"BAT-EN-109","trigger":{"allOf":[{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.03,"high":0.09},"desc":"Fiche BAT-EN-109 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-109"]},{"id":"cee-isolation-dom-baies","name":"Protection baies rayonnement solaire (DOM)","code":"BAT-EN-110","trigger":{"allOf":[{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.03,"high":0.09},"desc":"Fiche BAT-EN-110 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-110"]},{"id":"cee-isolation-parieto","name":"Fenêtre vitrage pariétodynamique","code":"BAT-EN-111","trigger":{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.042,"high":0.126},"desc":"Fiche BAT-EN-111 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-111"]},{"id":"cee-isolation-reflectif","name":"Revêtements réflectifs en toiture","code":"BAT-EN-112","trigger":{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.042,"high":0.126},"desc":"Fiche BAT-EN-112 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-112"]},{"id":"cee-isolation-facade","name":"Façade rideau / semi-rideau vitrage isolant","code":"BAT-EN-113","trigger":{"projectAny":["isolation","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"isolation","low":0.042,"high":0.126},"desc":"Fiche BAT-EN-113 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Surface exacte traitée","Résistance thermique R visée","Entreprise qualifiée","Inspection COFRAC si requise","Fiche officielle : BAT-EN-113"]},{"id":"cee-pac-aireau","name":"PAC air/eau — bonif. ×3 si fossile déposé","code":"BAT-TH-163","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.1,"high":0.32},"desc":"Fiche BAT-TH-163 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-163"]},{"id":"cee-pac-eaueau","name":"PAC eau/eau ou eau glycolée/eau — bonif. ×4","code":"BAT-TH-164","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.1,"high":0.32},"desc":"Fiche BAT-TH-164 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-164"]},{"id":"cee-geothermie","name":"Système géothermique — bonif. ×5","code":"BAT-TH-162","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.1,"high":0.32},"desc":"Fiche BAT-TH-162 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-162"]},{"id":"cee-pac-airair","name":"PAC réversible air/air (jusqu'à 2030)","code":"BAT-TH-158","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.07,"high":0.224},"desc":"Fiche BAT-TH-158 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-158"]},{"id":"cee-reseau-chaleur","name":"Raccordement réseau de chaleur (Coup de Pouce possible)","code":"BAT-TH-127","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.1,"high":0.32},"desc":"Fiche BAT-TH-127 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-127"]},{"id":"cee-reseau-froid","name":"Raccordement réseau de froid","code":"BAT-TH-159","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.07,"high":0.224},"desc":"Fiche BAT-TH-159 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-159"]},{"id":"cee-plancher-chauffant","name":"Plancher chauffant hydraulique basse température","code":"BAT-TH-103","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.07,"high":0.224},"desc":"Fiche BAT-TH-103 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-103"]},{"id":"cee-radiateur-bt","name":"Radiateur basse température chauffage central","code":"BAT-TH-105","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.07,"high":0.224},"desc":"Fiche BAT-TH-105 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-105"]},{"id":"cee-recup-condensation","name":"Récupérateur de chaleur à condensation","code":"BAT-TH-110","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.07,"high":0.224},"desc":"Fiche BAT-TH-110 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-110"]},{"id":"cee-chauffe-eau-solaire","name":"Chauffe-eau solaire collectif (métro)","code":"BAT-TH-111","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.07,"high":0.224},"desc":"Fiche BAT-TH-111 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-111"]},{"id":"cee-recup-chaleur-eaux-grises","name":"Récupération chaleur eaux grises","code":"BAT-TH-154","trigger":{"allOf":[{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.05,"high":0.16},"desc":"Fiche BAT-TH-154 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-154"]},{"id":"cee-pac-electrogene","name":"PAC maintien température groupes électrogènes","code":"BAT-TH-161","trigger":{"allOf":[{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.05,"high":0.16},"desc":"Fiche BAT-TH-161 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-161"]},{"id":"cee-freecooling","name":"Freecooling eau refroidissement / climatisation","code":"BAT-TH-156","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.07,"high":0.224},"desc":"Fiche BAT-TH-156 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-TH-156"]},{"id":"cee-vmc-sf","name":"VMC simple flux à débit constant ou modulé","code":"BAT-TH-125","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.05,"high":0.12},"desc":"Fiche BAT-TH-125 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Débit d'air nominal","Classe d'efficacité","Surface traitée","Mise en service","Fiche officielle : BAT-TH-125"]},{"id":"cee-vmc-df","name":"VMC double flux avec échangeur","code":"BAT-TH-126","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.05,"high":0.12},"desc":"Fiche BAT-TH-126 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Débit d'air nominal","Classe d'efficacité","Surface traitée","Mise en service","Fiche officielle : BAT-TH-126"]},{"id":"cee-vmc-dom","name":"Ventilation mécanique (DOM)","code":"BAT-TH-132","trigger":{"allOf":[{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.025,"high":0.06},"desc":"Fiche BAT-TH-132 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Débit d'air nominal","Classe d'efficacité","Surface traitée","Mise en service","Fiche officielle : BAT-TH-132"]},{"id":"cee-gtb","name":"GTB — chauffage, ECS, clim, éclairage, auxiliaires","code":"BAT-TH-116","trigger":{"projectAny":["gtb","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.04,"high":0.14},"desc":"Fiche BAT-TH-116 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Périmètre systèmes pilotés","Classe GTB visée","Inspection COFRAC si requise","Surface concernée","Fiche officielle : BAT-TH-116"]},{"id":"cee-regulation-intermittence","name":"Régulation par programmation d'intermittence","code":"BAT-TH-108","trigger":{"projectAny":["gtb","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.04,"high":0.14},"desc":"Fiche BAT-TH-108 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Périmètre systèmes pilotés","Classe GTB visée","Inspection COFRAC si requise","Surface concernée","Fiche officielle : BAT-TH-108"]},{"id":"cee-optimiseur-relance","name":"Optimiseur de relance chauffage collectif auto-adaptatif","code":"BAT-TH-109","trigger":{"projectAny":["gtb","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.028,"high":0.098},"desc":"Fiche BAT-TH-109 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Périmètre systèmes pilotés","Classe GTB visée","Inspection COFRAC si requise","Surface concernée","Fiche officielle : BAT-TH-109"]},{"id":"cee-variation-vitesse","name":"Variation électronique de vitesse moteur asynchrone","code":"BAT-TH-112","trigger":{"projectAny":["gtb","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.028,"high":0.098},"desc":"Fiche BAT-TH-112 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Périmètre systèmes pilotés","Classe GTB visée","Inspection COFRAC si requise","Surface concernée","Fiche officielle : BAT-TH-112"]},{"id":"cee-regulation-froid-hp","name":"Régulation groupe froid haute pression flottante (métro)","code":"BAT-TH-134","trigger":{"allOf":[{"projectAny":["gtb","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.02,"high":0.07},"desc":"Fiche BAT-TH-134 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Périmètre systèmes pilotés","Classe GTB visée","Inspection COFRAC si requise","Surface concernée","Fiche officielle : BAT-TH-134"]},{"id":"cee-regulation-froid-bp","name":"Régulation groupe froid basse pression flottante (métro)","code":"BAT-TH-145","trigger":{"allOf":[{"projectAny":["gtb","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.02,"high":0.07},"desc":"Fiche BAT-TH-145 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Périmètre systèmes pilotés","Classe GTB visée","Inspection COFRAC si requise","Surface concernée","Fiche officielle : BAT-TH-145"]},{"id":"cee-destratification","name":"Déstratification d'air (métro)","code":"BAT-TH-142","trigger":{"projectAny":["gtb","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.028,"high":0.098},"desc":"Fiche BAT-TH-142 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Périmètre systèmes pilotés","Classe GTB visée","Inspection COFRAC si requise","Surface concernée","Fiche officielle : BAT-TH-142"]},{"id":"cee-co2-subcritique","name":"Installation frigorifique CO2 subcritique/transcritique","code":"BAT-EQ-117","trigger":{"allOf":[{"projectAny":["reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.015,"high":0.04},"desc":"Fiche BAT-EQ-117 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Type d'équipement","Puissance frigorifique","Fluide frigorigène","Fiche officielle : BAT-EQ-117"]},{"id":"cee-fermeture-frigo-pos","name":"Fermeture meubles frigorifiques température positive","code":"BAT-EQ-124","trigger":{"projectAny":["reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.021,"high":0.056},"desc":"Fiche BAT-EQ-124 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Type d'équipement","Puissance frigorifique","Fluide frigorigène","Fiche officielle : BAT-EQ-124"]},{"id":"cee-fermeture-frigo-neg","name":"Fermeture meubles frigorifiques température négative","code":"BAT-EQ-125","trigger":{"projectAny":["reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.021,"high":0.056},"desc":"Fiche BAT-EQ-125 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Type d'équipement","Puissance frigorifique","Fluide frigorigène","Fiche officielle : BAT-EQ-125"]},{"id":"cee-condensation-frigo","name":"Condensation frigorifique haute efficacité","code":"BAT-EQ-130","trigger":{"allOf":[{"projectAny":["reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.015,"high":0.04},"desc":"Fiche BAT-EQ-130 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Type d'équipement","Puissance frigorifique","Fluide frigorigène","Fiche officielle : BAT-EQ-130"]},{"id":"cee-meuble-frigo-perf","name":"Meuble frigorifique performant groupe intégré","code":"BAT-EQ-134","trigger":{"allOf":[{"projectAny":["reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.015,"high":0.04},"desc":"Fiche BAT-EQ-134 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Type d'équipement","Puissance frigorifique","Fluide frigorigène","Fiche officielle : BAT-EQ-134"]},{"id":"cee-recup-chaleur-froid","name":"Récupération chaleur groupe de production froid","code":"BAT-TH-139","trigger":{"allOf":[{"projectAny":["reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.015,"high":0.04},"desc":"Fiche BAT-TH-139 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Type d'équipement","Puissance frigorifique","Fluide frigorigène","Fiche officielle : BAT-TH-139"]},{"id":"cee-regulation-froid-hp-dom","name":"Régulation groupe froid HP flottante (DOM)","code":"BAT-TH-135","trigger":{"allOf":[{"projectAny":["reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.015,"high":0.04},"desc":"Fiche BAT-TH-135 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Type d'équipement","Puissance frigorifique","Fluide frigorigène","Fiche officielle : BAT-TH-135"]},{"id":"cee-lanterneaux","name":"Lanterneaux éclairage zénithal (métro)","code":"BAT-EQ-129","trigger":{"projectAny":["eclairage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.021,"high":0.056},"desc":"Fiche BAT-EQ-129 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Nombre de points lumineux","Puissance avant/après","Surface traitée","Fiche officielle : BAT-EQ-129"]},{"id":"cee-conduits-lumiere","name":"Conduits de lumière naturelle","code":"BAT-EQ-131","trigger":{"allOf":[{"projectAny":["eclairage","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.015,"high":0.04},"desc":"Fiche BAT-EQ-131 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Nombre de points lumineux","Puissance avant/après","Surface traitée","Fiche officielle : BAT-EQ-131"]},{"id":"cee-moteur-synchro","name":"Moto-variateur synchrone aimants permanents / réluctance","code":"BAT-EQ-123","trigger":{"projectAny":["gtb","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.028,"high":0.098},"desc":"Fiche BAT-EQ-123 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Périmètre systèmes pilotés","Classe GTB visée","Inspection COFRAC si requise","Surface concernée","Fiche officielle : BAT-EQ-123"]},{"id":"cee-datacenter-confinement","name":"Confinement allées froides/chaudes Data Center","code":"BAT-TH-153","trigger":{"allOf":[{"projectAny":["reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.015,"high":0.04},"desc":"Fiche BAT-TH-153 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Type d'équipement","Puissance frigorifique","Fluide frigorigène","Fiche officielle : BAT-TH-153"]},{"id":"cee-onduleur","name":"Dispositif performant alimentation sans interruption (onduleur)","code":"BAT-EQ-135","trigger":{"allOf":[{"projectAny":["gtb","reno-globale-tertiaire","autre-projet"]},{"budgetMin":"200-500k"}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.02,"high":0.07},"desc":"Fiche BAT-EQ-135 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Périmètre systèmes pilotés","Classe GTB visée","Inspection COFRAC si requise","Surface concernée","Fiche officielle : BAT-EQ-135"]},{"id":"cee-cpe-chauffage","name":"Contrat de Performance Énergétique Services — Chauffage","code":"BAT-SE-104","trigger":{"projectAny":["audit","autre-projet"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.02,"high":0.06},"desc":"Fiche BAT-SE-104 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Durée du contrat","Objectifs de performance définis","Mesures et vérification","Fiche officielle : BAT-SE-104"]},{"id":"cee-cpe","name":"Abaissement température retour réseau de chaleur","code":"BAT-SE-105","trigger":{"projectAny":["chauffage","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"chauffage","low":0.07,"high":0.224},"desc":"Fiche BAT-SE-105 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Énergie substituée","Puissance installée","COP / ETAS selon fiche","Engagement obligé AVANT devis","Fiche officielle : BAT-SE-105"]},{"id":"cee-equilibrage","name":"Réglage organes d'équilibrage installation chauffage eau chaude","code":"BAT-SE-103","trigger":{"projectAny":["gtb","reno-globale-tertiaire","autre-projet"]},"confidenceRules":[{"when":{"allOf":[{"consoAny":["historique-3ans","historique-1an"]},{"budgetMin":"50-200k"}]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"cee-range","projectKey":"gtb","low":0.028,"high":0.098},"desc":"Fiche BAT-SE-103 — Pertinence selon profil — à confirmer selon conditions techniques exactes.","checks":["Périmètre systèmes pilotés","Classe GTB visée","Inspection COFRAC si requise","Surface concernée","Fiche officielle : BAT-SE-103"]},{"id":"cee-reno-globale-tertiaire","name":"Rénovation globale bâtiment tertiaire","code":"Fiche en cours 2026","trigger":{"projectAny":["reno-globale-tertiaire"]},"confidenceRules":[{"when":{"consoAny":["historique-3ans","historique-1an"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"cee-range","projectKey":"reno-globale-tertiaire","low":0.15,"high":0.38},"desc":"Fiche Fiche en cours 2026 — Forte pertinence tertiaire — à confirmer selon conditions techniques exactes.","checks":["Programme travaux complet","Bouquet d'opérations cohérent","Études préalables","Engagement obligé AVANT devis","Fiche officielle : Fiche en cours 2026"]}]},{"id":"ademe","name":"ADEME — Fonds Chaleur & accompagnements","icon":"🌡️","color":"rgba(200,100,20,.15)","border":"rgba(200,100,20,.3)","text":"#ffb870","disclaimer":"Les aides ADEME dépendent fortement des appels à projets, des territoires et des critères techniques.","items":[{"id":"ademe-fonds-chaleur","name":"Fonds Chaleur renouvelable","trigger":{"allOf":[{"projectAny":["chauffage"]},{"structAny":["collectivite","bailleur","pme","ge","etat","association"]}]},"confidenceRules":[{"when":{"budgetAny":["50-200k","200-500k","500k-2m",">2m"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"budget-range","low":0.12,"high":0.35},"desc":"Subvention potentielle pour biomasse, géothermie, solaire thermique, récupération de chaleur et réseaux.","checks":["Étude de faisabilité","Part ENR / récupération","Puissance thermique","Schéma d’exploitation"]},{"id":"ademe-diagnostic","name":"Diagnostic / étude de faisabilité","trigger":{"projectAny":["audit"]},"confidenceRules":[{"when":{"structAny":["pme","ge","collectivite","bailleur","association","etat"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"text","value":"Selon appel ou programme"},"desc":"Aides d’ingénierie, diagnostics et études amont selon le type de porteur et le programme mobilisé.","checks":["Objet de l’étude","Cahier des charges","Programme visé","Calendrier de dépôt"]}]},{"id":"europe","name":"Fonds européens — FEDER / ELENA / LIFE","icon":"🇪🇺","color":"rgba(74,167,220,.12)","border":"rgba(74,167,220,.28)","text":"#7dd4f8","disclaimer":"Vérification indispensable des programmes régionaux, calendriers et seuils d’investissement.","items":[{"id":"europe-feder","name":"FEDER — rénovation énergétique","trigger":{"allOf":[{"structAny":["collectivite","bailleur","etat"]},{"budgetMin":"50-200k"}]},"confidenceRules":[{"when":{"budgetAny":[">2m","500k-2m"]},"value":"moyen"},{"value":"confirmer"}],"amount":{"type":"budget-range","low":0.18,"high":0.45},"desc":"Voie à examiner pour rénovations énergétiques lourdes ou projets à fort impact territorial.","checks":["Programme régional FEDER","Taux d’intervention","Calendrier de dépôt","Règles de publicité UE"]},{"id":"europe-elena","name":"ELENA — assistance technique BEI","trigger":{"allOf":[{"structAny":["collectivite","etat","bailleur"]},{"budgetAny":[">2m"]}]},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"text","value":"Financement de l’ingénierie"},"desc":"À analyser pour les programmes d’investissement importants, souvent multi-sites et avec forte composante d’assistance technique.","checks":["Volume d’investissement consolidé","Programme pluriannuel","Périmètre multi-sites","Capacité de pilotage MOA"]}]},{"id":"territorial","name":"Aides territoriales — Région, Département, Local","icon":"📍","color":"rgba(138,105,212,.12)","border":"rgba(138,105,212,.28)","text":"#c4b0f5","disclaimer":"Le niveau de confiance dépend du territoire exact et des dispositifs réellement ouverts à la date du dépôt.","items":[{"id":"territorial-regional","name":"Aides régionales énergie","trigger":{},"confidenceRules":[{"value":"moyen"}],"amount":{"type":"budget-range","low":0.04,"high":0.14},"desc":"Dispositifs régionaux d’aide à la rénovation énergétique, à l’efficacité énergétique ou à la décarbonation.","checks":["Programme régional en vigueur","Guichet compétent","Taux d’intervention","Calendrier"]},{"id":"territorial-fonds-vert","name":"Fonds Vert","trigger":{"structAny":["collectivite","etat"]},"confidenceRules":[{"when":{"budgetAny":["50-200k","200-500k","500k-2m",">2m"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"budget-range","low":0.18,"high":0.5},"desc":"Voie prioritaire pour la rénovation énergétique des bâtiments publics selon les appels ouverts.","checks":["Porteur public","Calendrier de dépôt","Co-financement","Dossier de candidature"]},{"id":"territorial-local","name":"Aides locales / syndicats d’énergie","trigger":{},"confidenceRules":[{"value":"confirmer"}],"amount":{"type":"text","value":"Variable selon territoire"},"desc":"À vérifier auprès des départements, intercommunalités, ALEC et syndicats d’énergie.","checks":["Syndicat d’énergie local","Plateforme Aides-Territoires","Règles de cumul","Contact instructeur"]}]},{"id":"bpi-national","name":"Bpifrance, ANAH & dispositifs nationaux","icon":"🏦","color":"rgba(240,192,64,.10)","border":"rgba(240,192,64,.22)","text":"#f0c040","disclaimer":"Vérifier la taille d’entreprise, l’éligibilité exacte, la forme du financement et les cumuls possibles.","items":[{"id":"bpi-diag-ecoflux","name":"Bpifrance — Diag Eco-Flux","trigger":{"structAny":["pme","ge"]},"confidenceRules":[{"value":"fort"}],"amount":{"type":"text","value":"Jusqu’à 80 % du diagnostic"},"desc":"Diagnostic de performance sur les flux énergie, matières, eau et déchets pour PME et ETI.","checks":["Taille d’entreprise","Type de site","Parcours Bpifrance","Disponibilité des données"]},{"id":"bpi-pret-vert","name":"Bpifrance — Prêt Vert","trigger":{"allOf":[{"structAny":["pme","ge"]},{"budgetMin":"50-200k"}]},"confidenceRules":[{"when":{"objectiveAny":["decarbonation","reduction-conso","valorisation"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"loan-range","min":50000,"max":5000000},"desc":"Financement des investissements liés à la transition écologique, à l’efficacité énergétique ou à la décarbonation.","checks":["Taille d’entreprise","Plan d’investissement","Capacité de remboursement","Assiette finançable"]},{"id":"bpi-pret-ee","name":"Bpifrance — Prêt Économies d’Énergie","trigger":{"allOf":[{"structAny":["pme","ge"]},{"projectAny":["chauffage","isolation","gtb","eclairage"]}]},"confidenceRules":[{"value":"moyen"}],"amount":{"type":"loan-range","min":10000,"max":500000},"desc":"Prêt orienté réduction des consommations énergétiques sur des projets ciblés.","checks":["Nature exacte des travaux","Devis ou programme","Capacité de remboursement","Éligibilité Bpifrance"]},{"id":"bpi-pret-action-climat","name":"Bpifrance — Prêt Action Climat","trigger":{"allOf":[{"structAny":["pme","ge"]},{"budgetAny":["<50k","50-200k"]}]},"confidenceRules":[{"value":"moyen"}],"amount":{"type":"loan-range","min":10000,"max":75000},"desc":"Petit financement complémentaire pour premières actions de transition et décarbonation.","checks":["Taille d’entreprise","Projet finançable","Capacité de remboursement","Calendrier"]},{"id":"anah-bailleurs","name":"ANAH — aides bailleurs / résidentiel collectif","trigger":{"requiresResidential":true},"confidenceRules":[{"when":{"structAny":["copro"]},"value":"fort"},{"value":"moyen"}],"amount":{"type":"budget-range","low":0.12,"high":0.3},"desc":"Aide à examiner uniquement en contexte résidentiel collectif ou bailleur. Exclue du tertiaire pur.","checks":["Contexte résidentiel réel","Parties communes / logements","Critères ANAH","Montage syndic ou bailleur"]}]}]};

async function loadCatalog() {
  if (catalogCache) return catalogCache;
  try {
    const response = await fetch(APP_CONFIG.CATALOG_URL, { cache: "no-store" });
    if (response.ok) {
      catalogCache = await response.json();
      return catalogCache;
    }
  } catch (e) {
    // fetch impossible → fallback catalogue inline
  }
  catalogCache = CATALOG_INLINE;
  return catalogCache;
}

function matchesValueList(selected, accepted = []) {
  if (!accepted || !accepted.length) return true;
  return accepted.includes(selected);
}

function matchesArray(selectedValues = [], accepted = []) {
  if (!accepted || !accepted.length) return true;
  return accepted.some((value) => selectedValues.includes(value));
}

function meetsBudgetMin(state, minBudget) {
  if (!minBudget) return true;
  return budgetIndex(state.budget) >= budgetIndex(minBudget);
}

function meetsMaturityMin(state, minMaturity) {
  if (!minMaturity) return true;
  return maturityIndex(state.maturite) >= maturityIndex(minMaturity);
}

function matchCriteria(criteria = {}, state) {
  if (criteria.structAny && !matchesValueList(state.struct, criteria.structAny)) return false;
  if (criteria.projectAny && !matchesArray(state.projet, criteria.projectAny)) return false;
  if (criteria.objectiveAny && !matchesValueList(state.objectif, criteria.objectiveAny)) return false;
  if (criteria.regulationAny && !matchesArray(state.reglementaire, criteria.regulationAny)) return false;
  if (criteria.consoAny && !matchesValueList(state.conso, criteria.consoAny)) return false;
  if (criteria.surfAny && !matchesValueList(state.surf, criteria.surfAny)) return false;
  if (criteria.budgetAny && !matchesValueList(state.budget, criteria.budgetAny)) return false;
  if (criteria.maturityAny && !matchesValueList(state.maturite, criteria.maturityAny)) return false;
  if (criteria.requiresResidential && !["copro","bailleur"].includes(state.struct)) return false;
  if (criteria.excludeResidential && ["copro","bailleur"].includes(state.struct)) return false;
  if (criteria.minSelectedProjects && (state.projet?.length || 0) < criteria.minSelectedProjects) return false;
  if (!meetsBudgetMin(state, criteria.budgetMin)) return false;
  if (!meetsMaturityMin(state, criteria.maturityMin)) return false;
  return true;
}

function evaluateRuleSet(ruleSet = {}, state) {
  if (ruleSet.allOf && !ruleSet.allOf.every((criteria) => matchCriteria(criteria, state))) return false;
  if (ruleSet.anyOf && !ruleSet.anyOf.some((criteria) => matchCriteria(criteria, state))) return false;
  if (!ruleSet.allOf && !ruleSet.anyOf) return matchCriteria(ruleSet, state);
  return true;
}

function resolveConfidence(item, state) {
  const rules = item.confidenceRules || [];
  for (const rule of rules) {
    if (!rule.when || evaluateRuleSet(rule.when, state)) return rule.value || "confirmer";
  }
  return "confirmer";
}

function resolveAmount(item, state) {
  const amount = item.amount || {};
  if (amount.type === "cee-range") return ceeRange(state, amount.projectKey, amount.low, amount.high);
  if (amount.type === "budget-range") return formatRange(budgetRef(state) * amount.low, budgetRef(state) * amount.high);
  if (amount.type === "loan-range") return loanRange(amount.min, amount.max);
  if (amount.type === "text") return amount.value;
  return "À préciser";
}

function resolveFamilyConfidence(items = []) {
  if (items.some((item) => item.conf === "fort")) return "fort";
  if (items.some((item) => item.conf === "moyen")) return "moyen";
  return "confirmer";
}

async function getEligibleAidFamilies(state) {
  const normalizedState = normalizeRegulatorySelections({ ...state, reglementaire:[...(state.reglementaire || [])] });
  const catalog = await loadCatalog();

  return (catalog.families || []).map((family) => {
    const eligibleItems = (family.items || [])
      .filter((item) => evaluateRuleSet(item.trigger || {}, normalizedState))
      .map((item) => ({
        id: item.id,
        name: item.name,
        code: item.code || "",
        conf: resolveConfidence(item, normalizedState),
        amount: resolveAmount(item, normalizedState),
        desc: item.desc,
        checks: item.checks || []
      }));

    if (!eligibleItems.length) return null;

    return {
      id: family.id,
      name: family.name,
      icon: family.icon,
      color: family.color,
      border: family.border,
      text: family.text,
      disclaimer: family.disclaimer,
      conf: resolveFamilyConfidence(eligibleItems),
      items: eligibleItems
    };
  }).filter(Boolean);
}

async function getChecks(state) {
  const families = await getEligibleAidFamilies(state);
  const checks = [];
  families.forEach((family) => {
    family.items.forEach((item) => {
      (item.checks || []).forEach((check) => {
        if (!checks.includes(check)) checks.push(check);
      });
    });
  });
  return checks;
}



function buildLeadPayload(state, lead, { scores, strategicSummary, nextAction, families }) {
  return {
    type_capture: "analyse_detaillee",
    outil: APP_CONFIG.BRAND_NAME,
    version: APP_CONFIG.BRAND_VERSION,
    outil_slug: APP_CONFIG.TOOL_SLUG,
    prenom: lead.prenom || "",
    nom: lead.nom || "",
    email: lead.email || "",
    entreprise: lead.entreprise || "",
    telephone: lead.telephone || "",
    type_structure: labelFor("struct", state.struct),
    code_postal: state.cp || "",
    nombre_sites: labelFor("sites", state.sites),
    surface: labelFor("surf", state.surf),
    types_projet: labelsForArray("projet", state.projet),
    maturite: labelFor("maturite", state.maturite),
    budget: labelFor("budget", state.budget),
    objectif: labelFor("objectif", state.objectif),
    obligations_reglementaires: labelsForArray("reglementaire", state.reglementaire),
    donnees_conso: labelFor("conso", state.conso),
    historique_aides: labelFor("historique", state.historique),
    score_maturite: scores.maturite,
    score_financabilite: scores.finance,
    score_priorite: scores.prio,
    synthese_strategique: strategicSummary,
    prochaine_etape: nextAction,
    aides_detectees: families.map((family) => family.name).join(" | "),
    consentement_rgpd: true,
    source: APP_CONFIG.BRAND_NAME + " - détail aides",
    page_url: window.location.href,
    date_envoi: new Date().toISOString()
  };
}


document.addEventListener("DOMContentLoaded", async function() {
  let st = emptyState();
  let lead = emptyLead();

  function el(id){ return document.getElementById(id); }
  function qsa(sel){ return Array.from(document.querySelectorAll(sel)); }

  try {
    await loadCatalog();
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

        if (key === "reglementaire") normalizeRegulatorySelections(st);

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
    const sc = computeScores(st);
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
    if (el("free-summary")) el("free-summary").textContent = buildStrategicSummary(st);
    if (el("free-next-action")) el("free-next-action").textContent = nextRecommendedAction(st);

    const bridges = el("eco-bridges");
    if (!bridges) return;
    bridges.innerHTML = "";

    if (shouldShowEcoEvalueCTA(st)) {
      const a = document.createElement("a");
      a.className = "btn btn-soft btn-sm";
      a.href = APP_CONFIG.ECOEVALUE_URL;
      a.textContent = "Compléter avec EcoEvalue 360°";
      bridges.appendChild(a);
    }

    if (shouldShowOperatCTA(st)) {
      const a = document.createElement("a");
      a.className = "btn btn-outline btn-sm";
      a.href = APP_CONFIG.OPERAT_URL;
      a.textContent = "Compléter avec EcoAssistance OPERAT";
      bridges.appendChild(a);
    }
  }

  async function renderRestitution() {
    const wrap = el("restitutionGrid");
    if (!wrap) return;
    wrap.innerHTML = "";

    const sc = computeScores(st);
    const zone = getZoneFromCP(st.cp) || "H2";
    const ceeTotal = computeCeeTotalRange(st);
    const ceeOps   = computeAllCeeOps(st);
    const families = await getEligibleAidFamilies(st);
    const checks   = await getChecks(st);

    // ── 1. Profil du projet ────────────────────────────────────────────────
    const profileBox = document.createElement("div");
    profileBox.className = "section-box";
    const profileRows = [
      ["Structure",             labelFor("struct", st.struct)],
      ["Code postal / zone",    (st.cp || "—") + " → Zone " + zone + " CEE"],
      ["Surface",               labelFor("surf", st.surf)],
      ["Types de travaux",      labelsForArray("projet", st.projet)],
      ["Obligations régl.",     labelsForArray("reglementaire", st.reglementaire)],
      ["Maturité projet",       labelFor("maturite", st.maturite)],
      ["Budget indicatif",      labelFor("budget", st.budget)],
      ["Objectif principal",    labelFor("objectif", st.objectif)],
      ["Données disponibles",   labelFor("conso", st.conso)],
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
    territory.innerHTML = "<h4>Lecture territoriale</h4><p style='font-size:13px;line-height:1.65;color:rgba(255,255,255,.78)'>"
      + getRegionHintFromCP(st.cp) + "</p>";
    wrap.appendChild(territory);

    const reco = document.createElement("div");
    reco.className = "section-box";
    reco.innerHTML = "<h4>Prochaine étape recommandée</h4><p style='font-size:13px;line-height:1.65;color:rgba(255,255,255,.78)'>"
      + nextRecommendedAction(st) + "</p>";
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
    if (el("sName")) el("sName").textContent = APP_CONFIG.STEP_NAMES[step] || "";
    if (el("qCount")) el("qCount").textContent = APP_CONFIG.QCOUNTS[step] || "";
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

    const scores = computeScores(st);
    const strategicSummary = buildStrategicSummary(st);
    const nextAction = nextRecommendedAction(st);
    const families = await getEligibleAidFamilies(st);
    const payload = buildLeadPayload(st, lead, { scores, strategicSummary, nextAction, families });

    fetch(APP_CONFIG.WEBHOOK_URL, {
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
    st = emptyState();
    lead = emptyLead();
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
    window.location.href = "mailto:" + encodeURIComponent(APP_CONFIG.CONTACT_EMAIL) + "?subject=" + encodeURIComponent("Accompagnement transition énergétique — " + APP_CONFIG.BRAND_NAME);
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

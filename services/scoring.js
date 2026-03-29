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

import { APP_CONFIG, budgetIndex } from "../config.js";
import { getRegionHintFromCP, getZoneFromCP } from "./territory-mapper.js";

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
export function budgetRef(state) {
  return {
    "<50k": 40000,
    "50-200k": 120000,
    "200-500k": 350000,
    "500k-2m": 1200000,
    ">2m": 4000000
  }[state.budget] || 200000;
}

export function formatRange(min, max) {
  return (
    "~ " +
    Math.round(min).toLocaleString("fr-FR") +
    " à " +
    Math.round(max).toLocaleString("fr-FR") +
    " €"
  );
}

export function formatKwhRange(min, max) {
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
export function computeCeeOp(state, opKey, hasFossileReplacement = false) {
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
export function computeAllCeeOps(state) {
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
export function computeCeeTotalRange(state) {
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
export function ceeRange(state, projectKey, low, high) {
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

export function loanRange(min, max) {
  return (
    Math.round(min).toLocaleString("fr-FR") +
    " € à " +
    Math.round(max).toLocaleString("fr-FR") +
    " €"
  );
}

// ── SCORING 3 AXES ─────────────────────────────────────────────────────────────
export function computeScores(state) {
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
export function buildStrategicSummary(state) {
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

export function nextRecommendedAction(state) {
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

export function shouldShowOperatCTA(state) {
  return state.reglementaire.includes("decret-tertiaire") || state.reglementaire.includes("bacs");
}

export function shouldShowEcoEvalueCTA(state) {
  return (
    state.reglementaire.length > 0 ||
    state.objectif === "conformite" ||
    state.projet.includes("gtb")
  );
}

export function normalizeRegulatorySelections(state) {
  if (state.reglementaire.includes("aucune") && state.reglementaire.length > 1)
    state.reglementaire = state.reglementaire.filter((i) => i !== "aucune");
  if (state.reglementaire.includes("ne-sait-pas") && state.reglementaire.length > 1)
    state.reglementaire = state.reglementaire.filter((i) => i !== "ne-sait-pas");
  return state;
}

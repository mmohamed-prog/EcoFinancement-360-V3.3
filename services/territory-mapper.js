const IDF = new Set(["75","77","78","91","92","93","94","95"]);

export function getDepartmentFromCP(cp = "") {
  if (!/^\d{5}$/.test(cp)) return "";
  if (cp.startsWith("97") || cp.startsWith("98")) return cp.slice(0, 3);
  return cp.slice(0, 2);
}

export function getTerritoryContext(cp = "") {
  const department = getDepartmentFromCP(cp);
  const isIDF = IDF.has(department);
  return {
    department,
    isIDF,
    isOverseas: department.startsWith("97") || department.startsWith("98"),
    label: department ? (isIDF ? "Île-de-France" : "hors Île-de-France") : "non déterminé"
  };
}

export function getRegionHintFromCP(cp = "") {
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
export function getZoneFromCP(cp = "") {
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

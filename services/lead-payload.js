import { APP_CONFIG, labelFor, labelsForArray } from "../config.js";

export function buildLeadPayload(state, lead, { scores, strategicSummary, nextAction, families }) {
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

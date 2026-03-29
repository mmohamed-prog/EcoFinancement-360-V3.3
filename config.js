export const APP_CONFIG = {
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

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function labelFor(group, value) {
  return (APP_CONFIG.LABELS[group] && APP_CONFIG.LABELS[group][value]) || value || "—";
}

export function labelsForArray(group, values = []) {
  return values.map((value) => labelFor(group, value)).join(", ") || "—";
}

export function budgetIndex(value) {
  return APP_CONFIG.BUDGET_ORDER.indexOf(value);
}

export function maturityIndex(value) {
  return APP_CONFIG.MATURITY_ORDER.indexOf(value);
}

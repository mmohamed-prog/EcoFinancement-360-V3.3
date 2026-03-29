# EcoFinancement 360° — V2

Estimateur d'aides transition énergétique pour le tertiaire et le public.  
Moteur modulaire — catalogue JSON — GitHub Pages ready.

## Arborescence

```
ecofinancement360-v2/
├─ index.html            ← page complète (SEO + hero + modal)
├─ embed.html            ← version embed autonome pour Webador / iframe
├─ style.css             ← styles partagés
├─ config.js             ← configuration (URLs, labels, CEE_PERIOD)
├─ app.js                ← logique UI (bindings, navigation, rendu)
├─ data/
│  └─ aids-catalog.json  ← catalogue des aides (trigger + règles + montants)
└─ services/
   ├─ aid-engine.js      ← moteur d'éligibilité et de calcul
   ├─ scoring.js         ← calcul des 3 scores et synthèse stratégique
   ├─ territory-mapper.js← lecture territoriale par code postal
   └─ lead-payload.js    ← construction du payload lead Formspree
```

## Déploiement GitHub Pages

1. Créer un repo GitHub (ex. `ecofinancement360`)
2. Pousser tous les fichiers à la racine
3. Activer GitHub Pages sur la branche principale
4. **Mettre à jour `CATALOG_URL` dans `config.js`** avec l'URL absolue GitHub Pages :
   ```
   CATALOG_URL: "https://VOTRE-USER.github.io/VOTRE-REPO/data/aids-catalog.json"
   ```
5. Même chose pour `embed.html` — remplacer `mmohamed-prog.github.io/ecofinancement360` par votre URL réelle
6. Tester `index.html` sur l'URL GitHub Pages (pas en `file://`)

## Intégration Webador

Utiliser `embed.html` dans un bloc HTML personnalisé Webador.  
Le fichier est autonome : modal inline, CSS inline, scripts chargés depuis GitHub Pages.

## Personnalisation

### URLs passerelles (config.js)
```js
ECOEVALUE_URL: "https://www.ecovertaconsult.com/ecoevalue-3600"
OPERAT_URL: "https://www.ecovertaconsult.com/ecoassistance-operat"
```

### Webhook lead (config.js)
```js
WEBHOOK_URL: "https://formspree.io/f/mbdznjkw"
```

### Catalogue aides (data/aids-catalog.json)
Modifier `trigger`, `confidenceRules`, `amount`, `checks` sans toucher au code UI.

### Période CEE (config.js)
```js
CEE_PERIOD: {
  label: "P6 2026-2030",
  genericUplift: 1.15,
  upliftByProject: { chauffage: 1.45, isolation: 1.10, ... }
}
```

## Points d'attention

- Le catalogue est chargé via `fetch` → tester sur vrai serveur, pas en `file://`
- Pour Webador : utiliser `embed.html` (modal inline)
- Pour SEO complet : utiliser `index.html`
- Modifier uniquement `data/aids-catalog.json` et `services/` pour faire évoluer le moteur sans toucher l'UI

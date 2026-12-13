# Himara Boutique

Plateforme commerciale et numérique complète (Himara App, Himara Kiosque, Himara Emplois, Himara Événement) avec serveur Node.js/Express (`server.ts`), interface React/Vite (`src/`), persistance PostgreSQL + fichiers (`DATA_DIR`), assistants IA Gemini côté serveur, paiements sécurisés et compilation Android (APK de test + AAB signé Google Play Store).

---

## 1. Structure du projet (à la racine)

Tous les fichiers essentiels se trouvent directement à la racine du dépôt :

- `package.json` & `package-lock.json` (gestionnaire unique : **npm**, Node.js `22.x`)
- `vite.config.ts` & `index.html`
- `server.ts` (serveur Express + Vite en dev + fichiers `dist/` en production)
- `src/` (application React TypeScript)
- `capacitor.config.json` & `assets/android-icons/` (icônes Android du logo Himara Boutique)
- `.github/workflows/build-apk.yml` (compilation automatique APK + AAB signé)
- `.env.example` & `.gitignore`

---

## 2. Déploiement sur Render

### Commandes Render
Dans le tableau de bord Render (**Web Service** · Runtime **Node**) :

- **Build Command** :
  ```bash
  npm install && npm run build
  ```
- **Start Command** :
  ```bash
  npm start
  ```
- **Health Check Path** : `/api/health`
- **Version Node** : `22.x` (configurée dans `package.json` via `"engines": { "node": "22.x" }` et `.node-version`).

Le serveur écoute automatiquement sur `process.env.PORT` (par défaut `3000`) et sur `0.0.0.0`.

---

## 3. Variables d’environnement à créer

Consultez `.env.example` pour les commentaires détaillés. Aucun secret, mot de passe ou numéro de paiement ne doit être écrit dans le dépôt.

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `NODE_ENV` | Oui (prod) | Définir à `production` sur Render |
| `PORT` | Non | Port HTTP d’écoute (`3000` par défaut, injecté par Render) |
| `DATA_DIR` | Recommandé | Dossier des données locales JSON/clés (défaut : `./.data`) |
| `DATABASE_URL` | Recommandé | URL PostgreSQL externe pour conserver les données entre redémarrages |
| `GEMINI_API_KEY` | Oui (IA) | Clé API Google Gemini côté serveur (testée automatiquement au démarrage) |
| `ADMIN_PASSCODE` | Recommandé | Mot de passe du compte Administrateur pour le premier lancement |
| `HIMARA_ADMIN_2FA_PIN` | Optionnel | Code PIN 2FA serveur (min. 6 car.) ; sinon créé lors du premier lancement |
| `ADMIN_EMAIL` | Optionnel | E-mail autorisé de l’Administrateur principal (`himaragroup01@gmail.com` par défaut) |
| `APP_URL` | Recommandé | URL HTTPS publique de votre site (ex. URL Render) |
| `CUSTOM_DOMAIN` | Optionnel | Domaine(s) personnalisé(s) séparés par des virgules |
| `HIMARA_BACKUP_SECRET` | Recommandé | Secret de chiffrement AES-256-GCM des sauvegardes |
| `HIMARA_ORDER_HMAC_SECRET` | Recommandé | Secret de signature HMAC des reçus de commande |
| `MOBILE_MONEY_PRIMARY` | Optionnel | Numéro marchand Mobile Money affiché/utilisé côté serveur |
| `SUPPORT_WHATSAPP_NUMBER` | Optionnel | Numéro WhatsApp officiel transmis au serveur |
| `STRIPE_SECRET_KEY` | Optionnel | Paiements par carte Stripe |
| `PAYPAL_CLIENT_ID` / `PAYPAL_CLIENT_SECRET` | Optionnel | Paiements PayPal Orders v2 (`PAYPAL_SANDBOX=false`) |
| `CINETPAY_API_KEY` / `CINETPAY_SITE_ID` | Optionnel | Paiements Mobile Money CinetPay |
| `FLUTTERWAVE_SECRET_KEY` | Optionnel | Paiements Flutterwave |
| `RESEND_API_KEY` | Optionnel | Envoi des alertes et e-mails transactionnels via Resend |
| `WHATSAPP_CLOUD_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` | Optionnel | Envoi WhatsApp Cloud API |
| `ALERT_WEBHOOK_URL` | Optionnel | Webhook externe d’alertes sécurité |
| `FIREBASE_WEB_API_KEY` / `FIREBASE_PROJECT_ID` | Optionnel | Auth Google / synchronisation Firestore |

### Avertissement important sur l’hébergement gratuit (`DATA_DIR` vs `DATABASE_URL`)
> **Attention :** Sur un hébergement gratuit (ex. Render Free, Koyeb Free), le système de fichiers local (`DATA_DIR`) est **éphémère** : toutes les données stockées sur disque (commandes, comptes membres, catalogue publié, journaux d’audit, identifiants locaux) sont **effacées à chaque redémarrage ou redéploiement**.
>
> Pour rendre vos données persistantes, créez une base **PostgreSQL** (Render PostgreSQL, Neon, Supabase…) et renseignez la variable `DATABASE_URL`. Si `DATABASE_URL` n’est pas configurée, l’interface Administrateur et `/status` affichent l’avertissement : **« Les données seront perdues au prochain redémarrage »**.

---

## 4. Premier lancement & Création de l’Administrateur (`ADMIN_PASSCODE`)

1. Dans les variables d’environnement de votre hébergeur (ou dans `.env` en local), définissez :
   - `ADMIN_PASSCODE` avec un mot de passe robuste d’au moins **6 caractères** ;
   - Optionnellement `ADMIN_EMAIL` (sinon `himaragroup01@gmail.com`).
2. Démarrez le serveur et ouvrez votre boutique dans le navigateur, puis rendez-vous sur l’espace Administrateur privé : `#edifice-prive-himara` (ou `/edifice-prive-himara`).
3. Renseignez :
   - **Adresse e-mail Administrateur autorisée** ;
   - **Facteur 1** : saisissez la valeur de `ADMIN_PASSCODE` ;
   - **Facteur 2 (2FA)** : choisissez votre **Code PIN 2FA** personnel (minimum 6 caractères ou chiffres).
4. Validez : le serveur hache et enregistre vos identifiants (dans `DATA_DIR` et dans PostgreSQL si `DATABASE_URL` est configurée) et ouvre votre session Administrateur 2FA.
5. Ensuite, si vous souhaitez modifier vos identifiants, utilisez l’onglet **Système / Sécurité** du panneau Administrateur. *(Si `ADMIN_PASSCODE` n’a pas été défini dans l’environnement, le premier visiteur autorisé peut initialiser mot de passe + PIN 2FA directement depuis le formulaire.)*

---

## 5. Supervision (`/status` et `/api/health`)

- **Page lisible par un humain** : `GET /status`
  Affiche l’état en clair du **serveur**, de la **base de données**, des **fournisseurs IA**, de l’**e-mail** et des **paiements**, ainsi que les causes exactes de refus éventuels retournées par les fournisseurs.
- **Vérification JSON** : `GET /api/health`
  Indique l’état du serveur, l’état PostgreSQL et la présence ou l’absence de chaque clé (`presente` / `absente`, sans jamais divulguer aucune valeur secrète).

---

## 6. Créer l’application Android (APK de test & AAB signé Play Store)

Le projet intègre **Capacitor 8**, les icônes Android générées depuis le logo de Himara Boutique (`assets/android-icons/`), le nom d’application **Himara Boutique**, un mode **HTTPS uniquement** (`cleartext: false`, `network_security_config.xml`) et le workflow GitHub Actions `.github/workflows/build-apk.yml` (Node 22 + Java 21).

### Étape 1 : Configurer l’adresse HTTPS du serveur sur GitHub
Dans votre dépôt GitHub : **Settings > Secrets and variables > Actions > Variables**, créez :
- `SERVER_URL` : l’URL **HTTPS** publique de votre serveur déployé (ex. `https://votre-app.onrender.com`).
  *Note : toute adresse non HTTPS (`http://...`) est refusée par sécurité.*

### Étape 2 : (Pour Google Play Store) Ajouter les secrets de signature AAB
Si vous souhaitez également produire le bundle `.aab` signé pour le Play Store, ajoutez dans **Settings > Secrets and variables > Actions > Secrets** :
- `ANDROID_KEYSTORE_BASE64` : votre fichier `.jks` / `.keystore` encodé en Base64 (`base64 -w 0 mon-keystore.jks`)
- `ANDROID_KEYSTORE_PASSWORD` : mot de passe du keystore
- `ANDROID_KEY_ALIAS` : alias de la clé
- `ANDROID_KEY_PASSWORD` : mot de passe de la clé

### Étape 3 : Lancer la compilation sur GitHub Actions
1. Poussez votre code sur la branche `main` (ou allez dans l’onglet **Actions** sur GitHub > **Build Android APK & Signed AAB** > **Run workflow**).
2. Le workflow vérifie que tous les fichiers sont à la racine, compile le frontend avec Node 22, configure Capacitor avec `SERVER_URL` (HTTPS uniquement), injecte les icônes **Himara Boutique** et compile avec Java 21 :
   - **Artefact 1** : `himara-boutique-apk-test` (`.apk` de test prêt à installer sur Android) ;
   - **Artefact 2** : `himara-boutique-aab-playstore` (`.aab` signé pour Google Play Store, généré dès que les 4 secrets de signature sont renseignés).

---

## 7. Démarrage rapide en local

```bash
cp .env.example .env
# Renseignez au minimum GEMINI_API_KEY et ADMIN_PASSCODE dans .env
npm install
npm run build
npm start
```

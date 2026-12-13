import type { LegalPageContent } from '../types/himara';

export const HIMARA_OFFICIAL_EMBLEM_PATH = '/assets/aistudio/1795844495881_241050f6.jpg';

export const OFFICIAL_LEGAL_CHECKBOX_LABEL =
  "J'ai lu et accepté le règlement intérieur et contrat de Himara Boutique";

export const LEGAL_CHARTER_VERSION = 'v4.0 · 9 décembre 2026';

export const HIMARA_GROUP_ENTITY_NOTICE =
  "Himara Boutique (« L’Okapi du Monde ») est une entité commerciale et numérique officielle de Himara Group, dirigée par son fondateur Fabrice Mwepu. Elle est structurée en quatre branches complémentaires : Himara App, Himara Kiosque, Himara Emplois et Himara Événement.";

export const CHARTER_LEGAL_PAGES: LegalPageContent[] = [
  {
    slug: 'reglement-interieur',
    title: 'Règlement intérieur général (Pour tous sans exception)',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Préambule — Présentation de Himara Boutique & Himara Group',
        body: "Himara Boutique (« L’Okapi du Monde ») est l’une des entités officielles de Himara Group, créée et dirigée par Fabrice Mwepu. Elle réunit quatre branches complémentaires au service du public congolais et international : (1) Himara App, dédiée aux applications mobiles, bureautiques et web ; (2) Himara Kiosque, dédiée aux livres numériques et imprimés, mémoires, musiques, films, œuvres d’art et articles éditoriaux ; (3) Himara Emplois, dédiée à la publication d’offres d’emploi et aux candidatures ; et (4) Himara Événement, dédiée à l’organisation, la promotion et la billetterie sécurisée d’événements.",
      },
      {
        heading: 'Article 1 — Caractère universel et obligatoire sans exception',
        body: "Le présent Règlement intérieur général s’applique pleinement et sans aucune exception à toute personne physique ou morale qui visite, consulte, achète, vend, publie, recrute, postule ou collabore sur Himara Boutique : clients, acheteurs, auteurs, développeurs, vendeurs, titulaires de boutiques, organisateurs d’événements, employeurs, candidats à l’emploi, partenaires, visiteurs et membres de l’administration.",
      },
      {
        heading: 'Article 2 — Valeur de signature électronique par case à cocher',
        body: "Conformément à la législation congolaise sur le commerce électronique (Loi n° 20/017 relative aux télécommunications et aux technologies de l’information et de la communication), aux Actes Uniformes de l’OHADA et à la Loi type de la CNUDCI sur les signatures électroniques, la signature manuscrite est remplacée par la case à cocher placée à côté de la mention : « J'ai lu et accepté le règlement intérieur et contrat de Himara Boutique ». Le fait de cocher cette case avant toute commande, création de boutique ou soumission partenaire vaut consentement libre, éclairé, signature juridique pleine et engagement contractuel opposable.",
      },
      {
        heading: 'Article 3 — Conformité aux lois nationales (RDC / OHADA) et internationales',
        body: "Toute activité exercée sur Himara Boutique doit respecter scrupuleusement les lois de la République démocratique du Congo, le droit commercial général de l’OHADA, ainsi que les conventions et normes internationales applicables : protection du consommateur, loyauté des transactions, propriété intellectuelle (Convention de Berne et traités de l’OMPI), protection des données personnelles, lutte contre le blanchiment de capitaux et la fraude financière, droit du travail (Code du Travail congolais et conventions de l’OIT) et protection absolue des mineurs (Convention relative aux droits de l’enfant).",
      },
      {
        heading: 'Article 4 — Interdictions formelles et tolérance zéro',
        body: "Sont strictement interdits sur l’ensemble des quatre branches : (a) la publication d’œuvres piratées, plagiées ou contrefaites ; (b) la mise en ligne de logiciels malveillants, virus, logiciels espions ou fichiers non conformes à leur empreinte SHA-256 ; (c) les fausses offres d’emploi ou toute exigence illégale de frais d’inscription, de dossier ou de recrutement auprès des candidats ; (d) les escroqueries, faux justificatifs de paiement, usurpations d’identité ou collectes de codes secrets (PIN, OTP, mots de passe) ; (e) tout contenu haineux, diffamatoire, violent, pornographique ou illicite.",
      },
      {
        heading: 'Article 5 — Transparence financière et sécurité des paiements',
        body: "Avant toute confirmation de paiement sur Himara Boutique, le nom exact du bénéficiaire officiel (HIMARA GROUP · Fabrice MWEPU ou Portail Marchand agréé) est affiché de façon claire. Aucun collaborateur ni aucune intelligence artificielle de Himara Group n’est autorisé à demander votre code PIN Mobile Money, votre code OTP bancaire ou votre mot de passe. Toute transaction génère un dossier serveur traçable donnant lieu à un Reçu officiel PDF pour le client ou à un Accusé de réception officiel PDF pour le partenaire.",
      },
      {
        heading: 'Article 6 — Surveillance et sanction automatique par nos intelligences artificielles',
        body: "L’ensemble des intelligences artificielles officielles de Himara Boutique (King, Wonder, Boss, Mr Kwiti Messagerie, Mr Kwiti Assistance, Mr Kwiti Innovation et le Studio IA Boutique) est tenu de respecter ce Règlement intérieur général et tous les contrats de branche, de les faire absolument respecter par chaque utilisateur et d’appliquer des sanctions automatiques dès la détection d’une infraction. Toute tentative de contournement, de fraude, d’escroquerie ou de violation des lois entraîne immédiatement le blocage de l’action ou du contenu, la notification motivée de l’article violé, l’enregistrement horodaté d’une sanction au registre d’audit et, selon la gravité, la suspension ou le bannissement soumis à la décision souveraine de l’Administrateur.",
      },
      {
        heading: 'Article 7 — Autorité de modération, droit applicable et règlement des litiges',
        body: "L’Administrateur fondateur de Himara Group dispose d’un pouvoir permanent de contrôle, de suspension et de retrait de tout contenu ou compte non conforme. En cas de différend, les parties privilégient une résolution amiable rapide via le Centre d’aide ou par écrit à himaragroup01@gmail.com. À défaut d’accord amiable dans un délai de trente (30) jours, le litige relève du droit congolais, des Actes Uniformes OHADA applicables et des juridictions compétentes de Kinshasa (RD Congo), sans préjudice des règles impératives de protection du consommateur du pays de résidence de l’acheteur.",
      },
    ],
  },
  {
    slug: 'contrat-achat-vente',
    title: "Contrat général d'Achat et de Vente (Clients & Vendeurs)",
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Article 1 — Objet et entité contractante',
        body: "Le présent Contrat régit toute opération d’achat et de vente réalisée sur Himara Boutique, entité de Himara Group, entre un Acheteur (client particulier ou professionnel) et un Vendeur / Créateur partenaire (éditeur, développeur, libraire, artiste ou organisateur), sous l’encadrement technique et juridique de Himara Boutique.",
      },
      {
        heading: 'Article 2 — Formation du contrat et consentement par case à cocher',
        body: "Avant toute validation de commande ou de paiement, l’Acheteur doit impérativement cocher la case : « J'ai lu et accepté le règlement intérieur et contrat de Himara Boutique ». Cette case à cocher tient lieu de signature électronique valide et rend fermes le prix affiché, la description de l’article ou du billet et les conditions de livraison.",
      },
      {
        heading: 'Article 3 — Obligations du Vendeur lors de la mise en vente',
        body: "Le Vendeur garantit qu’il détient tous les droits de propriété ou de commercialisation sur les biens numériques ou physiques proposés. Il s’engage à afficher des prix sincères (en USD, avec équivalent indicatif CDF ou EUR), une description fidèle, les prérequis techniques exacts et à livrer sans délai l’article ou le service conforme à la fiche publiée.",
      },
      {
        heading: 'Article 4 — Paiement, reçu officiel PDF et livraison',
        body: "Le paiement s’effectue exclusivement par les canaux officiels connectés au serveur (M-Pesa, IllicoCash, Airtel Money, Orange Money, Afrimoney, Visa, Mastercard ou PayPal). Dès la validation gratuite ou la confirmation du règlement sur le serveur, l’Acheteur obtient son Reçu officiel téléchargeable en format PDF et l’accès immédiat à ses téléchargements, licences ou billets QR Code.",
      },
      {
        heading: 'Article 5 — Protection du consommateur, garantie de conformité et remboursement',
        body: "Conformément aux principes nationaux et internationaux de protection du consommateur, tout fichier endommagé, lien rompu, billet annulé ou article matériellement non conforme ouvre droit à un remplacement sans frais ou à un remboursement intégral après vérification dans un délai maximal de sept (7) jours ouvrés suivant la réclamation auprès du support officiel (himaragroup01@gmail.com ou page Contact).",
      },
      {
        heading: 'Article 6 — Répartition des ventes, commissions et reversements',
        body: "Sur chaque vente valablement encaissée, la part nette revenant au Vendeur est de 85 % en formule Standard (15 % de frais de plateforme) ou de 75 % en formule Accompagnement VIP (25 % incluant mise en avant prioritaire dans les vitrines VVIP/VIP). Les retraits sont versés sur le numéro Mobile Money ou compte déclaré dès le seuil de 20 $ atteint, sous 24 heures ouvrées après vérification de l’absence de litige.",
      },
      {
        heading: 'Article 7 — Sanctions automatiques en cas de fraude achat ou vente',
        body: "Toute transmission de fausse référence de transfert, tentative de rétrofacturation abusive après téléchargement, contrefaçon ou non-livraison délibérée est automatiquement bloquée par le serveur et les IA de contrôle, entraînant une sanction immédiate, la rétention conservatoire des fonds litigieux et l’ouverture d’une procédure de suspension définitive.",
      },
    ],
  },
  {
    slug: 'contrat-partenariat-app',
    title: 'Contrat de partenariat — Branche Himara App',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Article 1 — Parties et objet du partenariat',
        body: "Le présent Contrat est conclu entre Himara Boutique (entité de Himara Group, branche Himara App) et le Partenaire Développeur ou Éditeur de logiciels. Il fixe les règles de publication, de vérification de sécurité, de distribution et de rémunération des applications Android (APK/AAB), Windows, macOS, Linux et Web/PWA.",
      },
      {
        heading: 'Article 2 — Sécurité logicielle, empreinte SHA-256 et règle Apple iOS',
        body: "Le Partenaire s’engage à ne déposer que des logiciels sains, exempts de virus, chevaux de Troie, logiciels espions ou collectes abusives de données. Chaque exécutable déposé est accompagné de son empreinte cryptographique SHA-256 vérifiée. Pour iPhone et iPad (iOS), aucun fichier IPA n’est hébergé directement : seul le lien officiel App Store et le Bundle ID vérifiable sont autorisés.",
      },
      {
        heading: 'Article 3 — Propriété intellectuelle et licence utilisateur',
        body: "Le Partenaire demeure seul propriétaire du code source, de la marque et des droits sur son application (Convention de Berne et lois nationales sur le droit d’auteur). Il accorde à Himara Boutique un mandat non exclusif de distribution mondiale et à chaque acheteur une licence personnelle d’utilisation conforme au tarif affiché.",
      },
      {
        heading: 'Article 4 — Conditions financières et Accusé de réception PDF',
        body: "L’hébergement de la fiche et le contrôle SHA-256 initial sont gratuits. Le Partenaire choisit la formule de commission de 15 % (85 % nets reversés) ou 25 % (75 % nets reversés avec visibilité VIP). Chaque soumission validée par la case à cocher génère immédiatement un Accusé de réception officiel PDF portant la référence de la branche Himara App.",
      },
      {
        heading: 'Article 5 — Modération, conformité IA et sanctions automatiques',
        body: "L’assistant Boss et le moteur de conformité Himara vérifient le respect des permissions déclarées, de l’intégrité SHA-256 et de la loyauté des fiches. Toute altération malveillante, usurpation d’application tierce ou violation du Règlement intérieur entraîne le retrait immédiat du logiciel, la sanction automatique du compte partenaire et le blocage des reversements frauduleux.",
      },
    ],
  },
  {
    slug: 'contrat-partenariat-kiosque',
    title: 'Contrat de partenariat — Branche Himara Kiosque',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Article 1 — Parties et objet éditorial',
        body: "Le présent Contrat lie Himara Boutique (entité de Himara Group, branche Himara Kiosque) au Partenaire Auteur, Chercheur, Éditeur, Artiste ou Libraire pour la diffusion et la vente de livres numériques (PDF/EPUB), ouvrages imprimés, mémoires, thèses, œuvres musicales, films, photographies d’art et créations culturelles.",
      },
      {
        heading: 'Article 2 — Originalité, anti-plagiat et attribution gratuite ISBN-13 / HIM-DROITS',
        body: "Le Partenaire certifie sur l’honneur être l’auteur légitime ou le titulaire des droits patrimoniaux de l’œuvre déposée (Ordonnance-loi n° 86-033 et Convention de Berne). Himara Boutique attribue gratuitement (0 $) un identifiant ISBN-13 et un certificat de traçabilité anti-plagiat HIM-DROITS. Tout plagiat, vol littéraire ou publication sans autorisation est sanctionné automatiquement et retiré sans préavis.",
      },
      {
        heading: 'Article 3 — Droits patrimoniaux, visibilité et boutiques partenaires',
        body: "Le Partenaire conserve l’intégralité de ses droits d’auteur et peut ouvrir gratuitement sa propre boutique dédiée dans l’Espace vendeur (lien /#boutique/<slug>). Il perçoit 85 % du prix net (commission 15 %) ou 75 % (commission 25 % avec promotion VIP sur les vitrines de l’accueil).",
      },
      {
        heading: 'Article 4 — Accusé de réception PDF et signature par case à cocher',
        body: "Le consentement au présent Contrat et au Règlement intérieur général est matérialisé par la case à cocher : « J'ai lu et accepté le règlement intérieur et contrat de Himara Boutique ». Dès l’envoi de l’œuvre ou de l’ouverture de la boutique, le Partenaire télécharge son Accusé de réception officiel en format PDF.",
      },
    ],
  },
  {
    slug: 'contrat-partenariat-emplois',
    title: 'Contrat de partenariat — Branche Himara Emplois',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Article 1 — Parties et objet du partenariat recrutement',
        body: "Le présent Contrat est établi entre Himara Boutique (entité de Himara Group, branche Himara Emplois) et tout Partenaire Recruteur (entreprise, ONG, institution, cabinet ou employeur indépendant) publiant une offre d’emploi, de stage ou de mission sur la plateforme.",
      },
      {
        heading: 'Article 2 — Conformité au Code du Travail et gratuité absolue pour les candidats',
        body: "Conformément au Code du Travail de la RD Congo et aux conventions fondamentales de l’Organisation Internationale du Travail (OIT), toute offre publiée doit être réelle, licite et non discriminatoire. Il est strictement interdit d’exiger aux candidats le moindre paiement, frais de dossier, frais de formation préalable ou dépôt d’argent pour accéder à un emploi. Toute infraction détectée par nos IA déclenche une sanction automatique immédiate et le blocage de l’annonce.",
      },
      {
        heading: 'Article 3 — Protection des données personnelles des candidats',
        body: "Les CV, diplômes, lettres de motivation, coordonnées et vidéos reçus via Himara Emplois sont strictement confidentiels. Le Partenaire Recruteur s’engage à ne les utiliser que pour l’évaluation du poste publié et à ne jamais les revendre, diffuser publiquement ou utiliser à des fins étrangères au recrutement.",
      },
      {
        heading: 'Article 4 — Accusé de réception officiel PDF et engagement par case à cocher',
        body: "Avant toute publication d’offre ou dépôt de candidature, la case à cocher « J'ai lu et accepté le règlement intérieur et contrat de Himara Boutique » vaut signature électronique obligatoire. L’employeur comme le candidat obtiennent immédiatement leur Accusé de réception officiel téléchargeable au format PDF.",
      },
    ],
  },
  {
    slug: 'contrat-partenariat-evenement',
    title: 'Contrat de partenariat — Branche Himara Événement',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Article 1 — Parties et objet événementiel',
        body: "Le présent Contrat régit les relations entre Himara Boutique (entité de Himara Group, branche Himara Événement) et le Partenaire Organisateur (promoteur culturel, conférencier, formateur, entreprise ou institution) utilisant la plateforme pour promouvoir un événement et émettre des billets officiels QR Code (code HIM-EVT).",
      },
      {
        heading: 'Article 2 — Sécurité publique, autorisations légales et sincérité de la billetterie',
        body: "Le Partenaire Organisateur assume l’entière responsabilité des autorisations administratives, sécuritaires et sanitaires du lieu d’accueil (présentiel ou hybride). Il garantit la véracité des dates, horaires, intervenants, capacités d’accueil et catégories de billets (Gratuit, Standard, VIP, VVIP), ainsi que la conformité aux lois sur le droit à l’image et la sécurité du public.",
      },
      {
        heading: 'Article 3 — Report, annulation et remboursement des participants',
        body: "En cas de report ou d’annulation d’un événement, le Partenaire s’engage à en informer sans délai Himara Boutique et les détenteurs de billets. Lorsque la loi ou la politique de remboursement l’exige, les sommes collectées non reversées sont prioritairement affectées au remboursement des acheteurs de bonne foi.",
      },
      {
        heading: 'Article 4 — Reversements, signature électronique et Accusé de réception PDF',
        body: "Les recettes nettes de billetterie (après déduction de la commission de 15 % Standard ou 25 % VIP choisie) sont versées selon le calendrier convenu vers le compte Mobile Money ou bancaire déclaré. La validation de la case à cocher tient lieu de signature du présent Contrat et produit immédiatement l’Accusé de réception officiel PDF.",
      },
    ],
  },
  {
    slug: 'mentions-legales',
    title: 'Mentions légales',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: false,
    sections: [
      {
        heading: 'Identité de l’entité et du Groupe',
        body: "Himara Boutique (« L’Okapi du Monde ») est l’une des entités officielles de Himara Group, fondée et dirigée par Fabrice Mwepu en République démocratique du Congo avec rayonnement international. Elle regroupe quatre branches : Himara App, Himara Kiosque, Himara Emplois et Himara Événement.",
      },
      {
        heading: 'Coordonnées officielles et support',
        body: "Portail principal : adresse active de la boutique · Courriel administratif : himaragroup01@gmail.com · Support & Mobile Money officiel : affichés dynamiquement depuis la configuration sécurisée du serveur.",
      },
    ],
  },
  {
    slug: 'conditions-utilisation',
    title: "Conditions d'utilisation",
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Portée des quatre branches',
        body: "L’accès et l’usage des quatre branches de Himara Boutique (Himara App, Himara Kiosque, Himara Emplois et Himara Événement) impliquent le respect permanent du Règlement intérieur général et des lois applicables.",
      },
      {
        heading: 'Accès aux téléchargements et billets',
        body: "Toute commande validée débloque l’accès personnel aux produits, reçus PDF et billets QR Code. Toute cession illicite, revente non autorisée ou falsification de document est sanctionnée automatiquement.",
      },
    ],
  },
  {
    slug: 'confidentialite',
    title: 'Politique de confidentialité et protection des données',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: false,
    sections: [
      {
        heading: 'Collecte loyale et minimisation des données',
        body: "Himara Boutique ne collecte que les informations strictement nécessaires à la facturation, à l’émission des Reçus PDF et Accusés de réception PDF, à l’exécution des commandes et à la mise en relation sur Himara Emplois. Conformément aux normes internationales de protection des données, tout utilisateur peut demander la rectification ou la suppression de ses données à himaragroup01@gmail.com.",
      },
    ],
  },
  {
    slug: 'remboursement',
    title: 'Politique de remboursement',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: false,
    sections: [
      {
        heading: 'Garantie acheteur et délai de traitement',
        body: "Tout article défectueux, fichier inaccessible, double débit ou événement annulé donne droit à un remplacement immédiat ou un remboursement intégral via le moyen de paiement utilisé, sur simple signalement accompagné du Reçu officiel PDF.",
      },
    ],
  },
  {
    slug: 'droits-auteur',
    title: "Droits d'auteur & Certificats HIM-DROITS",
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Protection internationale et anti-plagiat',
        body: "Toutes les créations publiées sur Himara Boutique sont protégées par les lois nationales et la Convention de Berne. Chaque ouvrage ou article Kiosque reçoit gratuitement un ISBN-13 Himara et une référence HIM-DROITS.",
      },
    ],
  },
  {
    slug: 'securite-applications',
    title: 'Sécurité des applications & SHA-256',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Contrôle cryptographique et règle Apple iOS',
        body: "Tout binaire Android (APK/AAB) ou ordinateur (EXE/MSI/DMG/DEB) fait l’objet d’une empreinte SHA-256 vérifiée. Pour iPhone et iPad, seul le lien officiel App Store est autorisé.",
      },
    ],
  },
  {
    slug: 'commissions-retraits',
    title: 'Commissions et retraits partenaires',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: true,
    sections: [
      {
        heading: 'Formules 15 % Standard et 25 % VIP',
        body: "Les partenaires choisissent librement entre 15 % (85 % nets reversés) et 25 % (75 % nets reversés avec promotion VIP). Les retraits sont disponibles dès 20 $ sous 24h ouvrées vers Mobile Money (+243…).",
      },
    ],
  },
  {
    slug: 'cookies',
    title: 'Politique relative aux cookies et stockage local',
    version: LEGAL_CHARTER_VERSION,
    updatedAt: '09/12/2026',
    requireAcceptanceBeforeContract: false,
    sections: [
      {
        heading: 'Usage technique exclusif',
        body: "Le stockage local du navigateur sert uniquement à conserver votre panier, vos brouillons, vos reçus et vos préférences de langue ou de devise sans pistage publicitaire tiers.",
      },
    ],
  },
];

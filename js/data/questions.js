/* =========================================================================
   DONNÉES DE VOTE — CHAPITRES I & II (31 QUESTIONS · PRÊT POUR 60–70)
   =========================================================================
   FORMATS SUPPORTÉS :
   1. `type: 'nominees'` — Grille photo des 9 nominés (optionnel : `nicknames`, `nominees`, `image`)
   2. `type: 'duos'`     — Cartes duo split-screen (`choices: [{ keys: ['a','b'], label, sub }]`)
   3. `type: 'choices'`  — Cartes texte élégantes (optionnel : `key` pour afficher la mini-photo ronde)
   ========================================================================= */

export const VOTE_CHAPTERS = [
  {
    id: 'sport',
    num: 'Chapitre I',
    short: 'Chap. I · Sport',
    title: 'Sport & Compétition',
    subtitle: 'Terrain, salle, running et mauvaise foi sportive.'
  },
  {
    id: 'groupe',
    num: 'Chapitre II',
    short: 'Chap. II · Groupe',
    title: 'Vie de Groupe & Caractère',
    subtitle: 'Les grands classiques, les habitudes cultes et les vérités qui fâchent.'
  }
];

export const VOTE_QUESTIONS = [
  /* -----------------------------------------------------------------------
     CHAPITRE I — SPORT & COMPÉTITION (12 QUESTIONS)
     ----------------------------------------------------------------------- */
  {
    id: 'foot_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Le Ballon Rond',
    title: 'Meilleur joueur de football',
    desc: 'Qui a régné sur le terrain cette année entre finesse, pressing et buts décisifs ?',
    emoji: '⚽',
    defaultHint: 'Illustration Football',
    nicknames: {
      yohann: 'L’élégance',
      mathias: 'El Pistolero',
      mateo: 'Le joueur technique',
      jujumax: 'L’endurant',
      maxime: 'La vitesse',
      calvas: 'La brute',
      simon: 'La bête',
      maris: 'Le moteur',
      marilou: 'Gros biceps'
    }
  },
  {
    id: 'paire_foot_2026',
    chapter: 'sport',
    type: 'duos',
    badge: 'Chapitre I · Duo de Choc',
    title: 'Meilleure paire en 2vs2 au football',
    desc: 'Quel duo fait trembler tout le terrain dès que les équipes tombent ?',
    emoji: '🤝',
    defaultHint: 'Illustration Duo 2vs2',
    choices: [
      { keys: ['mathias', 'mateo'], label: 'Mathias × Mateo', sub: 'Le duo Narbonnais' },
      { keys: ['maxime', 'yohann'], label: 'Maxime × Yohann', sub: 'Vitesse & élégance' },
      { keys: ['mathias', 'maxime'], label: 'Mathias × Maxime', sub: 'Attaque totale' },
      { keys: ['yohann', 'mateo'], label: 'Yohann × Mateo', sub: 'Technique & vision' },
      { keys: ['simon', 'marilou'], label: 'Simon × Marilou', sub: 'Chien et chat' },
      { keys: ['calvas', 'jujumax'], label: 'Calvas × Julien-Maxime', sub: 'Le duo improbable parisien' },
      { keys: ['mathias', 'jujumax'], label: 'Mathias × Julien-Maxime', sub: 'Le duo dominicain' }
    ]
  },
  {
    id: 'babyfoot_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Baby-Foot',
    title: 'Meilleur joueur au baby-foot',
    desc: 'Roulettes interdites ou frappes chirurgicales : qui commande les barres sans pitié ?',
    emoji: '⚽',
    defaultHint: 'Illustration Baby-Foot'
  },
  {
    id: 'padel_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Padel',
    title: 'Meilleur joueur de padel',
    desc: 'Vitre, vibora et smash par 3 : qui est le vrai patron de la piste cette année ?',
    emoji: '🏓',
    defaultHint: 'Illustration Padel',
    nicknames: {
      simon: 'Le coach officiel'
    }
  },
  {
    id: 'beach_fort_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Beach-Volley',
    title: 'Plus fort au beach-volley',
    desc: 'Plongeons dans le sable, blocs propres et attaques imparables : le roi du filet.',
    emoji: '🏐',
    defaultHint: 'Illustration Beach-Volley'
  },
  {
    id: 'beach_nul_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Beach-Volley',
    title: 'Plus nul au beach-volley',
    desc: 'Services dans le filet, réceptions improbables et mauvaise foi sous le soleil.',
    emoji: '🏖️',
    defaultHint: 'Illustration Sable'
  },
  {
    id: 'pongiste_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Tennis de Table',
    title: 'Meilleur pongiste',
    desc: 'Effets coupés, top-spins et nerfs d’acier à la table : qui tient la raquette d’or ?',
    emoji: '🏓',
    defaultHint: 'Illustration Ping-Pong'
  },
  {
    id: 'flechettes_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Précision',
    title: 'Meilleur joueur aux fléchettes',
    desc: 'Triple 20 sous pression ou fléchette dans le mur : qui a le bras le plus sûr ?',
    emoji: '🎯',
    defaultHint: 'Illustration Fléchettes'
  },
  {
    id: 'bowling_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Bowling',
    title: 'Meilleur joueur au bowling',
    desc: 'Strikes en série, effets maîtrisés et célébrations dignes d’une finale mondiale.',
    emoji: '🎳',
    defaultHint: 'Illustration Bowling'
  },
  {
    id: 'salle_regulier_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Musculation',
    title: 'Plus régulier à la salle',
    desc: 'Jamais d’excuse, toujours présent sous les barres du 1er janvier au 31 décembre.',
    emoji: '🏋️',
    defaultHint: 'Illustration Salle'
  },
  {
    id: 'course_longue_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Endurance',
    title: 'Meilleur coureur longue distance',
    desc: 'Kilomètres avalés, cardio infini et allure métronomique quand tout le monde lâche.',
    emoji: '🏃',
    defaultHint: 'Illustration Running'
  },
  {
    id: 'randonneur_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Montagne',
    title: 'Plus grand randonneur de l’année',
    desc: 'Dénivelé positif, sommets avalés et sac à dos toujours prêt pour l’aventure.',
    emoji: '⛰️',
    defaultHint: 'Illustration Randonnée'
  },

  /* -----------------------------------------------------------------------
     CHAPITRE II — VIE DE GROUPE & CARACTÈRE (19 QUESTIONS)
     ----------------------------------------------------------------------- */
  {
    id: 'maladroit_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Maladresse',
    title: 'Award du plus maladroit',
    desc: 'Chutes improbables, verres renversés et gaffes légendaires accumulées cette année.',
    emoji: '🍌',
    defaultHint: 'Illustration Maladresse'
  },
  {
    id: 'cuisinier_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Gastronomie',
    title: 'Meilleur cuisinier du groupe',
    desc: 'Celui ou celle à qui l’on confie les fourneaux les yeux fermés pour sauver le repas.',
    emoji: '👨‍🍳',
    defaultHint: 'Illustration Cuisine'
  },
  {
    id: 'retard_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Ponctualité',
    title: 'Personne la plus en retard',
    desc: '« J’arrive dans 5 minutes » envoyé alors que la douche n’est même pas encore prise.',
    emoji: '⏰',
    defaultHint: 'Illustration Retard'
  },
  {
    id: 'rat_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Trésorerie',
    title: 'Award du plus gros rat',
    desc: 'Experts du centime près, des Lydia oubliés et des économies de bout de chandelle.',
    emoji: '🐀',
    defaultHint: 'Illustration Économie'
  },
  {
    id: 'drole_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Humour',
    title: 'Personne la plus drôle',
    desc: 'Vannes qui tombent toujours juste, répartie naturelle et fous rires garantis.',
    emoji: '😂',
    defaultHint: 'Illustration Humour'
  },
  {
    id: 'forceur_2026',
    chapter: 'groupe',
    type: 'choices',
    badge: 'Chapitre II · Insistance',
    title: 'Award du plus gros forceur',
    desc: 'Chacun sa spécialité pour ne jamais lâcher l’affaire. Qui mérite le trophée en 2026 ?',
    emoji: '📢',
    defaultHint: 'Illustration Forceur',
    choices: [
      { key: 'mathias', label: 'Mathias', sub: 'Pour lancer un Fortnite' },
      { key: 'mateo', label: 'Mateo', sub: 'Manger au Pacific' },
      { key: 'marilou', label: 'Marilou', sub: 'Pour ses animés' },
      { key: 'simon', label: 'Simon', sub: 'Envers les sœurs et cousines de ses amis' },
      { key: 'mathias', label: 'Mathias', sub: 'Farmer des awards en Thaïlande (RP clochard pour gagner l’award du clodo)' }
    ]
  },
  {
    id: 'fantome_messages_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Communication',
    title: 'Personne qui ne répond jamais aux messages',
    desc: 'Vu il y a 3 jours, réponse prévue l’année prochaine (ou jamais).',
    emoji: '👻',
    defaultHint: 'Illustration Fantôme'
  },
  {
    id: 'doberman_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Caractère',
    title: 'Award du doberman du groupe',
    desc: 'Toujours prêt à mordre sur un débat, une action litigieuse ou une provocation.',
    emoji: '🐕',
    defaultHint: 'Illustration Doberman'
  },
  {
    id: 'gentil_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Bienveillance',
    title: 'Personne la plus gentille',
    desc: 'Toujours là pour rendre service, arranger tout le monde et garder la bonne humeur.',
    emoji: '💛',
    defaultHint: 'Illustration Gentillesse'
  },
  {
    id: 'pire_conducteur_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Route',
    title: 'Pire conducteur de voiture',
    desc: 'Trajectoires créatives, freinages tardifs et passagers agrippés à la poignée.',
    emoji: '🚗',
    defaultHint: 'Illustration Conduite'
  },
  {
    id: 'gros_mangeur_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Appétit',
    title: 'Award du plus gros mangeur',
    desc: 'Pacific, KFC, BK, McDo…',
    emoji: '🍔',
    defaultHint: 'Illustration Appétit'
  },
  {
    id: 'tetu_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Caractère',
    title: 'Award du plus têtu',
    desc: 'Même face à une preuve vidéo en 4K, impossible de lui faire lâcher son point de vue.',
    emoji: '🐂',
    defaultHint: 'Illustration Têtu'
  },
  {
    id: 'pire_cuisinier_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Cuisine',
    title: 'Celui qui cuisine le moins bien',
    desc: 'Pâtes trop cuites, poêle qui fume et commandes Uber Eats en urgence.',
    emoji: '🔥',
    defaultHint: 'Illustration Cuisine'
  },
  {
    id: 'romantique_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Cœur',
    title: 'Personne la plus romantique',
    desc: 'Petites attentions, grands gestes et âme de poète assumée (ou cachée).',
    emoji: '🌹',
    defaultHint: 'Illustration Romantisme'
  },
  {
    id: 'mauvais_perdant_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Fair-Play',
    title: 'Plus mauvais perdant',
    desc: 'C’est la faute du terrain, du vent, de la manette ou de l’arbitre — jamais la sienne.',
    emoji: '😤',
    defaultHint: 'Illustration Mauvais Perdant'
  },
  {
    id: 'tete_en_lair_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Mémoire',
    title: 'Award de la personne la plus tête en l’air',
    desc: 'Clés oubliées, affaires perdues et questions posées deux minutes après la réponse.',
    emoji: '☁️',
    defaultHint: 'Illustration Tête en l’air'
  },
  {
    id: 'voiture_squattee_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Taxi Officiel',
    title: 'Personne à qui on utilise tout le temps la voiture',
    desc: 'Le chauffeur officiel du groupe : toujours sollicité pour les sorties et les retours.',
    emoji: '🔑',
    defaultHint: 'Illustration Voiture'
  },
  {
    id: 'bavard_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Débit Vocal',
    title: 'Award du plus bavard',
    desc: 'Impossible d’en placer une : histoires à tiroirs et vocaux de 6 minutes.',
    emoji: '🗣️',
    defaultHint: 'Illustration Bavard'
  },
  {
    id: 'desorganise_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Logistique',
    title: 'Personne la moins organisée',
    desc: 'Valise faite 10 minutes avant le départ et planning 100 % improvisation.',
    emoji: '🌀',
    defaultHint: 'Illustration Organisation'
  }
];

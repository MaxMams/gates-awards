/* =========================================================================
   DONNÉES DE VOTE — CÉRÉMONIE COMPLÈTE 2026 (5 CHAPITRES · 94 QUESTIONS)
   =========================================================================
   FORMATS SUPPORTÉS :
   1. `type: 'nominees'` — Grille photo des 10 nominés (optionnel : `nicknames`, `nominees`, `image`)
   2. `type: 'duos'`     — Cartes photo carrées split-screen (`choices: [{ keys: ['a','b'], label, sub }]`)
   3. `type: 'choices'`  — Cartes photos plein cadre (`key`, `keys`, `photo`, `emoji`, `media`, `label`, `sub`)
   ========================================================================= */

export const VOTE_CHAPTERS = [
  {
    id: 'sport',
    num: 'Chapitre I',
    short: 'Chap. I · Sport',
    title: 'Sport & Compétition',
    subtitle: 'Terrain, salle, running, sommets et mauvaise foi sportive.'
  },
  {
    id: 'groupe',
    num: 'Chapitre II',
    short: 'Chap. II · Groupe',
    title: 'Vie de Groupe & Caractère',
    subtitle: 'Les habitudes légendaires, les dossiers et les vérités qui fâchent.'
  },
  {
    id: 'anecdotes',
    num: 'Chapitre III',
    short: 'Chap. III · 2026',
    title: 'Anecdotes, Répliques & Délire 2026',
    subtitle: 'Les phrases cultes, bêtises, galères et moments improbables de l’année.'
  },
  {
    id: 'soirees',
    num: 'Chapitre IV',
    short: 'Chap. IV · Soirées',
    title: 'Soirées, Voyages & Gaming',
    subtitle: 'Passeports, descente, boîtes de nuit, manettes et souvenirs collectifs.'
  },
  {
    id: 'finale',
    num: 'Chapitre V',
    short: 'Chap. V · Finale',
    title: 'Les Prix Majeurs & Finale',
    subtitle: 'Les récompenses ultimes de cette Édition 4.'
  }
];

export const VOTE_QUESTIONS = [
  /* -----------------------------------------------------------------------
     CHAPITRE I — SPORT & COMPÉTITION (22 QUESTIONS)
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
      marilou: 'Gros biceps',
      laurianne: ''
    }
  },
  {
    id: 'foot_nul_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Pieds Carrés',
    title: 'Award du plus nul au football en 2026',
    desc: 'Pieds carrés, contrôles américains et vendanges devant le but.',
    emoji: '🥅',
    defaultHint: 'Illustration Football'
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
    defaultHint: 'Illustration Padel'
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
    id: 'gros_biceps_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Puissance',
    title: 'Award de la personne qui a les plus gros biceps',
    desc: 'Qui impose le respect rien qu’en retroussant les manches cette année ?',
    emoji: '💪',
    defaultHint: 'Illustration Biceps',
    nicknames: {
      marilou: 'Favorite indiscutable'
    }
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
  {
    id: 'ekiden_leucate_2026',
    chapter: 'sport',
    type: 'choices',
    badge: 'Chapitre I · Relais Officiel',
    title: 'Award du plus emblématique à l’Ekiden de Port-Leucate',
    desc: 'Entre chrono, panache et ambiance de relais, qui a le plus marqué l’Ekiden de Port-Leucate ?',
    emoji: '🏅',
    defaultHint: 'Illustration Ekiden',
    choices: [
      { key: 'jujumax', label: 'Julien-Maxime', sub: '' },
      { key: 'calvas', label: 'Calvas', sub: '' },
      { key: 'maxime', label: 'Maxime', sub: '' },
      { key: 'yohann', label: 'Yohann', sub: '' },
      { key: 'mateo', label: 'Mateo', sub: '' },
      { key: 'mathias', label: 'Mathias', sub: '' }
    ]
  },
  {
    id: 'grande_sassiere_2026',
    chapter: 'sport',
    type: 'choices',
    badge: 'Chapitre I · Haute Altitude',
    title: 'Award du randonneur le plus emblématique à l’Aiguille de la Grande Sassière',
    desc: 'À 3 747 m d’altitude dans les Alpes, qui incarne le mieux l’expédition de la Grande Sassière ?',
    emoji: '🏔️',
    defaultHint: 'Illustration Grande Sassière',
    choices: [
      { key: 'yohann', label: 'Yohann', sub: '' },
      { key: 'simon', label: 'Simon', sub: '' },
      { key: 'maxime', label: 'Maxime', sub: '' },
      { key: 'mateo', label: 'Mateo', sub: '' }
    ]
  },
  {
    id: 'petanque_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Boulodrome',
    title: 'Meilleur joueur de pétanque de 2026',
    desc: 'Carreaux propres, pointage au millimètre et sang-froid au cochonnet.',
    emoji: '⚪',
    defaultHint: 'Illustration Pétanque'
  },
  {
    id: 'skieur_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Sports d’Hiver',
    title: 'Award du meilleur skieur de 2026',
    desc: 'Pistes noires avalées, carving maîtrisé et style impeccable en station.',
    emoji: '⛷️',
    defaultHint: 'Illustration Ski'
  },
  {
    id: 'tricheur_sport_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Fair-Play Relatif',
    title: 'Award du plus gros tricheur en sport',
    desc: 'Fautes tactiques, balles jugées dehors au feeling et règles réinventées en plein match.',
    emoji: '🃏',
    defaultHint: 'Illustration Tricheur'
  },
  {
    id: 'chambreur_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Trash-Talk',
    title: 'Award du plus grand chambreur',
    desc: 'Célébrations appuyées, petites phrases bien placées et chambrage sans relâche.',
    emoji: '😏',
    defaultHint: 'Illustration Chambrage'
  },
  {
    id: 'pire_cardio_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Souffle Court',
    title: 'Award de celui qui a le moins bon cardio',
    desc: 'Mains sur les genoux au bout de cinq minutes et demande de pause eau immédiate.',
    emoji: '🫁',
    defaultHint: 'Illustration Cardio'
  },
  {
    id: 'pronostiqueur_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Coupe du Monde 2026',
    title: 'Meilleur pronostiqueur de l’année 2026',
    desc: 'Spécial Coupe du monde 2026 — où Maxime a terminé 1er de la ligue, rien que ça.',
    emoji: '🔮',
    defaultHint: 'Pronos CDM 2026',
    nicknames: {
      maxime: '1er de la ligue CDM 2026'
    }
  },

  /* -----------------------------------------------------------------------
     CHAPITRE II — VIE DE GROUPE & CARACTÈRE (33 QUESTIONS)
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
    id: 'depensier_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Carte Bleue',
    title: 'Award du plus grand dépensier',
    desc: 'Achats impulsifs, tournées sans compter et carte bleue qui chauffe en permanence.',
    emoji: '💳',
    defaultHint: 'Illustration Dépensier'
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
    id: 'genereux_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Grand Cœur',
    title: 'Award de la personne la plus généreuse',
    desc: 'Toujours prêt à régaler, dépanner ou partager sans jamais compter.',
    emoji: '🎁',
    defaultHint: 'Illustration Générosité'
  },
  {
    id: 'mytho_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Affabulation',
    title: 'Award du plus gros mytho de 2026',
    desc: 'Histoires inventées, exagérations XXL et excuses improbables.',
    emoji: '🤥',
    defaultHint: 'Illustration Mytho'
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
    id: 'fast_food_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Livraison Express',
    title: 'Award du plus grand consommateur de fast-food',
    desc: 'Abonné à vie aux commandes Uber Eats, KFC, BK et McDo.',
    emoji: '🍟',
    defaultHint: 'Illustration Fast-Food'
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
    id: 'raler_plaint_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Râleur Officiel',
    title: 'Award de celui qui se plaint le plus en 2026',
    desc: 'Trop chaud, trop froid, trop loin, fatigué… râle pour tout et pour rien.',
    emoji: '😮‍💨',
    defaultHint: 'Illustration Râleur'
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
    id: 'meilleur_pate_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Gastronomie & Régals',
    title: 'Award du meilleur pâté de 2026',
    desc: 'Terroir, casse-croûte royal et tartines légendaires : qui règne sur le pâté cette année ?',
    emoji: '🥖',
    defaultHint: 'Illustration Pâté'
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
    badge: 'Chapitre II · Fair-Play & Sang Chaud',
    title: 'Award du plus gros rageux / mauvais perdant',
    desc: 'Incapable d’accepter la défaite, trouve toujours une excuse ou pète un câble.',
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
    id: 'langues_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Polyglotte Officiel',
    title: 'Award de celui qui ne veut pas être compris',
    desc: 'En parlant toutes les langues (russe, italien...)',
    emoji: '🌍',
    defaultHint: 'Illustration Langues'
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
  },
  {
    id: 'etudes_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Académie',
    title: 'Award de la personne ayant suivi les études les plus longues et exigeantes',
    desc: 'Partiels interminables, mémoires et nuits blanches : qui décroche la palme académique ?',
    emoji: '🎓',
    defaultHint: 'Illustration Études'
  },
  {
    id: 'chomeur_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Temps Libre',
    title: 'Award du plus gros chômeur de 2026',
    desc: 'Emploi du temps ultra aéré, grasses matinées en série et disponibilité 24h/24.',
    emoji: '🛋️',
    defaultHint: 'Illustration Chômeur'
  },
  {
    id: 'accro_telephone_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Temps d’Écran',
    title: 'Award du plus accro à son téléphone',
    desc: 'Batterie toujours branchée, notifications non-stop et regard scotché à l’écran.',
    emoji: '📱',
    defaultHint: 'Illustration Téléphone'
  },
  {
    id: 'flemmard_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Mode Éco',
    title: 'Award du plus gros flemmard',
    desc: 'Spécialiste du « on verra demain » et champion olympique du moindre effort.',
    emoji: '🦥',
    defaultHint: 'Illustration Flemme'
  },
  {
    id: 'moins_vu_2026',
    chapter: 'groupe',
    type: 'choices',
    badge: 'Chapitre II · Apparition Rare',
    title: 'Award de la personne qu’on a vue le moins souvent en 2026',
    desc: 'Entre voyages, études et agendas chargés, qui a joué les invités surprises cette année ?',
    emoji: '🕵️',
    defaultHint: 'Illustration Apparition Rare',
    choices: [
      { key: 'yohann', label: 'Yohann', sub: '' },
      { key: 'mathias', label: 'Mathias', sub: '' },
      { key: 'simon', label: 'Simon', sub: '' },
      { key: 'maxime', label: 'Maxime', sub: '' },
      { key: 'mateo', label: 'Mateo', sub: '' }
    ]
  },
  {
    id: 'mieux_sape_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Fashion Week',
    title: 'Award du mieux sapé de 2026',
    desc: 'Tenues soignées, paires propres et allure impeccable à chaque sortie.',
    emoji: '👔',
    defaultHint: 'Illustration Style'
  },
  {
    id: 'bouc_moustache_2026',
    chapter: 'groupe',
    type: 'choices',
    badge: 'Chapitre II · Duel Style',
    title: 'Award du plus beau bouc / moustache',
    desc: 'Duel au sommet de la pilosité faciale 2026 : qui porte le mieux le bouc / la moustache ?',
    emoji: '🥸',
    defaultHint: 'Duel Bouc / Moustache',
    choices: [
      { key: 'mathias', label: 'Mathias', sub: '' },
      { key: 'yohann', label: 'Yohann', sub: '' }
    ]
  },
  {
    id: 'plus_en_couple_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Vie Sentimentale',
    title: 'Award de celui qui s’est mis le plus de fois en couple en 2026',
    desc: 'Nouvelles idylles, officialisations express et cœur toujours en mouvement cette année.',
    emoji: '💞',
    defaultHint: 'Illustration Couple'
  },
  {
    id: 'revendeur_vinted_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Business Colis',
    title: 'Award du plus grand revendeur d’articles Vinted',
    desc: 'Colis scotchés à la chaîne, négociations serrées et évaluations 5 étoiles.',
    emoji: '📦',
    defaultHint: 'Illustration Vinted'
  },
  {
    id: 'peteur_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Gaz à Effet de Serre',
    title: 'Award du plus gros péteur du groupe',
    desc: 'Celui qui lâche les pires caisses sans aucune retenue et enfume toute la pièce (ou la voiture) en 2026.',
    emoji: '💨',
    defaultHint: 'Illustration Péteur'
  },

  /* -----------------------------------------------------------------------
     CHAPITRE III — ANECDOTES, RÉPLIQUES & DÉLIRE 2026 (11 QUESTIONS)
     ----------------------------------------------------------------------- */
  {
    id: 'replique_2026',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Punchlines',
    title: 'Réplique de l’année 2026',
    desc: 'Quelle phrase culte restera gravée dans la légende du groupe pour toute l’année 2026 ?',
    emoji: '💬',
    defaultHint: 'Illustration Réplique',
    choices: [
      { key: 'jujumax', label: '« C’est qui qui a réservé la chambre ? C’est Bibi ! »', sub: 'Julien-Maxime — au Panama', video: './videos/bibi.mp4' },
      { key: 'simon', label: '« Ben Glan »', sub: 'Simon — Coupe du monde 2026, Ben Glan le voyant', video: './videos/ben_glan.mp4' },
      { key: 'simon', label: '« Adam »', sub: 'Simon — avec l’accent québécois', video: './videos/adam.mp4' },
      { key: 'maxime', label: '« Maxime, un super coach »', sub: 'La cliente de l’Espace Beach — été 2026', video: './videos/super_coach.mp4' },
      { key: 'mathias', label: '« Zébi »', sub: 'Mathias', video: './videos/zebi.mp4' },
      { key: 'mateo', label: '« Non Yuki, non gros »', sub: 'Mateo', video: './videos/non_yuki.mp4' },
      { key: 'mathias', label: '« Les choses simples les gars, les choses simples. »', sub: 'Mathias — au Panama', video: './videos/choses_simples.mp4' }
    ]
  },
  {
    id: 'son_2026',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Bande-Son',
    title: 'Son de l’année 2026',
    desc: 'Quel son mythique a tourné en boucle et marqué les esprits cette année ?',
    emoji: '🎵',
    defaultHint: 'Illustration Son',
    choices: [
      { key: 'jujumax', label: '« Jujumax au Panama »', sub: 'Julien-Maxime' },
      { key: 'maxime', label: '« Maxime positionné en faux 9 »', sub: 'Maxime' },
      { key: 'mathias', label: '« Mathias en Thaïlande »', sub: 'Mathias' }
    ]
  },
  {
    id: 'video_2026',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Cinéma & Archives',
    title: 'Vidéo de l’année 2026',
    desc: 'Quelle pépite vidéo de cette année mérite l’Oscar suprême ?',
    emoji: '🎬',
    defaultHint: 'Illustration Vidéo',
    choices: [
      { key: 'simon', label: '« Allez mon Yohann »', sub: 'Simon', video: './videos/allez_mon_yohann.mp4', winners: ['simon'] },
      { keys: ['simon', 'maxime'], label: '« La trace de main de Simon sur le dos de Maxime à l’escalade »', sub: 'Simon & Maxime', video: './videos/escalade_main.mp4', winners: ['simon', 'maxime'] },
      { key: 'mathias', label: '« Mathias au sprint »', sub: 'Mathias', video: './videos/mathias_sprint.mp4', winners: ['mathias'] },
      { key: 'mathias', label: '« L’imitation de Mathias »', sub: 'Mathias', video: './videos/mathias_imitation.mp4', winners: ['mathias'] },
      { key: 'simon', label: '« L’interview de Simon »', sub: 'Simon', video: './videos/simon_interview.mp4', winners: ['simon'] }
    ]
  },
  {
    id: 'connerie_2026',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Bêtises',
    title: 'Pire connerie de l’année 2026',
    desc: 'Mauvaises idées assumées, improvisations douteuses et prises de risques légendaires.',
    emoji: '🚨',
    defaultHint: 'Illustration Connerie',
    choices: [
      { key: 'mathias', label: 'Mathias', sub: 'Fuit un contrôleur SNCF' },
      { key: 'mateo', label: 'Mateo', sub: 'La triche au drive de Auchan' },
      { key: 'mathias', label: 'Mathias', sub: 'Baignade interdite en Thaïlande, à deux doigts de l’expulsion' }
    ]
  },
  {
    id: 'galere_2026',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Loi de Murphy',
    title: 'Plus grosse galère de 2026',
    desc: 'Quand tout dérape loin de la maison : quelle péripétie décroche la palme de la poisse ?',
    emoji: '🩹',
    defaultHint: 'Illustration Galère',
    choices: [
      { key: 'mathias', label: 'Mathias', sub: 'Tombe malade et finit à l’hôpital au Panama' },
      { keys: ['mathias', 'maxime', 'jujumax'], label: 'Mathias, Maxime & Julien-Maxime', sub: 'Pneu de voiture crevé dès le 2ᵉ jour au Panama' },
      { key: 'maxime', label: 'Maxime', sub: 'Bloqué à l’aéroport de Madrid à cause de son passeport russe' }
    ]
  },
  {
    id: 'embrouille_2026',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Drama',
    title: 'Meilleure / Plus grosse embrouille de 2026',
    desc: 'Les tensions et moments électriques qui ont secoué le groupe cette année.',
    emoji: '⚡',
    defaultHint: 'Illustration Embrouille',
    choices: [
      { key: 'yohann', label: 'Yohann & Aurélie', sub: 'Fin du couple' },
      { keys: ['mathias', 'jujumax'], label: 'Mathias & Julien-Maxime', sub: 'Petite embrouille au Panama parce que Julien-Maxime ne voulait pas faire venir des Latinas' }
    ]
  },
  {
    id: 'insolite_2026',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Scénario Improbable',
    title: 'Award insolite 2026',
    desc: 'Les événements les plus inattendus de l’année : si on l’avait prédit au 1er janvier, personne n’y aurait cru.',
    emoji: '✨',
    defaultHint: 'Illustration Insolite',
    choices: [
      { key: 'maxime', label: 'Maxime', sub: 'Croise son ex Lysa au ski à Font-Romeu et lui reparle' },
      { keys: ['maxime', 'jujumax', 'mathias'], label: 'Maxime, Julien-Maxime & Mathias', sub: 'Partent tous les trois à l’autre bout de la planète' },
      { keys: ['maxime', 'yohann'], label: 'Maxime & Yohann', sub: 'Retravaillent ensemble tout l’été juillet-août' },
      { key: 'mateo', label: 'Mateo', sub: 'S’achète une nouvelle voiture' },
      { key: 'simon', label: 'Simon', sub: 'Date une Chinoise en fin d’année' },
      { key: 'mathias', label: 'Mathias', sub: 'Passe à la télé sur TF1 en tant que douanier' },
      { key: 'calvas', label: 'Calvas', sub: 'Faillit pécho une Italienne 10/10' },
      { keys: ['maxime', 'mathias'], winners: ['maxime', 'mathias'], label: 'Maxime & Mathias (Prime)', sub: 'Raflent tout au Panama et à Punta Cana en faisant des bails' }
    ]
  },
  {
    id: 'troll_pranker_2026',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Catégorie Spéciale',
    title: 'Award du plus gros pranker de l’année 2026',
    desc: 'Un scrutin parfaitement objectif et totalement ouvert pour désigner le maître du prank.',
    emoji: '🃏',
    defaultHint: 'Illustration Pranker',
    choices: [
      { key: 'mateo', label: 'Mateo', sub: '' },
      { key: 'mateo', label: 'Matéo Freemont', sub: '' },
      { key: 'mateo', label: 'Non Yuki, non gros', sub: '' },
      { key: 'mateo', label: 'Mataio', sub: '' }
    ]
  },
  {
    id: 'plus_grande_deception_2026',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Désillusion',
    title: 'Award de la plus grande déception de 2026',
    desc: 'Les gros coups durs, trahisons et désillusions de l’année (prix collectif / hors nominés).',
    emoji: '💔',
    defaultHint: 'Illustration Déception',
    choices: [
      { image: './questions/fortnite_2026.jpg', emoji: '🎮', label: 'Fortnite', sub: 'Suppression du mode Fortnite OG' }
    ]
  },
  {
    id: 'sosies_2026',
    chapter: 'anecdotes',
    type: 'nominees',
    badge: 'Chapitre III · Multivers 2026',
    title: 'Award de celui qui a eu le plus de sosies en 2026',
    desc: 'Les apparitions improbables et doubles officiels croisés aux quatre coins de l’année.',
    emoji: '👯',
    defaultHint: 'Sosie officiel'
  },
  {
    id: 'photographe_2026',
    chapter: 'anecdotes',
    type: 'nominees',
    badge: 'Chapitre III · Archives & Paparazzi',
    title: 'Meilleur photographe du groupe',
    desc: 'Celui qui dégaine son téléphone 24h/24 pour immortaliser tous les moments cultes et les pires dossiers de l’année.',
    emoji: '📸',
    defaultHint: 'Illustration Photographe'
  },

  /* -----------------------------------------------------------------------
     CHAPITRE IV — SOIRÉES, VOYAGES & GAMING (15 QUESTIONS)
     ----------------------------------------------------------------------- */
  {
    id: 'globe_trotter_2026',
    chapter: 'soirees',
    type: 'choices',
    badge: 'Chapitre IV · Passeport Tamponné',
    title: 'Plus gros globe-trotter de l’année 2026',
    desc: 'Kilomètres en avion, décalages horaires et valises jamais vraiment rangées.',
    emoji: '✈️',
    defaultHint: 'Illustration Voyages',
    choices: [
      { key: 'maxime', label: 'Maxime', sub: 'Panama, République Dominicaine' },
      { key: 'jujumax', label: 'Julien-Maxime', sub: 'Panama, République Dominicaine, Madrid' },
      { key: 'mathias', label: 'Mathias', sub: 'Panama, République Dominicaine, Thaïlande' },
      { key: 'yohann', label: 'Yohann', sub: '' },
      { key: 'mateo', label: 'Mateo', sub: '' },
      { key: 'calvas', label: 'Calvas', sub: '' },
      { key: 'simon', label: 'Simon', sub: '' },
      { key: 'maris', label: 'Maris', sub: '' },
      { key: 'marilou', label: 'Marilou', sub: '' },
      { key: 'laurianne', label: 'Laurianne', sub: '' }
    ]
  },
  {
    id: 'buveur_2026',
    chapter: 'soirees',
    type: 'nominees',
    badge: 'Chapitre IV · Comptoir',
    title: 'Plus gros buveur (de binouze)',
    desc: 'Qui tient le mieux la cadence des tournées quand les verres s’enchaînent ?',
    emoji: '🍺',
    defaultHint: 'Illustration Binouze'
  },
  {
    id: 'plus_bourre_2026',
    chapter: 'soirees',
    type: 'nominees',
    badge: 'Chapitre IV · Hors Limite',
    title: 'Award de la personne qui a été la plus bourrée en 2026',
    desc: 'Lendemains très compliqués, dossiers mémorables et soirées en mode pilote automatique.',
    emoji: '🥴',
    defaultHint: 'Illustration Soirée Arrosée'
  },
  {
    id: 'sorties_boite_2026',
    chapter: 'soirees',
    type: 'nominees',
    badge: 'Chapitre IV · Nightlife',
    title: 'Award de celui qui sort le plus en boîte',
    desc: 'Carré VIP, fermetures à l’aube et présence quasi hebdomadaire sur la piste.',
    emoji: '🪩',
    defaultHint: 'Illustration Boîte de Nuit'
  },
  {
    id: 'plus_gros_baiseur_2026',
    chapter: 'soirees',
    type: 'nominees',
    badge: 'Chapitre IV · Tableau de Chasse',
    title: 'Award du plus gros baiseur de 2026',
    desc: 'Charme ravageur, conquêtes et légende nocturne : qui repart avec le titre 2026 ?',
    emoji: '🔥',
    defaultHint: 'Illustration Séduction'
  },
  {
    id: 'plus_conquetes_2026',
    chapter: 'soirees',
    type: 'nominees',
    badge: 'Chapitre IV · Conquêtes 2026',
    title: 'Award de celui qui a eu le plus de conquêtes en 2026',
    desc: 'Embrasser, faire des bails avec des meufs, etc.',
    emoji: '💋',
    defaultHint: 'Illustration Conquêtes'
  },
  {
    id: 'pecho_canadiennes_2026',
    chapter: 'soirees',
    type: 'choices',
    badge: 'Chapitre IV · Duel International',
    title: 'Award de celui qui a pécho le plus de Canadiennes',
    desc: 'Duel au sommet outre-Atlantique : qui repart avec la feuille d’érable d’or en 2026 ?',
    emoji: '🍁',
    defaultHint: 'Duel Canadiennes',
    choices: [
      { key: 'maxime', label: 'Maxime', sub: '' },
      { key: 'mathias', label: 'Mathias', sub: '' }
    ]
  },
  {
    id: 'meilleur_danseur_2026',
    chapter: 'soirees',
    type: 'nominees',
    badge: 'Chapitre IV · Dancefloor',
    title: 'Meilleur danseur de 2026',
    desc: 'Pas de danse mythiques, maîtrise du rythme et show assuré au milieu du cercle.',
    emoji: '🕺',
    defaultHint: 'Illustration Danseur'
  },
  {
    id: 'meilleur_jeu_2026',
    chapter: 'soirees',
    type: 'choices',
    badge: 'Chapitre IV · Jeu de l’Année',
    title: 'Meilleur jeu vidéo de l’année 2026',
    desc: 'Question collective : quel jeu a rassemblé la bande et offert les meilleures soirées ?',
    emoji: '🎮',
    defaultHint: 'Illustration Jeu Vidéo',
    choices: [
      { emoji: '🪂', image: './questions/fortnite_2026.jpg', label: 'Fortnite', sub: '' },
      { emoji: '⚽', image: './questions/fifa_2026.jpg', label: 'EA FC / FIFA', sub: '' },
      { emoji: '🏎️', image: './questions/mario_kart.jpg', label: 'Mario Kart', sub: '' },
      { emoji: '⛏️', image: './questions/minecraft_2026.jpg', label: 'Minecraft', sub: '' },
      { emoji: '🚀', image: './questions/rocket_league.jpg', label: 'Rocket League', sub: '' },
      { emoji: '⭐', image: './questions/brawl_stars.jpg', label: 'Brawl Stars', sub: '' },
      { emoji: '🎯', image: './questions/rainbow_six.jpg', label: 'Rainbow Six Siege', sub: '' }
    ]
  },
  {
    id: 'geek_2026',
    chapter: 'soirees',
    type: 'choices',
    badge: 'Chapitre IV · Manettes & Écrans',
    title: 'Award du plus gros geek en 2026',
    desc: 'Heures de jeu cumulées, pseudos mythiques et nuits blanches sur Discord.',
    emoji: '🎮',
    defaultHint: 'Illustration Gaming',
    choices: [
      { key: 'laurianne', label: 'Laurianne', sub: '(Lolo)' },
      { key: 'mateo', label: 'Mateo', sub: '(Mataio, Mateoenvertvert)' },
      { key: 'yohann', label: 'Yohann', sub: '(French_TimaY)' },
      { key: 'marilou', label: 'Marilou', sub: '(Loup)' },
      { key: 'jujumax', label: 'Julien-Maxime', sub: '(Juju Max)' },
      { key: 'mathias', label: 'Mathias', sub: '(LeMoutonBleu, Mathauv)' },
      { key: 'simon', label: 'Simon', sub: '(Pratix_11, Strenger66, Simongentil, la bête)' },
      { key: 'maxime', label: 'Maxime', sub: '(TheMaxiou16, FroxyGames)' }
    ]
  },
  {
    id: 'monteur_video_2026',
    chapter: 'soirees',
    type: 'choices',
    badge: 'Chapitre IV · Post-Production',
    title: 'Award du meilleur monteur vidéo de 2026',
    desc: 'Rythme, transitions, dossiers bien placés et rendus dignes du grand écran.',
    emoji: '🎬',
    defaultHint: 'Illustration Montage',
    choices: [
      { key: 'mateo', label: 'Mateo', sub: '' },
      { key: 'mathias', label: 'Mathias', sub: '' },
      { key: 'simon', label: 'Simon', sub: '' },
      { key: 'maxime', label: 'Maxime', sub: '' }
    ]
  },
  {
    id: 'fifa_2026',
    chapter: 'soirees',
    type: 'choices',
    badge: 'Chapitre IV · Manette FIFA',
    title: 'Award du meilleur joueur sur FIFA',
    desc: 'Skills, célébrations provocantes et victoire à la 90e minute : le patron du terrain virtuel.',
    emoji: '🕹️',
    defaultHint: 'Illustration FIFA',
    choices: [
      { key: 'yohann', label: 'Yohann', sub: '' },
      { key: 'mathias', label: 'Mathias', sub: '' },
      { key: 'mateo', label: 'Mateo', sub: '' },
      { key: 'jujumax', label: 'Julien-Maxime', sub: '' },
      { key: 'maxime', label: 'Maxime', sub: '' },
      { key: 'calvas', label: 'Calvas', sub: '' },
      { key: 'simon', label: 'Simon', sub: '' }
    ]
  },
  {
    id: 'fortnite_2026',
    chapter: 'soirees',
    type: 'choices',
    badge: 'Chapitre IV · Top 1 Royal',
    title: 'Award du meilleur joueur sur Fortnite',
    desc: 'Build, aim et clutch en fin de zone : qui porte la squad jusqu’au Top 1 ?',
    emoji: '🪂',
    defaultHint: 'Illustration Fortnite',
    choices: [
      { key: 'yohann', label: 'Yohann', sub: '' },
      { key: 'mathias', label: 'Mathias', sub: '' },
      { key: 'mateo', label: 'Mateo', sub: '' },
      { key: 'jujumax', label: 'Julien-Maxime', sub: '' },
      { key: 'maxime', label: 'Maxime', sub: '' },
      { key: 'calvas', label: 'Calvas', sub: '' },
      { key: 'simon', label: 'Simon', sub: '' }
    ]
  },
  {
    id: 'minecraft_2026',
    chapter: 'soirees',
    type: 'choices',
    badge: 'Chapitre IV · Survie & Build',
    title: 'Award du meilleur joueur sur Minecraft',
    desc: 'Constructions monumentales, minage optimisé et survie dans le Nether.',
    emoji: '⛏️',
    defaultHint: 'Illustration Minecraft',
    choices: [
      { key: 'yohann', label: 'Yohann', sub: '' },
      { key: 'mathias', label: 'Mathias', sub: '' },
      { key: 'mateo', label: 'Mateo', sub: '' },
      { key: 'jujumax', label: 'Julien-Maxime', sub: '' },
      { key: 'maxime', label: 'Maxime', sub: '' },
      { key: 'calvas', label: 'Calvas', sub: '' },
      { key: 'simon', label: 'Simon', sub: '' }
    ]
  },
  {
    id: 'joueur_rageux_jeu_2026',
    chapter: 'soirees',
    type: 'choices',
    badge: 'Chapitre IV · Manette en Danger',
    title: 'Award de celui qui rage le plus sur les jeux vidéo',
    desc: 'Cris dans le micro Discord, excuses sur la connexion et manettes menacées de vol plané.',
    emoji: '🎮',
    defaultHint: 'Illustration Rage Gaming',
    choices: [
      { key: 'yohann', label: 'Yohann', sub: '' },
      { key: 'mathias', label: 'Mathias', sub: '' },
      { key: 'mateo', label: 'Mateo', sub: '' },
      { key: 'jujumax', label: 'Julien-Maxime', sub: '' },
      { key: 'maxime', label: 'Maxime', sub: '' },
      { key: 'calvas', label: 'Calvas', sub: '' },
      { key: 'simon', label: 'Simon', sub: '' }
    ]
  },
  {
    id: 'moment_2026',
    chapter: 'soirees',
    type: 'choices',
    badge: 'Chapitre IV · Souvenir Collectif',
    title: 'Meilleur moment / événement de l’année 2026',
    desc: 'Question collective : quel grand souvenir d’équipe restera le moment phare de notre année 2026 ?',
    emoji: '📸',
    defaultHint: 'Illustration Souvenir',
    choices: [
      { image: './questions/moment_espace_beach.jpg', emoji: '🏖️', label: 'L’été à l’Espace Beach', sub: 'Maxime & Yohann — saison juillet-août' },
      { image: './questions/moment_ekiden.jpg', emoji: '🏃', label: 'L’Ekiden 2026', sub: 'La course en relais' },
      { image: './questions/moment_sassiere.jpg', emoji: '🏔️', label: 'La grande randonnée : Aiguille de la Grande Sassière', sub: 'Dans les Alpes' },
      { image: './questions/moment_fortnite.jpg', emoji: '🎮', label: 'Les soirs de Play', sub: 'Fortnite, Minecraft et autres' },
      { image: './questions/moment_ski.jpg', emoji: '⛷️', label: 'Le ski à Font-Romeu', sub: '' },
      { image: './questions/moment_panama.jpg', emoji: '🌴', label: 'Le voyage au Panama / République Dominicaine', sub: 'Maxime, Julien-Maxime & Mathias' },
      { image: './questions/moment_buffet.jpg', emoji: '🍣', label: 'Les buffets à volonté au Pacific', sub: '' },
      { image: './questions/moment_foot_nuit.jpg', emoji: '⚽', label: 'Les foots de l’année', sub: '' }
    ]
  },

  /* -----------------------------------------------------------------------
     CHAPITRE V — LES PRIX MAJEURS & FINALE (9 QUESTIONS)
     ----------------------------------------------------------------------- */
  {
    id: 'plus_gros_changement_2026',
    chapter: 'finale',
    type: 'choices',
    badge: 'Chapitre V · Grand Tournant',
    title: 'Award du plus gros bouleversement / changement de 2026',
    desc: 'Les grands tournants de vie qui ont pris tout le groupe par surprise.',
    emoji: '🔄',
    defaultHint: 'Illustration Bouleversement',
    choices: [
      { key: 'maxime', label: 'Maxime', sub: 'Quitte définitivement Font-Romeu' },
      { key: 'yohann', label: 'Yohann', sub: 'N’est plus en couple avec Aurélie après 7 ans de relation' },
      { key: 'mathias', label: 'Mathias', sub: 'Après de nombreuses conquêtes éphémères, se pose et se met en couple' },
      { key: 'mateo', label: 'Mateo', sub: 'Change de voiture et dit adieu à sa Polo increvable' }
    ]
  },
  {
    id: 'contre_perf_2026',
    chapter: 'finale',
    type: 'choices',
    badge: 'Chapitre V · Raté Légendaire',
    title: 'Award de la contre-performance de l’année 2026',
    desc: 'L’occasion en or manquée devant le but vide : quel raté entre au panthéon de 2026 ?',
    emoji: '💀',
    defaultHint: 'Illustration Contre-Performance',
    choices: [
      { key: 'calvas', label: 'Calvas', sub: 'Échoue en voulant pécho une Italienne 10/10' },
      { key: 'simon', label: 'Simon', sub: 'Échoue lors de son date à Toulouse pour pécho une Chinoise' },
      { key: 'jujumax', label: 'Julien-Maxime', sub: 'Dit non quand une Espagnole lui dit « viens faire l’amour avec moi »' },
      { key: 'maxime', label: 'Maxime', sub: 'Perd le concours photo et passe à côté des 1 400 €' }
    ]
  },
  {
    id: 'meilleure_perf_2026',
    chapter: 'finale',
    type: 'choices',
    badge: 'Chapitre V · Exploits 2026',
    title: 'Award de la meilleure performance de l’année 2026',
    desc: 'Chronos, podiums, sommets et diplômes : quel exploit mérite la standing ovation ?',
    emoji: '🏆',
    defaultHint: 'Illustration Performance',
    choices: [
      { key: 'mateo', label: 'Mateo', sub: 'Marathon en 3h27, trail de 51 km (2 300 m D+) & Aiguille de la Grande Sassière' },
      { keys: ['yohann', 'mateo'], label: 'Yohann & Mateo', sub: 'Vainqueurs de deux tournois P50 et finalistes d’un P100 au padel' },
      { key: 'maxime', label: 'Maxime', sub: '7ᵉ sur 300 à la course de la Romeufontaine & randonnée des 3 sommets en moins de 24h dans les Pyrénées' },
      { key: 'simon', label: 'Simon', sub: 'Obtention de son Master' },
      { keys: ['mateo', 'simon', 'yohann', 'maxime'], label: 'Mateo, Simon, Yohann & Maxime', sub: 'Ascension de l’Aiguille de la Grande Sassière (3 747 m, plus haute randonnée d’Europe)' }
    ]
  },
  {
    id: 'meilleur_duo_2026',
    chapter: 'finale',
    type: 'duos',
    badge: 'Chapitre V · Binôme de l’Année',
    title: 'Meilleur duo de l’année 2026',
    desc: 'Complicité, aventures partagées et duo inséparable : quelle paire a marqué 2026 ?',
    emoji: '🤝',
    defaultHint: 'Illustration Meilleur Duo',
    choices: [
      { keys: ['yohann', 'maxime'], label: 'Yohann × Maxime', sub: 'Espace Beach' },
      { keys: ['maxime', 'mathias'], label: 'Maxime × Mathias', sub: 'Globe-trotteurs' },
      { keys: ['yohann', 'mateo'], label: 'Yohann × Mateo', sub: 'Padel' },
      { keys: ['mathias', 'jujumax'], label: 'Mathias × Julien-Maxime', sub: 'Football' },
      { keys: ['maxime', 'mateo'], label: 'Maxime × Mateo', sub: 'Course à pied' },
      { keys: ['simon', 'mateo'], label: 'Simon × Mateo', sub: 'Pacific' },
      { keys: ['simon', 'maxime'], label: 'Simon × Maxime', sub: 'Covoit Portel' },
      { keys: ['simon', 'yohann'], label: 'Simon × Yohann', sub: 'Le duo de R6' },
      { keys: ['mathias', 'mateo'], label: 'Mathias × Mateo', sub: 'Les Narbonnais' },
      { keys: ['mathias', 'calvas'], label: 'Mathias × Calvas', sub: 'La fac' }
    ]
  },
  {
    id: 'glow_up_2026',
    chapter: 'finale',
    type: 'nominees',
    badge: 'Chapitre V · Métamorphose',
    title: 'Plus gros glow up de l’année 2026',
    desc: 'La plus belle progression physique, mentale ou de style.',
    emoji: '✨',
    defaultHint: 'Illustration Glow Up'
  },
  {
    id: 'sportif_annee_2026',
    chapter: 'finale',
    type: 'nominees',
    badge: 'Chapitre V · Excellence Sportive',
    title: 'Plus grand sportif de l’année 2026',
    desc: 'Régularité, polyvalence et performances sur toute l’année.',
    emoji: '🥇',
    defaultHint: 'Illustration Sportif de l’Année'
  },
  {
    id: 'prime_2026',
    chapter: 'finale',
    type: 'nominees',
    badge: 'Chapitre V · Apogée',
    title: 'Meilleur « prime » de l’année 2026',
    desc: 'Qui a atteint son niveau de forme, de charisme et de réussite absolu en 2026 ?',
    emoji: '⚡',
    defaultHint: 'Illustration Prime'
  },
  {
    id: 'revelation_2026',
    chapter: 'finale',
    type: 'nominees',
    badge: 'Chapitre V · Révélation',
    title: 'Révélation de l’année 2026',
    desc: 'La plus belle surprise de cette année : montée en puissance et statut totalement renouvelé.',
    emoji: '🚀',
    defaultHint: 'Illustration Révélation'
  },
  {
    id: 'mvp_soirees_2026',
    chapter: 'finale',
    type: 'nominees',
    badge: 'Chapitre V · Ambianceur Officiel',
    title: 'MVP ambianceur de l’année 2026',
    desc: 'Celui ou celle avec qui on ne s’ennuie jamais, peu importe l’endroit ou le moment.',
    emoji: '🎉',
    defaultHint: 'Illustration MVP Soirées'
  }
];

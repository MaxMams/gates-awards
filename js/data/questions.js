/* =========================================================================
   DONNÉES DE VOTE — CHAPITRES & QUESTIONS (PRÊT POUR 60–70 QUESTIONS)
   =========================================================================
   GUIDE RAPIDE POUR AJOUTER VOS QUESTIONS :

   1. Format A — Grille Photos des nominés (`type: 'nominees'`) :
      {
        id: 'identifiant_unique_2026',      // Clé unique (sert aussi en BDD Supabase)
        chapter: 'sport',                   // ID d'un chapitre de VOTE_CHAPTERS
        type: 'nominees',
        badge: 'Chapitre I · Catégorie',
        title: 'Titre de la question',
        desc: 'Sous-titre ou contexte affiché sous le titre.',
        emoji: '⚽',
        defaultHint: 'Texte sous l’emoji',
        // Optionnel : restreindre la grille à certains nominés (clés : yohann, mathias, mateo, jujumax, maxime, calvas, simon, maris, marilou)
        // nominees: ['yohann', 'mathias', 'mateo'],
        // Optionnel : surnoms affichés sous chaque photo
        // nicknames: { yohann: 'L’élégance', mathias: 'El Pistolero' },
        // Optionnel : image d'illustration hébergée dans ./questions/
        // image: './questions/foot_2026.jpg'
      }

   2. Format B — Cartes Texte / Duos Split-Photo / Anecdotes / Trolls (`type: 'choices'`) :
      {
        id: 'identifiant_unique_2026',
        chapter: 'anecdotes',
        type: 'choices',
        badge: 'Chapitre III · Culte 2026',
        title: 'Titre de la question',
        desc: 'Contexte de la catégorie.',
        emoji: '🎙️',
        defaultHint: 'Illustration',
        choices: [
          { label: 'Option 1', sub: 'Sous-texte optionnel' },
          // Pour un affichage Duo Split-Photo (2 portraits côte à côte séparés par un filet doré) :
          { label: 'Mathias × Mateo', sub: 'Le duo Narbonnais', pair: ['mathias', 'mateo'] }
        ]
      }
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
    title: 'Vie de Groupe',
    subtitle: 'Les grands classiques, les dossiers et les vérités qui fâchent.'
  },
  {
    id: 'anecdotes',
    num: 'Chapitre III',
    short: 'Chap. III · 2026',
    title: 'Anecdotes & Délire 2026',
    subtitle: 'Répliques cultes, galères de l’année et troll officiel.'
  },
  {
    id: 'finale',
    num: 'Chapitre IV',
    short: 'Chap. IV · Finale',
    title: 'La Grande Finale',
    subtitle: 'Le vote suprême de cette Édition 4.'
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
    type: 'choices',
    badge: 'Chapitre I · Duo de Choc',
    title: 'Meilleure paire en 2vs2 au football',
    desc: 'Quel duo fait trembler tout le terrain dès que les équipes tombent ?',
    emoji: '🤝',
    defaultHint: 'Illustration Duo 2vs2',
    choices: [
      { label: 'Mathias × Mateo', sub: 'Le duo Narbonnais', pair: ['mathias', 'mateo'] },
      { label: 'Maxime × Yohann', sub: 'Vitesse & élégance', pair: ['maxime', 'yohann'] },
      { label: 'Mathias × Maxime', sub: 'Attaque totale', pair: ['mathias', 'maxime'] },
      { label: 'Yohann × Mateo', sub: 'Technique & vision', pair: ['yohann', 'mateo'] },
      { label: 'Simon × Marilou', sub: 'Chien et chat', pair: ['simon', 'marilou'] },
      { label: 'Calvas × Julien-Maxime', sub: 'Le duo improbable parisien', pair: ['calvas', 'jujumax'] },
      { label: 'Mathias × Julien-Maxime', sub: 'Le duo dominicain', pair: ['mathias', 'jujumax'] }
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
    desc: 'Services dans le filet, réceptions sur la voiture et mauvaise foi sous le soleil.',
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
     CHAPITRE II — VIE DE GROUPE
     ----------------------------------------------------------------------- */
  {
    id: 'maladroit_2026',
    chapter: 'groupe',
    type: 'nominees',
    badge: 'Chapitre II · Format Photo Classique',
    title: 'Award du plus maladroit',
    desc: 'Qui a enchaîné le plus de chutes improbables, de verres renversés ou de gaffes légendaires cette année ?',
    emoji: '🍌',
    defaultHint: 'Illustration Maladresse'
  },
  {
    id: 'forceur_2026',
    chapter: 'groupe',
    type: 'choices',
    badge: 'Chapitre II · Format Anecdote',
    title: 'Award du plus gros forceur 2026',
    desc: 'Chacun sa spécialité pour ne jamais lâcher l’affaire. Qui mérite la médaille cette année ?',
    emoji: '📢',
    defaultHint: 'Illustration Forceur',
    choices: [
      { label: 'Mathias', sub: 'Pour lancer un Fortnite ou sortir en boîte' },
      { label: 'Mateo', sub: 'Pour s’inscrire à toutes les courses possibles' },
      { label: 'Yohann', sub: 'Pour manger des cordons bleus' },
      { label: 'Simon', sub: 'Pour ses approches légendaires en soirée' },
      { label: 'Marilou', sub: 'Pour ses tests de personnalité & animés' },
      { label: 'Maxime', sub: 'Pour ses colis Vinted à poster' }
    ]
  },

  /* -----------------------------------------------------------------------
     CHAPITRE III — ANECDOTES & DÉLIRE 2026
     ----------------------------------------------------------------------- */
  {
    id: 'replique_2026',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Culte 2026',
    title: 'Réplique de l’année 2026',
    desc: 'Exemples à remplacer par vos vraies punchlines de 2026 dès que tu me les donnes !',
    emoji: '🎙️',
    defaultHint: 'Illustration Réplique',
    choices: [
      { label: '« Cette année c’est la nôtre, pas la vôtre »', sub: 'Mathias & Simon' },
      { label: '« OH OUIIIII »', sub: 'Yohann' },
      { label: '« J’ai laissé mon cerveau en 2025 »', sub: 'Maxime' },
      { label: '« Sous couscous royal »', sub: 'Mathias' }
    ]
  },
  {
    id: 'troll_calvas',
    chapter: 'anecdotes',
    type: 'choices',
    badge: 'Chapitre III · Question Troll Officielle',
    title: 'Award du plus gros tricheur que cette terre ait connu',
    desc: 'Un scrutin 100 % impartial et totalement démocratique. (Format Troll façon #72)',
    emoji: '🃏',
    defaultHint: 'Illustration Troll',
    choices: [
      { label: 'Calvas', sub: 'La légende originale' },
      { label: 'Calvas le Gendarme', sub: 'Au-dessus des lois' },
      { label: 'Calvasaurus Rex', sub: 'Espèce protégée' },
      { label: 'Le gars achetable au Ralva', sub: 'Option pâté du grand-père' },
      { label: 'Calvas (encore lui)', sub: 'Parce qu’il n’y avait pas débat' }
    ]
  },
  {
    id: 'soiree_2026',
    chapter: 'anecdotes',
    type: 'nominees',
    badge: 'Chapitre III · Ambiance Nocturne',
    title: 'Award du roi de la soirée',
    desc: 'Toujours le premier sur la piste, le dernier debout et le garant des meilleurs fous rires.',
    emoji: '🥂',
    defaultHint: 'Illustration Soirée'
  },

  /* -----------------------------------------------------------------------
     CHAPITRE IV — LA GRANDE FINALE
     ----------------------------------------------------------------------- */
  {
    id: 'gate_or_2026',
    chapter: 'finale',
    type: 'nominees',
    badge: 'Chapitre IV · Trophée Suprême',
    title: 'Grand Gâté d’Or 2026',
    desc: 'Le sacre ultime de cette Édition 4 : qui mérite de succéder à Yohann et d’entrer dans l’histoire ?',
    emoji: '👑',
    defaultHint: 'Trophée Suprême 2026'
  }
];

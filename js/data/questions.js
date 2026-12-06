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

   2. Format B — Cartes Texte / Anecdotes / Duos / Trolls (`type: 'choices'`) :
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
          { label: 'Option 2', sub: 'Sous-texte optionnel' }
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
     CHAPITRE I — SPORT & COMPÉTITION
     ----------------------------------------------------------------------- */
  {
    id: 'foot_2026',
    chapter: 'sport',
    type: 'nominees',
    badge: 'Chapitre I · Format Photo + Surnoms',
    title: 'Meilleur joueur de football 2026',
    desc: 'Qui a régné sur le terrain cette année ? (Exemple Format A avec surnoms sous les photos)',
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
    badge: 'Chapitre I · Format Cartes Texte',
    title: 'Meilleure paire en 2vs2 au football',
    desc: 'Quel duo fait le plus peur quand les équipes tombent ? (Exemple Format B pour duos & équipes)',
    emoji: '🤝',
    defaultHint: 'Illustration Duo 2vs2',
    choices: [
      { label: 'Mathias × Mateo', sub: 'La connexion 2023–2024' },
      { label: 'Maxime × Yohann', sub: 'Vitesse & élégance' },
      { label: 'Mathias × Maxime', sub: 'Attaque totale' },
      { label: 'Yohann × Mateo', sub: 'Technique & padel IQ' },
      { label: 'Simon × Marilou', sub: 'Le duo imprévisible' },
      { label: 'Calvas × Maris', sub: 'Pressing infini' }
    ]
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

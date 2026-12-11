/* =========================================================================
   DONNÉES OFFICIELLES — NOMINÉS, PORTAILS & MÉTADONNÉES ARCHIVES
   ========================================================================= */

export const ARCHIVE_YEARS = ['2023', '2024', '2025'];

export const ARCHIVE_TITLES = {
  '2023': 'ARCHIVE 2023 · MATEO',
  '2024': 'ARCHIVE 2024 · MATHIAS',
  '2025': 'ARCHIVE 2025 · YOHANN'
};

export const NOMINEE_PHOTO_FILES = {
  yohann: 'YOHANN.PNG',
  mathias: 'MATHIAS.PNG',
  mateo: 'MATEO.PNG',
  jujumax: 'JUJUMAX.PNG',
  maxime: 'MAXIME.PNG',
  calvas: 'CALVAS.PNG',
  simon: 'SIMONUS.PNG',
  maris: 'MARIS.PNG',
  marilou: 'MARILOU.PNG',
  laurianne: 'LAURIANNE.PNG'
};

export const NOMINEE_PHOTO_ALIASES = {
  calvas: ['calvas', 'calva'],
  simon: ['simonus', 'simon'],
  laurianne: ['laurianne', 'lauriane']
};

export const NOMINEES = [
  {
    key: 'yohann',
    no: '01',
    name: 'YOHANN',
    role: 'reigning',
    status: 'Vainqueur 2025 · Tenant du titre',
    captionSub: 'Vainqueur 2025 · Tenant du titre',
    mood: 'Roi en titre · Patron de l’Espace Beach',
    work: 'Master 2 STAPS Lyon · Padel & Tennis',
    bio: [
      'Porté en triomphe lors de la cérémonie 2025, Yo remet sa couronne en jeu pour cette Édition 4.',
      'Master 2 STAPS à Lyon, redoutable au padel et grand amateur de cordons bleus, il est aussi connu pour ne jamais répondre aux messages du groupe — mais sur le terrain, il arrive avec le statut de favori à battre.'
    ]
  },
  {
    key: 'mathias',
    no: '02',
    name: 'MATHIAS',
    role: 'champion',
    status: 'Vainqueur 2024 · Le Douanier',
    captionSub: 'Vainqueur 2024 · Le Douanier',
    mood: 'El Pistolero',
    work: 'Douanes · Globe-trotter',
    bio: [
      'Vainqueur mémorable de l’édition 2024, bouteille de Champomy en main et passeport toujours rempli du Panama à la Thaïlande.',
      'Douanier officiel du groupe et machine à répliques cultes : attention, il est prêt à fouiller tous les sacs pour remettre la main sur le trophée des Gâtés Awards 2026.'
    ]
  },
  {
    key: 'mateo',
    no: '03',
    name: 'MATEO',
    role: 'champion',
    status: 'Vainqueur 2023 · L’Originel',
    captionSub: 'Vainqueur 2023 · L’Originel',
    mood: 'Multi-marathonien',
    work: 'Drive Auchan · Running & Padel',
    bio: [
      'Premier nom gravé dans l’histoire des Gâtés Awards en 2023 avec son entrée légendaire par le rideau.',
      'Capable d’enchaîner les marathons et un 51 km tout en performant sur les courts de padel — une chose est sûre : si cette Édition 4 se joue à l’endurance, il compte bien reprendre sa couronne.'
    ]
  },
  {
    key: 'jujumax',
    no: '04',
    name: 'JULIEN-MAXIME',
    role: 'nominee',
    status: 'Nominé 2026 · L’Endurant',
    captionSub: 'Nominé 2026 · L’Endurant',
    mood: 'Le danseur fou du Panama',
    work: 'Golf · Ekiden & Football',
    bio: [
      'Entre les greens de golf, les relais d’Ekiden et les terrains de football, Julien-Maxime répond toujours présent.',
      'Véritable outsider de cette Édition 4, il a clairement sa carte à jouer cette année — notamment grâce à son clip officiel « Jujumax au Panama ».'
    ]
  },
  {
    key: 'maxime',
    no: '05',
    name: 'MAXIME',
    role: 'nominee',
    status: 'Nominé 2026 · La Vitesse',
    captionSub: 'Nominé 2026 · La Vitesse',
    mood: 'Montagne · Trail & Business',
    work: 'Randonnée · Vinted & Coaching',
    bio: [
      'L’homme des randonnées et de la montagne, entre l’ascension du Pic Aneto, les Ekiden et les pointes de vitesse sur le terrain.',
      'Également architecte des Gâtés Awards, roi incontesté des colis Vinted et coach sportif à ses heures perdues.'
    ]
  },
  {
    key: 'calvas',
    no: '06',
    name: 'CALVAS',
    role: 'nominee',
    status: 'Le franco-italiano-sicilien-biélo-ukrano-russo-slave',
    captionSub: 'Le franco-italiano-sicilien-biélo-ukrano-russo-slave',
    mood: 'Le franco-italiano-sicilien-biélo-ukrano-russo-slave',
    work: 'Gendarmerie Nationale',
    bio: [
      'Après avoir décroché le concours de la gendarmerie, Calvas revient défendre sa légende sur cette Édition 4.',
      'Célèbre pour son engagement physique, sa tenue militaire en rando et ses règles très personnelles au beach-volley.'
    ]
  },
  {
    key: 'simon',
    no: '07',
    name: 'SIMON',
    role: 'nominee',
    status: 'Nominé 2026 · La Bête',
    captionSub: 'Nominé 2026 · La Bête',
    mood: 'Showman · Toujours dans les bons coups',
    work: 'Master & Prépa Gendarmerie · Natation & Montage',
    bio: [
      'Fraîchement diplômé de son Master, récemment lancé dans la natation et désormais en école pour préparer le concours de gendarme, Simonus est une véritable machine à anecdotes mémorables.',
      'Showman toujours dans les bons coups avec qui on ne s’ennuie jamais : il nage déjà comme un poisson dans l’eau, reste à voir s’il va couler la concurrence pour le trophée 2026.'
    ]
  },
  {
    key: 'maris',
    no: '08',
    name: 'MARIS',
    role: 'nominee',
    status: 'Nominé 2026 · Le Moteur',
    captionSub: 'Nominé 2026 · Le Moteur',
    mood: 'Énergie pure · Esprit d’équipe',
    work: 'Sport & Bonne Humeur',
    bio: [
      'Présence incontournable du groupe, toujours partant pour relever un défi sportif ou mettre le feu à la soirée.',
      'Un outsider très sérieux pour bousculer la hiérarchie des anciens champions en 2026.'
    ]
  },
  {
    key: 'marilou',
    no: '09',
    name: 'MARILOU',
    role: 'nominee',
    status: 'Nominée 2026 · La Force Pure',
    captionSub: 'Nominée 2026 · La Force Pure',
    mood: 'Gros biceps · Tests de personnalité',
    work: 'Salle · Animés & Compétition',
    bio: [
      'La force pure du groupe grâce à ses gros biceps, et véritable passionnée d’animés.',
      'Incollable sur les tests de personnalité et prête à décrocher le premier sacre historique de sa carrière.'
    ]
  },
  {
    key: 'laurianne',
    no: '10',
    name: 'LAURIANNE',
    role: 'nominee',
    status: 'Nominée 2026 · Jury Officielle',
    captionSub: 'Nominée 2026 · Jury Officielle',
    mood: 'Cérémonie · Rigueur & Bonne Humeur',
    work: 'Jury Officielle · Décompte & Études',
    bio: [
      'Dixième nominée officielle de cette Édition 4, Laurianne entre officiellement dans la course aux Gâtés Awards 2026.',
      'Jury officielle historique de la cérémonie — chargée du décompte des votes lors des éditions précédentes — et compagne de Mateo, elle complète le casting officiel de cette année.'
    ]
  }
];

export const PORTALS = {
  ceremony: {
    eyebrow: 'PROJECTION GRAND ÉCRAN 16:9',
    title: 'Mode Cérémonie 16:9',
    lines: [
      'Mode scène pensé pour la télé ou le vidéoprojecteur du réveillon : révélations du podium en 3 temps, gel du classement, statistiques bonus et couronnement du vainqueur 2026.',
      'Tous les repères visuels et sonores de cette ouverture sont prêts à enchaîner sur ce module.'
    ]
  }
};

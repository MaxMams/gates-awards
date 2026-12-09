/* =========================================================================
   MOTEUR DE CALCUL DES RÉSULTATS — 90 CATÉGORIES, PODIUM & GRAND GÂTÉ D'OR
   Partagé entre le Panneau Organisateur (Admin) et la Révélation Publique
   ========================================================================= */

import { NOMINEES } from '../data/nominees.js';
import { VOTE_CHAPTERS, VOTE_QUESTIONS } from '../data/questions.js';

/**
 * Résout les clés des nominés (vainqueurs) crédités pour une réponse donnée.
 */
export function resolveAnswerWinners(q, rawVal) {
  if (rawVal === undefined || rawVal === null) return [];

  if (q.type === 'choices' || q.type === 'duos') {
    const choices = q.choices || [];
    const item = choices[rawVal];
    if (!item) return [];
    if (Array.isArray(item.winners) && item.winners.length) return [...item.winners];
    if (Array.isArray(item.keys) && item.keys.length) return [...item.keys];
    if (item.key) return [item.key];
    return [];
  }

  // Type 'nominees' : accepte l'index numérique ou la clé string
  if (typeof rawVal === 'string') {
    const byKey = NOMINEES.find((n) => n.key === rawVal);
    return byKey ? [byKey.key] : [];
  }
  const nom = NOMINEES[rawVal];
  return nom ? [nom.key] : [];
}

/**
 * Formate le libellé lisible d'une option pour une question.
 */
export function formatOptionLabel(q, rawVal) {
  if (rawVal === undefined || rawVal === null) return 'Aucun choix';

  if (q.type === 'choices' || q.type === 'duos') {
    const choices = q.choices || [];
    const item = choices[rawVal];
    if (!item) return 'Aucun choix';
    const hasDupLabel = choices.filter((c) => c.label === item.label).length > 1;
    return hasDupLabel && item.sub ? `${item.label} — ${item.sub}` : item.label;
  }

  if (typeof rawVal === 'string') {
    const byKey = NOMINEES.find((n) => n.key === rawVal);
    return byKey ? byKey.name : rawVal;
  }
  const nom = NOMINEES[rawVal];
  return nom ? nom.name : 'Aucun choix';
}

/**
 * Calcule le palmarès complet des 90 catégories, les trophées par nominé,
 * le podium général et le Grand Gâté d'Or 2026 automatique.
 */
export function computeCeremonyResults(allVotes = []) {
  const votesList = Array.isArray(allVotes) ? allVotes : [];
  const totalVoters = votesList.length;

  const trophyCounts = {};
  const rawVotesReceived = {};
  const trophiesByNominee = {};

  NOMINEES.forEach((n) => {
    trophyCounts[n.key] = 0;
    rawVotesReceived[n.key] = 0;
    trophiesByNominee[n.key] = [];
  });

  const categories = VOTE_QUESTIONS.map((q, qIdx) => {
    const tallyMap = new Map();
    let totalAnswers = 0;

    votesList.forEach((ballot) => {
      const answers = ballot && ballot.answers ? ballot.answers : {};
      const val = answers[q.id];
      if (val === undefined || val === null) return;

      totalAnswers += 1;
      const optionKey = String(val);
      if (!tallyMap.has(optionKey)) {
        tallyMap.set(optionKey, {
          value: val,
          label: formatOptionLabel(q, val),
          winners: resolveAnswerWinners(q, val),
          count: 0,
          voters: []
        });
      }
      const entry = tallyMap.get(optionKey);
      entry.count += 1;
      entry.voters.push(ballot.voter_name || ballot.voter_id);

      entry.winners.forEach((wKey) => {
        if (Object.prototype.hasOwnProperty.call(rawVotesReceived, wKey)) {
          rawVotesReceived[wKey] += 1;
        }
      });
    });

    const breakdown = Array.from(tallyMap.values())
      .map((item) => ({
        ...item,
        pct: totalAnswers > 0 ? Math.round((item.count / totalAnswers) * 100) : 0
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr'));

    const topCount = breakdown.length ? breakdown[0].count : 0;
    const winningOptions = topCount > 0
      ? breakdown.filter((b) => b.count === topCount)
      : [];

    // Attribution des trophées (+1 par nominé vainqueur de cette catégorie, sans doublon)
    const creditedWinners = new Set();
    winningOptions.forEach((opt) => {
      opt.winners.forEach((wKey) => {
        if (Object.prototype.hasOwnProperty.call(trophyCounts, wKey)) {
          creditedWinners.add(wKey);
        }
      });
    });

    creditedWinners.forEach((wKey) => {
      trophyCounts[wKey] += 1;
      trophiesByNominee[wKey].push(q.title);
    });

    const chapterInfo = VOTE_CHAPTERS.find((c) => c.id === q.chapter) || VOTE_CHAPTERS[0];

    return {
      index: qIdx + 1,
      id: q.id,
      chapter: q.chapter,
      chapterShort: chapterInfo ? chapterInfo.short : q.chapter,
      title: q.title,
      badge: q.badge,
      totalAnswers,
      topCount,
      winningOptions,
      isTie: winningOptions.length > 1,
      breakdown
    };
  });

  const ranking = NOMINEES.map((n, idx) => ({
    index: idx,
    key: n.key,
    name: n.name,
    trophies: trophyCounts[n.key] || 0,
    rawVotes: rawVotesReceived[n.key] || 0,
    wonTitles: trophiesByNominee[n.key] || []
  })).sort((a, b) => b.trophies - a.trophies || b.rawVotes - a.rawVotes || a.name.localeCompare(b.name, 'fr'));

  const maxTrophies = ranking.length ? ranking[0].trophies : 0;
  const gateOr = maxTrophies > 0
    ? ranking.filter((r) => r.trophies === maxTrophies)
    : [];

  return {
    totalQuestions: VOTE_QUESTIONS.length,
    totalVoters,
    totalMembers: NOMINEES.length,
    categories,
    ranking,
    podium: ranking.slice(0, 3),
    gateOr
  };
}

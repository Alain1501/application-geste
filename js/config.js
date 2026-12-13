/* Réglages par défaut. Modifiables ici, ou depuis le panneau équipe (touche S) sur le Mac. */
window.CONFIG = {
  /* Page ouverte par le QR code. Le jeu ajoute ?lang=xx (la langue choisie). À confirmer avec l'équipe. */
  formUrl: "https://vaccination-sud77.fr/college/autorisation-vaccination.html",
  dwellMs: 1200,          /* temps pendant lequel le doigt reste sur un bouton pour le valider */
  attractToStartMs: 500,  /* temps de présence d'une main pour démarrer depuis l'accueil */
  idleResetMs: 25000,     /* retour à l'accueil sans activité */
  endResetMs: 60000,      /* retour à l'accueil depuis l'écran final */
  feedbackAutoMs: 12000,  /* passage automatique à la suite après une réponse */
  handLostMs: 700,        /* main perdue au bout de ce délai */
  smoothing: 0.55,        /* lissage du curseur, 0 à 1 (plus petit, plus stable) */
  /* zone de l'image caméra qui couvre tout l'écran (0 à 1), pour atteindre les bords sans tendre le bras */
  far: true, flip: false, facing: '',
  zone: { x0: 0.15, x1: 0.85, y0: 0.10, y1: 0.80 },
  showPreview: true,
  mouseAsHand: false      /* active la souris comme une main (pour tester sans caméra) */
};

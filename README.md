# Application geste, jeu interactif HPV

Jeu en plein écran piloté par les mains, pour interpeller les familles à l'entrée des collèges.
Équipe mobile de vaccination Sud 77, Groupe Hospitalier Sud Île-de-France.

## Utilisation
1. Ouvrir l'adresse du site dans Chrome ou Safari sur le Mac relié au grand écran.
2. Autoriser la caméra la première fois.
3. Touche **F** pour le plein écran. Touche **S** pour les réglages (caméra, durée de maintien, adresse du formulaire).
4. Touche **Échap** pour revenir à l'accueil. Touche **M** pour utiliser la souris comme une main (test sans caméra).

Charger la page une première fois avec internet. Ensuite elle est mise en cache et fonctionne sans connexion.
La caméra n'enregistre rien, tout est calculé dans le navigateur.

## Parcours
Accueil, choix de la langue (17 langues), 4 questions vrai ou faux, âge de l'enfant et nombre de doses, écran final avec QR code vers l'autorisation parentale.

## Réglages
`js/config.js` pour les valeurs par défaut (adresse du formulaire, durées). `js/i18n.js` pour les textes.
La page ne fonctionne pas ouverte directement depuis le disque, elle doit être servie par une adresse web (https).

## Version 3 (design animé)
Parcours : accueil avec miroir caméra, langue, bouclier anti-virus, 4 cartes vaccins à retourner (HPV, méningite ACWY, hépatite B, tétanos), vrai ou faux avec étoiles, question sur le carnet de santé (réponse rassurante quelle que soit la réponse), âge et nombre de doses, fin avec QR code.
Les textes des cartes et du carnet sont dans `js/i18n2.js`. Les effets (confettis, éclats) sont dans `js/fx.js`.

## Version 6 : menu de 5 jeux d action (espace, ninja, taupes, briques, vol), mode enfants à la souris
- Petit jeu de 6 virus pour calibrer la détection des mains. Touche D : affiche le rendu et la détection en images par seconde.

#!/bin/bash
# Solution de secours : ouvre le jeu en plein écran dans Google Chrome (rendu GPU, sons sans clic).
# Utilisation : double-clic sur ce fichier (la première fois : clic droit > Ouvrir).
URL="https://alain1501.github.io/application-geste/"
open -na "Google Chrome" --args --app="$URL" --start-fullscreen \
  --autoplay-policy=no-user-gesture-required --ignore-gpu-blocklist --enable-gpu-rasterization \
  --disable-renderer-backgrounding --user-data-dir="$HOME/.jeu-vaccination-chrome"

/* Copie la version web du jeu (dossier parent) dans ./app avant de lancer ou de construire l'application. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), dest = path.join(__dirname, 'app');
fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });
['index.html', 'css', 'js', 'img', 'flags', 'vendor'].forEach(n => {
  const s = path.join(root, n); if (fs.existsSync(s)) fs.cpSync(s, path.join(dest, n), { recursive: true });
});
console.log('Jeu copié dans', dest);

# VOX — Your Voice. Your World.

Plateforme sociale multimédia internationale (texte, photos, posters/affiches et publications audio) intégrant un lecteur audio local intelligent et privé en outil secondaire, disponible en application bureau **Electron** et en version **Web responsive**.

## Fonctionnalités principales

- **Réseau social VOX** : fil d'actualité (`Pour toi`, `Abonnements`, `Tendances`, `Monde`), création rapide et éditeur multimédia complet (texte, photos multi-formats avec recadrage, posters & affiches via studio intégré, enregistrement ou import audio, publications combinées et brouillons).
- **Zéro compte par défaut** : la base démarre sans utilisateur ni publication factice ; le premier compte explicitement inscrit obtient les droits d'administration.
- **Interactions & Découverte** : likes, commentaires, réponses, mentions, hashtags, abonnements, partages (repost, message privé, copie de lien), collections de favoris et recherche filtrée.
- **Messagerie privée & Notifications** : conversations 1-à-1, partage de médias et publications, archivage, blocage et centre de notifications en temps réel.
- **Administration & Modération** : statistiques complètes, gestion/suspension des comptes et traitement des signalements.
- **Audio personnel local (outil secondaire séparé)** : lecture des fichiers audio de l'appareil sans téléversement automatique, mini-lecteur flottant déplaçable (réduit / développé / masqué), playlists intelligentes, filtres avancés, transcription locale Whisper ONNX et fond fluide WebGL2 personnalisable en un clic.

## Lancement

```bash
npm install
npm start           # Lance l'application bureau VOX (et démarre le serveur Web sur http://127.0.0.1:4310)
npm run web         # Lance uniquement la version Web responsive
npm run seed:demo   # Optionnel : génère 10 comptes et publications de test dans le dossier de données local
npm test            # Exécute les tests unitaires et d'intégration (Vitest)
npm run e2e         # Exécute les tests E2E Electron
```

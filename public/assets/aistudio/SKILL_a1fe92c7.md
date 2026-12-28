---
name: createur-reseau-social
description: Concevoir et développer un réseau social complet (fonctionnalités, pages, designs nommés, organisation), PC d'abord puis tablette et mobile. À utiliser dès qu'on demande de créer, maquetter ou coder un réseau social, une communauté en ligne, un fil d'actualité, une messagerie sociale ou des pages de profil.
---

# Créateur de réseau social

## 1. Méthode de travail

1. **Cadrer** : poser ces questions si les réponses manquent (une seule fois, groupées) : nom, public, type (généraliste, photo, vidéo courte, professionnel, communautés), langue, couleurs, technologies imposées. Sans réponse, prendre : généraliste, français, palette du §3, stack du §9.
2. **Planifier** : lister les pages et fonctionnalités de la version visée (§2), faire valider si le projet est gros.
3. **Concevoir en PC d'abord** (1440 px), puis adapter à la tablette, puis au mobile (§4).
4. **Coder** par tranches complètes : interface, données, droits d'accès, puis tests.
5. **Vérifier** avec la liste du §10 avant de dire que c'est terminé.

## 2. Fonctionnalités

Priorités : **V1** indispensable au lancement, **V2** croissance, **V3** avancé.

| Domaine | V1 | V2 | V3 |
|---|---|---|---|
| Compte | Inscription e-mail ou téléphone, connexion, vérification, mot de passe oublié, déconnexion, suppression du compte | Connexion Google/Apple, double authentification, appareils connectés | Passkeys, badge vérifié, comptes multiples |
| Profil | Photo, couverture, nom, pseudo unique, bio, liste des publications | Liens, publications épinglées, profil privé | Statistiques, thème de profil |
| Relations | Suivre, ne plus suivre, abonnés et abonnements | Demandes d'abonnement, suggestions, amis proches | Import de contacts avec accord |
| Publications | Texte, images, modifier, supprimer, choisir l'audience | Vidéo, sondage, brouillons, mentions, hashtags, texte alternatif | Programmation, co-auteurs |
| Interactions | J'aime, commentaires, réponses, partage, enregistrer | Réactions variées, repartage avec commentaire | Collections |
| Fil | Fil chronologique des abonnements, chargement progressif | Onglet « Pour vous », masquer, « pas intéressé » | Recommandation avancée, choix de l'algorithme |
| Découverte | Recherche de personnes et de publications | Tendances, exploration par thème | Recherche avec filtres |
| Messagerie | Messages privés texte et image | Groupes, lu/non lu, réactions, messages vocaux | Appels audio et vidéo, chiffrement de bout en bout |
| Notifications | Dans l'application : abonnés, j'aime, commentaires, mentions | Push, e-mail, préférences | Regroupement intelligent |
| Stories et vidéos courtes | | Stories de 24 h, qui a vu | Vidéos verticales, direct |
| Communautés | | Groupes, rôles, règles | Événements, salons |
| Sécurité | Bloquer, signaler, limites anti-spam | Couper le son, filtres de mots, contrôle des commentaires | Détection automatique, procédure d'appel |
| Administration | Voir les signalements, retirer un contenu, suspendre | Rôles modérateurs, journal des actions | Tableaux de bord |
| Monétisation | | | Publicité, abonnements, pourboires, boutique |

## 3. Système de design « Baobab »

- **Couleurs (clair)** : fond `#F7F7F5`, surface `#FFFFFF`, texte `#17181A`, texte secondaire `#5F636B`, accent `#0F7B5F`, danger `#C0362C`, bordure `#E4E4E0`.
- **Couleurs (sombre)** : fond `#0F1113`, surface `#181B1E`, texte `#F1F2F3`, secondaire `#A3A8B0`, accent `#3CC49B`, texte sur accent `#0F1113`.
- **Police** : Inter ou police système. Tailles 13, 15, 17, 20, 28 px.
- **Espacements** : multiples de 4 (4, 8, 12, 16, 24, 32).
- **Formes** : cartes à coins 12 px, boutons pilule, avatars ronds (32, 40, 96 px).
- **Composants à créer une fois** : bouton, champ, avatar, carte de publication, compositeur, ligne de personne, onglets, fenêtre modale, menu, toast, squelette de chargement, état vide, barre de navigation.
- **Accessibilité** : contraste 4,5:1 minimum pour le texte, navigation au clavier, focus visible, zones tactiles d'au moins 44 px.

## 4. Adaptation aux écrans

On dessine le PC en premier, puis on réorganise. Ne jamais simplement rétrécir la page.

| Écran | Largeur | Navigation | Mise en page |
|---|---|---|---|
| PC | 1200 px et plus | Menu latéral gauche avec icônes et libellés (240 px) | 3 colonnes : menu, contenu (600 à 680 px), panneau droit (320 px) |
| Petit PC, tablette paysage | 900 à 1199 px | Menu réduit aux icônes (72 px) | Contenu et panneau droit étroit |
| Tablette portrait | 600 à 899 px | Menu en icônes | Contenu seul, panneau droit masqué |
| Mobile | moins de 600 px | Barre du bas : Accueil, Recherche, Publier, Messages, Profil | 1 colonne ; notifications dans l'en-tête ; modales en plein écran |

Au toucher, tout ce qui apparaît au survol sur PC doit avoir un bouton visible.

## 5. Catalogue des pages et de leurs designs

Chaque design porte un nom. L'utiliser dans les maquettes, le code et les échanges.

### A. Entrée

| Page | Nom du design | PC | Tablette et mobile |
|---|---|---|---|
| Accueil visiteur | **Vitrine** | Grande accroche à gauche, aperçu du produit à droite, sections en dessous | Accroche puis aperçu, bouton d'inscription fixe en bas |
| Inscription | **Marches** | Carte centrée, 3 étapes avec progression | Plein écran, une question par vue |
| Connexion | **Seuil** | Écran partagé : image et formulaire | Formulaire seul |
| Vérification de code | **Sésame** | Petite carte, 6 cases | Clavier numérique |
| Mot de passe oublié | **Boussole** | Carte centrée en 2 étapes | Plein écran |
| Premiers pas | **Jardin** | Grille de centres d'intérêt et de comptes à suivre | Liste à cocher, bouton « Continuer » fixe |

### B. Cœur du réseau

| Page | Nom du design | PC | Tablette et mobile |
|---|---|---|---|
| Fil d'accueil | **Agora** | 3 colonnes, compositeur en haut, suggestions à droite | 1 colonne, bouton flottant « Publier » |
| Créer une publication | **Atelier** | Grande modale : édition à gauche, aperçu à droite | Plein écran, outils au-dessus du clavier |
| Détail d'une publication | **Loupe** | Média à gauche, commentaires à droite | Média en haut, champ de réponse fixe en bas |
| Explorer | **Mosaïque** | Grille de 3 ou 4 colonnes avec filtres | Grille de 2 ou 3 colonnes |
| Recherche | **Radar** | Barre large, onglets Personnes, Publications, Groupes | Recherche plein écran avec historique |
| Tendances et hashtag | **Vague** | En-tête du sujet, fil, sujets liés à droite | En-tête compact et fil |
| Enregistrés | **Grenier** | Collections en grille | Liste de collections |

### C. Personnes

| Page | Nom du design | PC | Tablette et mobile |
|---|---|---|---|
| Mon profil et profil public | **Portrait** | Couverture, avatar en surimpression, onglets Publications, Médias, J'aime | Même ordre, boutons en pleine largeur |
| Modifier le profil | **Miroir** | Formulaire et aperçu en direct | Formulaire seul, bouton « Aperçu » |
| Abonnés et abonnements | **Cercle** | Modale avec onglets et recherche | Page plein écran |
| Statistiques | **Observatoire** | Chiffres clés et graphiques | Cartes empilées |

### D. Échanges

| Page | Nom du design | PC | Tablette et mobile |
|---|---|---|---|
| Messagerie | **Passerelle** | Liste des conversations et discussion côte à côte | Liste, puis discussion plein écran ; 2 volets en tablette paysage |
| Détails d'une conversation | **Tiroir** | Panneau à droite | Page dédiée |
| Appel | **Face-à-face** | Grille de vidéos, commandes en bas | Plein écran, vignette déplaçable |
| Notifications | **Carillon** | Liste groupée par jour, filtres | Liste simple |

### E. Contenus immersifs et communautés

| Page | Nom du design | PC | Tablette et mobile |
|---|---|---|---|
| Stories | **Lanterne** | Fond sombre, story centrée, flèches | Plein écran, toucher pour avancer |
| Vidéos courtes | **Cascade** | Vidéo verticale centrée, actions à côté | Plein écran, défilement vertical |
| Direct | **Scène** | Vidéo et discussion à droite | Discussion en surimpression |
| Liste des groupes | **Archipel** | Grille de cartes | Liste |
| Page d'un groupe | **Village** | Bannière, fil, règles et membres à droite | Onglets Fil, Membres, À propos |
| Événements | **Calendrier** | Liste et calendrier | Liste par date |

### F. Réglages, sécurité, système

| Page | Nom du design | PC | Tablette et mobile |
|---|---|---|---|
| Réglages | **Établi** | Catégories à gauche, détail à droite | Liste puis sous-page |
| Confidentialité et blocages | **Rempart** | Interrupteurs groupés avec explications | Même chose en 1 colonne |
| Signaler | **Sentinelle** | Modale guidée en 3 étapes | Feuille montant du bas |
| Aide | **Phare** | Recherche et catégories | Accordéons |
| Conditions et vie privée | **Parchemin** | Sommaire à gauche, texte à droite | Sommaire repliable |
| Erreurs 404, 500, hors ligne | **Oasis** | Illustration, explication, bouton de retour | Identique |
| Modération | **Tour de garde** | File des signalements, contenu, décision | Consultation et actions urgentes |
| Administration | **Cockpit** | Indicateurs, utilisateurs, journal | Indicateurs essentiels |

### Gabarit de référence « Agora » (PC)

```
+-----------+---------------------------+----------------+
| Logo      | Pour vous | Abonnements   | Recherche      |
| Accueil   | [ Quoi de neuf ?        ] |                |
| Explorer  | ------------------------- | Tendances      |
| Messages  | (o) Nom @pseudo · 2 h     |                |
| Notifs    | Texte et média            | Suggestions    |
| Profil    | J'aime  Commenter  Part.  |                |
| [Publier] | ------------------------- | Liens légaux   |
+-----------+---------------------------+----------------+
```

## 6. États obligatoires de chaque page

Chargement (squelettes), vide (message et action), erreur (bouton « Réessayer »), hors ligne, accès refusé, contenu supprimé. Pour les actions : retour immédiat, puis annulation visible si le serveur refuse.

## 7. Organisation des pages

```
Visiteur
  /                     Vitrine
  /inscription          Marches
  /connexion            Seuil
  /verification         Sésame
  /mot-de-passe         Boussole
  /legal                Parchemin

Membre
  /bienvenue            Jardin
  /accueil              Agora        (+ Atelier en modale)
  /explorer             Mosaïque
  /recherche            Radar
  /tag/:nom             Vague
  /p/:id                Loupe
  /u/:pseudo            Portrait     (+ Cercle)
  /profil/modifier      Miroir
  /statistiques         Observatoire
  /enregistres          Grenier
  /messages/:id?        Passerelle   (+ Tiroir, Face-à-face)
  /notifications        Carillon
  /stories/:id          Lanterne
  /videos               Cascade
  /direct/:id           Scène
  /groupes              Archipel
  /groupes/:id          Village
  /evenements           Calendrier
  /reglages             Établi       (+ Rempart)
  /aide                 Phare

Équipe
  /moderation           Tour de garde
  /admin                Cockpit
```

Règles : menu principal de 7 entrées au maximum ; toute page importante a sa propre adresse ; le bouton retour fonctionne et garde la position dans le fil ; les routes membre et équipe sont protégées côté serveur.

## 8. Parcours à tester

1. Visiteur → inscription → vérification → premiers pas → fil rempli.
2. Publier une photo → la voir dans le fil → la modifier → la supprimer.
3. Chercher une personne → la suivre → lui écrire.
4. Recevoir une notification → ouvrir la publication → répondre.
5. Signaler → traiter dans la modération → informer les personnes concernées.

## 9. Technique

- **Stack par défaut** : Next.js, TypeScript, Tailwind CSS, PostgreSQL, stockage d'objets pour les médias, temps réel par WebSocket.
- **Tables** : users, profiles, follows, blocks, posts, media, comments, reactions, saves, hashtags, conversations, members, messages, notifications, reports, groups.
- **Dossiers** : `app/` (routes), `components/` (interface), `features/` (un dossier par domaine), `lib/` (données, authentification), `tests/`.
- **Sécurité** : mots de passe hachés, droits vérifiés côté serveur, validation des entrées, protection XSS et CSRF, limites de débit, contrôle des fichiers envoyés, métadonnées de localisation retirées des photos.
- **Performance** : images compressées, chargement différé, pagination par curseur, usage correct sur connexion lente.
- **Loi** : respecter la loi sur les données personnelles de chaque pays visé, fixer un âge minimum, demander le consentement, permettre l'export et la suppression des données. Faire relire par un juriste.

## 10. Vérification finale

- [ ] Chaque page fonctionne à 1440, 1024, 768 et 375 px.
- [ ] Thèmes clair et sombre lisibles.
- [ ] Tous les états du §6 existent.
- [ ] Un membre ne peut ni lire ni modifier les données privées d'un autre.
- [ ] Blocage et signalement fonctionnent partout.
- [ ] Navigation au clavier possible.
- [ ] Les parcours du §8 réussissent.
- [ ] Ce qui n'est pas fait est annoncé clairement.

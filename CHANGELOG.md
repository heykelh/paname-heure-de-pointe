# Historique — Paname Heure de Pointe

Toutes les étapes du projet, de la première maquette à aujourd'hui.
Les dates sont celles des commits sur GitHub (`heykelh/paname-heure-de-pointe`) quand elles existent.

---

## v1.3.0 — « Tout le métro » (décembre 2026)

### Réseau et plan
- Les **16 lignes de métro** (1 à 14, 3bis, 7bis) et leurs 321 stations rejoignent les 5 RER. Branches et boucles à sens unique respectées (lignes 7, 7bis, 10 et 13).
- L'itinéraire évite les longs couloirs quand un trajet voisin est meilleur, et indique la longueur de chaque correspondance.
- **Nouveau plan** aux vraies positions : filtre par ligne, zoom (deux doigts, molette, boutons), déplacement au doigt, recherche sans accents, bouton « Trajet au hasard ».
- Pastilles rondes pour le métro, carrées pour le RER ; « Ligne 4 » et « RER B » partout.

### Les vrais couloirs
- 302 trajets de quai à quai, d'après OpenStreetMap : virages, chicanes, épingles, escaliers, escalators, dans l'ordre et dans les deux sens. 43 correspondances sans relevé sont générées, toujours identiques.
- Panneaux, fil de couleur au sol, et **mini-plan** du vrai tracé avec votre position.
- Personne n'apparaît plus dans un mur : rats, projectiles et cortèges compris.

### Les rames
- Wagon de métro plus étroit, quatre ambiances selon le matériel, voiture suivante visible ou porte fermée, liseré et plan de ligne avec les prochaines stations.
- Accélération, croisière, freinage : la foule penche. Métro aérien (lignes 2, 5 et 6) et Seine entre Passy et Bir-Hakeim.
- Sons de synthèse : pneus, rails, sonnerie de fermeture. Aucun son existant n'a été modifié.
- Trajets longs : 5 arrêts joués au maximum, les autres défilent dans le bandeau.

### Et aussi
- 6 spécialités de station : Saint-Lazare, Montparnasse, République, Barbès, Trocadéro, Pigalle.
- La carte du HUD affiche le prochain arrêt en entier.
- Crédit des données dans Options. Records, tenues et réglages conservés.

---

## v1.2.0 — « Caca Wars » (octobre 2026)

### Nouveau mode : Caca Wars, la guerre du caca
- « Aucun train ne circule… ou presque. » Un bestiaire rien qu'à lui : **lanceur de caca**, **Shlagg ultime** (il vous suit et lance trois projectiles à la fois), **chien sans laisse** (il laisse des mines), **pigeon bombardier** (fientes).
- **Le Colombin** : une ombre grossit au sol, puis BOUM. S'il vous tombe dessus : **sérénité à zéro direct** (titre « Bouffeur de colombin en pleine poire — Miam miam, Nutella j'adore ça… t'as la réf ? »). Protégé par le Pardon, la bulle ou le Maxi gun vapeur.
- Objets : **Maxi gun vapeur** (8 s, pulvérise tout ce qui arrive devant vous, même le colombin), **pince à linge** (dégâts divisés par deux), **PQ** (+12 sérénité).
- Dans le train, la guerre continue, et **s'asseoir ne recharge plus la sérénité**.
- Taches marron sur l'écran (« SPLAT »), musique de marche ridicule (tuba), annonces dédiées, score ×2.
- 6 titres dédiés (Zéro trace, Pot de chambre ambulant, Nettoyeur haute pression, Esquiveur de colombin, Vétéran de la guerre du caca…).

### Le wagon, version logique
- Les voyageurs **montent et descendent par les portes** et **circulent par l'allée centrale** (fini de traverser les sièges).
- **Durée du trajet proportionnelle au nombre de stations** : 1 station ≈ 17 s, 2 ≈ 26 s, 4 ≈ 44 s.

### « Vous me laissez votre place ? »
- Quand la **dame à la canne** ou la nouvelle **femme enceinte** arrive à côté de votre siège, le jeu propose 3 réponses : « Oui, avec plaisir la vieille ! », « Non, dégage sale boomer ! », « Pourquoi ? Y a pas d'autres places libres ? Va là-bas ! ».
- Elles réagissent **à voix haute** (synthèse vocale) : remerciements si oui, insultes de mamie si non, « Bah voilà, fallait le dire ! » s'il y avait vraiment une place, ou « Y a RIEN là-bas, petit insolent ! » sinon.
- Conséquences : héroïsme +1 (+2 pour la femme enceinte), ou sérénité et héroïsme en moins. Titres « Ennemi des boomers », « Ami des cigognes », « Agent d'orientation bénévole ».
- La dame a maintenant une teinte de peau aléatoire partout (y compris dans « Les gens du métro » et une fois assise).

### Incidents
- **Malaise voyageur**, **agression voyageur**, **agression conducteur** : annonces aigries et provocatrices, le train s'arrête entre deux stations (un voyageur s'effondre, la foule s'agite), le couloir suivant est plus long et bondé quand les trains sont supprimés. Titre « Otage du RER ».

### Nouveaux personnages
- **Shlagg à la casquette** rouge et blanche : « Ça va mal finir ! » (audio uniquement, pas de bulle).
- **Le Wesh** : survêt' brillant, sacoche, baskets fluo : « Wesh ! ».
- **Guitariste relou** : il se fait passer pour un mendiant ; lui donner une pièce est un **piège** (sérénité en moins, pas d'héroïsme) : « C'est pas en lui donnant une pièce qu'il va la mettre en veilleuse. »
- **Jean-Célestin** : se prend pour une racaille, tongs, pieds de Twingo accidentée, t-shirt de waifu, il vous suit pour vous parler de son build (et il sent).
- **Femme enceinte** (wagon).
- « Personne basique » devient **PNJ de base** : le relou de base qui se met toujours là où il ne faut pas, au pire moment.

### DarkSide
- **Plus de policiers** : trop durs à esquiver dans le wagon. La seule menace est votre colère qui retombe (réactivables dans `config.js` → `dark.police`).

### Tutoriel
- Nouveau bouton **Tutoriel** (mis en avant tant qu'il n'a pas été fait) : une course guidée Nation → Châtelet avec un synopsis drôle. On apprend à bouger, ramasser, esquiver, utiliser un objet, donner au mendiant, s'asseoir et répondre à la mamie. Fin : le « Diplôme du RER ».

### Fin de partie
- Le **game over affiche un titre de la honte** (« Pétage de câble certifié », « Burn-out express », « Pot de chambre ambulant »…).
- Nouveaux titres et nouvelles lignes de statistiques (incidents, places refusées, cacas reçus).

### Son
- Voix (synthèse vocale, remplaçables par fichiers) pour la mamie, la femme enceinte, le Shlagg à la casquette, le Wesh et Jean-Célestin.
- Nouveaux sons : splat, plop, prout, alerte et impact du colombin, vapeur, pince, guitare désaccordée, piège, annonce d'incident, aboiement, mouches. Musique « caca ».
- Aucun son existant n'a été modifié.

---

## v1.1.0 — « DarkSide » (octobre 2026)

### Mode DarkSide
- Quand la sérénité tombe à zéro, l'écran de game over propose de **péter un câble** (une fois par course).
- Ambiance apocalyptique : teinte rouge sombre, vignette, cendres qui tombent, éclairs, musique originale « darkside ». Le personnage a les yeux rouges, les sourcils froncés et de la vapeur qui sort des oreilles.
- La jauge de sérénité devient la **jauge de MALVEILLANCE** (« M ») : elle monte en bousculant les gens, en les volant (pièces), en effrayant les pigeons et les rats, et redescend toute seule. Jauge pleine : **rage** (vitesse ×1,3).
- Si la malveillance retombe à zéro : **retour au calme** (sérénité 30 %), la course continue normalement (titre « Phénix du RER »).
- **Policiers** (uniquement en DarkSide) : ils vous poursuivent, montent dans le wagon aux stations ; s'ils vous touchent, vous êtes **arrêté**. Semés au bout de 14 s.
- Écran de fin sombre avec ses propres statistiques (victimes, pièces volées, pigeons martyrisés, rats écrasés, mendiants dépouillés, mamies poussées, contrôleurs renversés, policiers semés, malveillance max), 12 titres sombres, record « darkside » et carte de partage sombre.

### Nouveaux personnages
- **Le vieux jeune** : 45 ans, casquette à l'envers, il crie **« SIX SEVEN ! »** (voix du téléphone) quand on le bouscule.
- **Le rat** (rare) : traverse le couloir à toute vitesse.
- **Le vendeur de maïs** (Gare du Nord) : il vous lance des épis de maïs, à esquiver.
- **Le policier** (DarkSide).

### Spécialités des stations
- Châtelet : plus de contrôleurs et des Shlaggs **relous** qui vous suivent (« HÉ ! »). Gare du Nord : vendeurs de maïs. Gare de Lyon et CDG : valises. La Défense : traders qui courent. Stade de France : supporters en bande. Saint-Michel : théologistes et musiciens. Marne-la-Vallée : enfants et poussettes. Nation : cortèges. Champ de Mars : touristes. Annoncées par une notification.

### Objets
- **Armes débloquées avec les pièces** : à 15 pièces ramassées, le *Parapluie de la justice* apparaît sur le côté ; à 35, la *Baguette tradition*. Ramassez-la, puis touchez un voleur : **« Menace éliminée ! »**, héroïsme +2 (2 utilisations, 25 s).
- **Ticket valide** (Sans Navigo, rare) : immunisé contre les contrôleurs pour toute la course. Mentionné à la fin : « T'as récupéré un ticket par terre, t'as pas honte ? ».
- **Aura de sécurité** : éjecter des gens coûte désormais de l'héroïsme (−1 toutes les 3 éjections), signalé par une notification et dans les statistiques.
- **Pardon** : chaque bousculade est notifiée avec un mot drôle (« Dégage ! », « Oupla ! », « Barre-toi ! », « Pardon, pardon… ») et la personne est écartée.

### HUD et notifications
- Le smiley de la jauge est remplacé par un grand **S** (sérénité), ou **M** (malveillance) en DarkSide.
- Notifications avec un **portrait de la tête aux épaules** (agrandi ×2) et une nouvelle police pixel 5×7 plus lisible.
- La **mamie** remercie avec une **voix de grand-mère** quand on lui cède sa place, et apparaît en notification.

### Le personnage
- Menu **Personnage** sur l'écran titre : 10 skins (4 libres, 6 à débloquer : Héros, Gréviste, Infirmier, Doré, Shiny, Punk) et 4 teintes de peau.
- Le joueur est toujours repérable : **contour jaune**, **flèche** au-dessus de la tête et anneau au sol.
- Graphismes des personnages améliorés : marche en 4 images (bras qui se balancent), reflets dans les cheveux, barbes, moustaches, lunettes, lunettes noires, joues roses, nouvelles coiffures (béret, bandeau, crête, casquette à l'envers).

### Son
- **Saxophone** (composition originale) : sous 20 % de sérénité, il arrive et joue **de plus en plus fort** (titre « Saxophoniste du désespoir »). Un fichier `music-sax.mp3` peut le remplacer.
- Nouveaux sons : sirène, arrestation, rage, claque, couinement du rat, lancer de maïs, arme, « BAM », ticket, déblocage de skin…
- Correction : ton fichier `game-over.mp3` est maintenant bien utilisé pour le game over (avant, seul `over.mp3` était reconnu).
- Aucun son existant n'a été modifié.

### Titres
- 21 nouveaux titres (Phénix du RER, Ramasseur de ticket, Justicier du RER, Bulldozer de l'aura, Saint du RER, Épouvantail à maïs, Fan de SIX SEVEN, Radin d'or, Fusée de Châtelet, Touriste du dimanche…) + titres par défaut tirés au hasard, et 12 titres DarkSide.

---

## v1.0.0 — « Grève & Pandémie » (octobre 2026)

La première version complète du jeu. Objectif : que chaque partie soit une expérience différente, drôle et partageable.

### Nouveaux modes de jeu (4 au total)
- **Grève** : deux fois plus de monde, groupes plus gros, couloirs et trajet plus longs, 34 voyageurs debout et une seule place libre dans le wagon. **Cortèges de manifestants** qui traversent le couloir avec leur banderole « GRÈVE ! », **trottinettes** qui foncent en diagonale, fanfare de cortège, annonces spéciales. Bonus : +3 héroïsme, score ×1,5.
- **Pandémie** : la plupart des gens sont **masqués** (souvent sous le nez), **tousseurs** avec nuage de toux, **zombies** qui vous suivent jusque dans le wagon, **gel hydroalcoolique** (+15 sérénité), **rouleaux de PQ** (+5 pièces), musique façon film de zombies. Bonus : +3 héroïsme, score ×1,5.
- Écran de choix du mode refait : 4 cartes colorées avec le **record** de chaque mode.

### Rejouabilité
- **Événement du jour** tiré à chaque course : pluie (sol glissant), canicule (la sérénité fond), fête de la musique, soldes, soir de match, touristes, pleine lune (raretés ×3). Annoncé dans le synopsis, l'écran de course, le HUD et le bandeau d'annonces.
- **Shlaggs rares** : Shlagg à la Rolex (+8 pièces, +1 héroïsme) et **Shlagg Shiny** qui change de couleur, scintille et vous fuit (+15 pièces, +3 héroïsme). Notification à leur apparition.
- **Série zen** : toutes les 15 s sans bousculade, des pièces en bonus.
- Synopsis : 5 histoires différentes.

### Nouvel objet : Aura de sécurité
- 7 secondes dans une **bulle** : les gêneurs qui la touchent rebondissent, s'envolent en tournoyant avec un cri drôle (sifflet à coulisse) et disparaissent dans un « POF ». Dans le wagon, la bulle écarte la foule. Musique dédiée.

### Le Pardon
- Nouvelle icône : **deux mains jointes** (au lieu de l'étoile), dans le couloir, le HUD et au-dessus du joueur.

### HUD et notifications
- HUD agrandi (36 px) et redessiné.
- **Notifications en haut à droite** : avatar du personnage percuté, son nom et sa réplique, au moment de son cri. Le terrain reste dégagé (les bulles de texte qui cachaient le personnage sont supprimées). Seuls de petits chiffres s'envolent (« -6 », « +15 », « POF ! »).
- File d'attente des notifications (max. 3), barre de temps restant.
- Quand il ne se passe rien : l'**objectif** en cours (quai, prochain arrêt, sortie).
- **Nouvelle jauge de sérénité** : barre lisse aux coins arrondis, reflet, éclat qui glisse, traînée blanche après un choc, couleur verte → jaune → rouge clignotant, pourcentage, et un **visage d'humeur** (souriant, neutre, inquiet avec goutte de sueur, furieux qui fume). Fini les petits carrés.
- Effets actifs (Pardon, bulle, feuille) avec leur temps restant.
- Bouton pause déplacé en bas à gauche.
- Mini-police pixel 3×5 pour le HUD.

### Graphismes des personnages
- Nouveaux sprites **12×18 avec ombrages** (au lieu de 10×15), 8 coiffures (courte, longue, casquette, chauve, chignon, capuche, volume, bonnet), 4 silhouettes (normale, manteau long, costume-cravate, robe).
- Chaque personnage a son look : Shlagg en vieux manteau, voleur à capuche et loup, contrôleur en casquette et cravate, théologiste en robe blanche, tchipeur en bonnet avec sa bulle « TCHIP », dame à chignon…
- Masques, zombies (bras tendus, yeux rouges), manifestants (chasuble, drapeau, banderole), trottinette, tousseur (nuage), Rolex (lunettes noires, chaîne en or, montre qui brille), Shiny (palette arc-en-ciel).
- Le joueur porte une casquette bleue ; pendant le Pardon, sa tenue change de couleur et des mains jointes flottent au-dessus de lui.

### Le wagon, version réaliste
- À chaque station : les portes s'ouvrent (animation), on voit **le quai et les gens qui attendent**, le **nom de la station** s'affiche.
- **Des voyageurs descendent** : certains debout marchent jusqu'à la porte, des voyageurs assis se lèvent (leur place se libère et clignote).
- **D'autres montent** par les portes, et certains **foncent sur les places libres** : si vous êtes trop lent, « Place volée ! ».
- Zombies et tousseurs à bord en Pandémie, manifestant en Grève, voyageurs masqués.

### Fin de course
- **Titre drôle** parmi 23 (Roi de la fraude, MVP du don de la place, Meilleur donateur de pièces, Tu t'es fait trop peta des thunes petite frappe, Chasseur de Shlagg Shiny, Patient zéro, Baron du PQ, Bulle humaine, Ninja du métro, Picsou de Châtelet…) + 2 mentions.
- **Note S à D**, **score**, **record par mode** (« NOUVEAU RECORD ! »).
- Statistiques détaillées : bousculades, événement, correspondances, temps, amendes.
- **Image de partage 720×1280** (format story) en pixel art, partagée directement depuis le téléphone ou téléchargée.
- Game over : résumé des bousculades, pièces et héroïsme.

### Son
- Nouvelles musiques : fanfare de cortège (Grève), ambiance zombie (Pandémie), boucle « bulle » (Aura).
- Nouveaux bruitages : bulle, éjection, Shiny, Rolex, gel, PQ, toux, cortège, sonnette, notification, série zen, place volée, note, record. Cris pour manifestant, trottinette, tousseur, zombie.
- Tous remplaçables par des fichiers (`public/sounds/`).

### Architecture (préparation des spin-offs)
- `src/theme/paname.js` : tout ce qui est propre à Paris (lignes, stations, plan, couleurs, logo, hashtag).
- `src/data/modes.js`, `events.js`, `titles.js` : modes, événements et titres séparés du moteur.
- `game/notify.js`, `game/stats.js`, `render/hud.js`, `render/font.js`, `render/text.js`, `ui/share.js` : nouveaux modules.
- Documentation : README détaillé, ce CHANGELOG, `CLAUDE.md`, `docs/GAME_DESIGN.md`, `docs/SPINOFF_GUIDE.md`, skill `.claude/skills/spinoff-heure-de-pointe`.
- Cache hors ligne : `phdp-v1.0.0`.

---

## v0.9.1 — Volume des sons (octobre 2026)
- `public/sounds/index.json` accepte un objet `{ "nom": volume }` pour régler le volume de chaque son (la liste simple marche toujours).
- Les musiques en fichier respectent aussi leur volume.
- Précision sur les sons du pigeon (`coo`, `flap`) et du Pardon (`star`, `music-star`).

## v0.9 — Tes propres sons (8 octobre 2026)
- Chaque bruitage et chaque musique peuvent être remplacés par un fichier mp3 dans `public/sounds/` (déclaré dans `index.json`), avec variantes tirées au hasard (`hit-tchipeur-2`…).
- Musiques en fichier jouées en boucle (`music-menu`, `music-corridor`…).
- Nouveaux sons d'arrivée : `quai` (le train entre en gare) et `sortie` (l'air libre, les oiseaux).
- Premiers sons personnels ajoutés au dépôt (game over, collisions, musiques).

## v0.8 — Tourniquets et HUD net (8 octobre 2026)
- **Tourniquets animés** : bip Navigo, voyant vert, bras qui pivote.
- **Mode Sans Navigo** : tapoter vite pour sauter le tourniquet, foule qui fait « ohhh », message « Oh le fraudeur ! Sale pauvre ! ».
- **HUD net** : le texte est « binarisé » (plus de flou).
- Correction : écran blanc dû à un bloc collé hors de sa fonction (depuis, les fichiers sont toujours livrés en entier).

## v0.7 — Synopsis et bruitages drôles (6 octobre 2026)
- **Synopsis** en début de course (petites histoires trop sérieuses).
- Les phases ne commencent plus toujours aux tourniquets (correspondance : on descend du train).
- **Un bruitage drôle par personnage** (vrai « tchip », rot, accordéon faux, « hihihi »…).
- **Étoile (Pardon) de 8 s** avec un thème original, « Envol ».
- **Teintes de peau** : les personnages négatifs n'ont plus que des teintes claires ; toutes les teintes pour les personnages bienveillants. Le tchipeur n'est plus systématiquement noir.

## v0.6 — Le vrai projet (6 octobre 2026)
- Passage d'une démo à un **vrai projet** : Vite + Capacitor (Android, iOS), code découpé en modules.
- **Français / anglais**, options (musique, bruitages, ambiance, vibrations, langue).
- **pnpm sécurisé** (versions exactes, `minimumReleaseAge`, aucun script d'installation) au lieu de npm, après les attaques récentes de la chaîne d'approvisionnement npm.
- Résolution des erreurs d'installation (`ERR_PNPM_IGNORED_BUILDS`, Corepack, `MINIMUM_RELEASE_AGE`).
- PWA installable et jouable hors ligne, **mise en ligne sur Vercel**.

## v0.5 — Les 5 RER
- Ajout des lignes **C (jaune), D (verte), E (rose)** avec leurs grandes stations, en plus de A et B.
- Plan interactif du RER, calcul d'itinéraire avec correspondances.

## v0.4 — Plus drôle, plus réaliste
- Couleurs réelles du métro et du RER (au lieu d'une palette de jeu existant).
- Phase wagon plus serrée et réaliste (strapontins, freinages, dame à la canne).
- Pièce au son 8 bits, **Feuille de légèreté** (on rapetisse 8 s).
- Ambiance plus drôle (annonces absurdes, répliques).

## v0.2 / v0.3 — Style rétro NES
- Passage au **pixel art NES** (180×320, sans lissage), sons chiptune.
- Carrelage blanc biseauté, plaques émaillées bleues, frise orange.

## v0.1 — La démo
- Première démo jouable construite à partir du **GDD**, de la transcription vidéo et des photos de la **maquette papier** : couloirs, foule à éviter, jauge de sérénité, pièces, héroïsme.

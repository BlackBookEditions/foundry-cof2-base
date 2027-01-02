# 3.2.0

## Améliorations

- Manœuvres de combat (p. 217-218) : Distraire, Gêner, Repousser, Bloquer, Désarmer, Aveugler, Renverser et Étourdir, avec leurs modificateurs et leurs effets. Elles se lancent depuis la fiche, le token ou une macro. Nécessite le système co2 3.2.0.
- Nouvel état « Désarmé », posé par la manœuvre Désarmer.
- Nouveaux états « Gêné » (-5 en attaque), « Distrait » (-5 en DEF, -10 aux tests de PER) et « Acculé », posés par les manœuvres Gêner, Distraire et Repousser. Le MJ peut poser Gêné et Distrait à la main, avec leur malus. Celui d'Acculé dépend de la FOR de l'attaquant : seule la manœuvre l'applique.
- Capacité Manoeuvre du guerrier : son dé bonus s'applique automatiquement aux manœuvres (compendium et prétiré Isildenn d'Alistaïr). Les personnages existants doivent reprendre la capacité depuis le compendium.
- Rencontres : le label « attaque contact », saisi sur l'attaque de dix adversaires, est retiré, comme pour la plupart des autres (Chasseur ailé, Chimère, Chimère draconique, Écuyer, Être féerique, Gobelin de base, Rhinocéros, Sanglier, Scorpion ou araignée, Skrambler).
- Guide du système : section sur les manœuvres de combat, fenêtre du jet opposé (bonus, malus, Maj + clic), dés visibles au survol des résultats. Quatre captures ajoutées, quatre mises à jour.
- Assistant de création de personnage pas à pas, d'après le chapitre 1 du Livre des règles. Il s'ouvre par le bouton « Créer un personnage » de la section Livre des règles du menu latéral. Les étapes sont : profil, peuple, caractéristiques (séries polyvalent, expert, spécialiste et méthode rapide), voies et capacités (dont la Voie du mage et le rang 2 des mages), équipement (échanges avec l'accord du MJ, bourse de 2d6 pa), touche finale (idéal, travers, origine et secrets tirés dans les tables, âge, taille, poids, langues) et récapitulatif. La saisie est conservée si la fenêtre ou Foundry se ferme. Un joueur qui n'a pas le droit de créer d'acteur envoie son personnage au MJ, qui le relit depuis le menu latéral, puis le crée et le lui attribue, ou le renvoie avec un mot. Le MJ suit en direct, en lecture seule, la création de chaque joueur, même quand plusieurs créent en même temps. Si le joueur crée lui-même son personnage, le MJ en est prévenu dans le tchat. La fenêtre garde à gauche les étapes et le personnage en cours de création, et prend la couleur de la famille du profil. Le survol d'un profil, d'un peuple ou d'une voie en donne le détail. Le profil, le peuple, les voies et l'équipement sont ajoutés comme par un glisser-déposer sur la fiche. Les autres modules peuvent compléter l'assistant par `game.modules.get("cof2-base").api` et le hook `cof2-base.creationSetup`.
- Passage de niveau assisté, d'après le chapitre 2 du Livre des règles. Il s'ouvre par la flèche à côté du niveau, sur la fiche du personnage, et fait gagner un niveau à la fois. Les capacités de chaque voie s'affichent en blocs illustrés : un clic en choisit une, avec les rangs qui lui manquent, et un rang hors d'atteinte dit pourquoi. Le survol montre la description, et un clic droit garde une capacité à côté pour la comparer. La voie de prestige a sa section dès le niveau 5, avec le prérequis que mentionne sa description. La fenêtre gère l'oubli de capacités (changement d'orientation), le point orphelin, l'ajout d'un second profil ou d'une voie de prestige, et les PV des profils hybrides. Un récapitulatif montre les gains avant de valider, puis une carte de tchat les résume pour le MJ et les propriétaires du personnage.
- Historique des niveaux : les choix faits à chaque niveau, création comprise, sont enregistrés sur le personnage. Le MJ les consulte par le bouton à côté du niveau.

## Corrections

- Menu latéral : la balise du lien vers le site de l'éditeur est désormais fermée.

# 3.1.1

## Améliorations

- Guide du système mis à jour pour la 3.1 : capacités qui utilisent l’arme équipée (choix de l’arme, type et propriétés des DM, arme à distance nécessaire), type des DM des capacités du livre et éléments au choix du joueur, multiplication ou division de `@arme.dmg`, résumé d’une action. Deux captures ajoutées.

# 3.1.0

## Améliorations

- Capacités : les DM de 35 capacités portent désormais un type. Les RD, résistances, immunités et vulnérabilités de la cible sont donc prises en compte.
  - Feu : Arc de feu, Épée de feu, Explosion de feu, Explosion différée, Flamme de l’été, Flèche de feu, Immolation, Métal brûlant, Métamorphose élémentaire (Feu), Morsure de la forge, Mur de feu, Rune de garde, Souffle enflammé de Drake, Tornade de feu et Vague de feu.
  - Électricité : Appel de la foudre, Contrôle climatique, Foudre, Foudres divines et Sous tension.
  - Froid : Frimas de l’hiver et Souffle glacial (celle du mage et celle de créature).
  - Acide : Mur acide et Sang mordant.
  - Poison : Affinité au poison, Poison, Poison mortel, Poison rapide et Venin.
  - Maladie : Fièvre des goules.
  - Mental : Attaque mentale.
  - Son : Attaque sonore et Cri de la banshee.
  - Chute : Pont arc‑en‑ciel.
  - Affinité au poison, Épée de feu, Métamorphose élémentaire (Feu) et Morsure de la forge : le bonus aux DM est compté à part, avec son propre type.
  - Rune de garde est réglée sur le feu. Si un autre élément est choisi, le type est à changer dans la résolution.
  - Les capacités dont l’élément est choisi par le joueur restent sans type : Arme élémentaire, Aura élémentaire, Élément puissant, Flèche élémentaire, Sort illusoire et Souffle du dragon.
- Prétirés : les mêmes types sont saisis sur les capacités de six d’entre eux.
  - Elluwëe Chanrëa : Foudres divines.
  - Helga Martellame : Métal brûlant, Morsure de la forge et Rune de garde.
  - Ionas Melenwë : Foudre et Sous tension.
  - Keyrel de Xélys : Appel de la foudre, Arc de feu, Explosion de feu et Flèche de feu.
  - Korléon Chanterune : Attaque sonore.
  - Tybur Prestepied : Sang mordant.
- Rencontres : trois adversaires ont une action par élément, avec son type de DM. Choisissez celle qui correspond à la créature.
  - Chimère draconique (p. 277) : Souffle de feu, de froid, d’acide ou d’électricité, selon la couleur de la tête de dragon.
  - Elémentaire, la créature d’Invocation d’élémentaire (p. 157) : attaque de contact de feu (et +1d4° DM), d’eau (acide, avec un dé bonus), d’air (électricité) ou de terre (contondant).
  - Prêtre kobold (p. 289) : attaque magique de feu, de froid, d’acide ou d’électricité, selon la couleur de ses écailles.
- Guide du système : avec `@arme.dmg`, les DM ont aussi le type et les propriétés de l’arme équipée, et une fenêtre demande laquelle utiliser si plusieurs conviennent (système co2 3.1.0).
- Les capacités et les rencontres déjà présentes dans un monde ne sont pas modifiées : il faut les reprendre depuis le compendium, ou choisir le type à la main dans la résolution.

## Corrections

- Frappe concentrée, Frappe du justicier, Tir de barrage et Tir de grenaille : les DM de l’arme sont multipliés ou divisés en entier. Auparavant, seul le bonus de l’arme (la FOR, par exemple) l’était. Les prétirés Eugénie Falkkenblitz (Tir de barrage, Tir de grenaille) et Mahardil Al Issoum (Frappe du justicier) sont corrigés aussi.

# 3.0.0

## Améliorations

- Rencontres : les attaques portent un type de dommages, et une composante distincte quand le livre en donne une (froid du Vampire ancien et de la CryoHydre, poison de la dague du Sorcier et du dard du Scorpion). Les dés d'attaque sournoise ne sont plus doublés en critique.
- Rencontres : les RD, résistances, immunités et vulnérabilités du livre sont saisies sur les fiches et prises en compte par les cartes de dommages. Les actions à activer à la main pour ces défenses sont supprimées.
  - Les créatures non vivantes, le Démonet et l'Arbre animé sont immunisés aux DM de poison et de maladie (p. 260 et 278).
  - Les morts-vivants ont une RD 5 contre le froid (p. 299 et 301).
  - Squelettes, Zombies, Licorne et Loup lycanthrope : leur résistance ou leur RD ne vaut que contre les armes, un sort à DM physiques la contourne.
  - Chef orc et Chef gnoll : la capacité Commandant s'active à la main quand au moins 4 subordonnés sont à moins de 20 m, et divise alors tous les DM subis par 2 (p. 283 et 294).
- Guide du système mis à jour pour la 3.0.0 : types de dommages et propriétés, défenses contre les dommages, réussite critique, tests opposés, résolutions renommées, résumé d'une action, « Vue actions » et récupération rapide. Les captures d'écran concernées sont refaites, et cinq sont ajoutées.
- Cette version nécessite le système co2 3.0.0.
- Les rencontres déjà importées dans un monde ne sont pas modifiées : il faut les réimporter depuis le compendium.

## Corrections

- Assassin : la fiche avait une RD de 15 absente du livre (p. 262).
- Momie auguste : la putréfaction inflige 1d10 DM par round et l'injonction mortelle 2d8+10 DM (p. 291).
- Chef bandit : l'Attaque en traître reprenait les valeurs du worg. Elle est à +6 et inflige 1d8+3 DM, plus 1d4, sans dé bonus en attaque (p. 263).
- Garde du corps : la RD 5 s'applique à la créature protégée, et non au garde du corps (p. 265). La capacité du compendium d'objets est corrigée aussi.
- Domination : la capacité n'est plus à la fois « Temporaire » et porteuse d'un effet supplémentaire. Son bouton ne reste plus sur « Désactiver » après le lancer. La capacité d'Ionas Melenw est corrigée aussi.
- Danse irrésistible (dont celle de Korléon Chanterune), attaques magiques du Dragon des forêts, du Shaman orc et du Sorcier : la cible s'opposait avec 1d20 sans aucun bonus. Elle utilise désormais son attaque magique.
- Bâton de druide de Skodja Brandebois : les DM de « Attaque avec AGI » ajoutent bien l'AGI.
- Amitié animale, Cécité, Enkystement lointain, Esquive acrobatique (dont celle de Korléon Chanterune), Nuées de criquets et Pétrification : le jet était critique dès 16. Il suit désormais le seuil de critique du personnage.
- Nuée d'insectes de Skodja Brandebois : le malus en attaque magique visait aussi le lanceur, qui subissait alors l'effet et ses DM. Il ne vise plus que la cible.
- Maître de la survie de Skodja Brandebois : la capacité coûtait 0 point de capacité. Son coût suit désormais son rang, comme dans le compendium d'objets (#103).
- Voie du fauve, Moine et Prêtre : retrait de références à des capacités et des voies qui n'existent plus.
- Livre des règles, « Le personnage » : l'image de la Voie du déplacement ne s'affichait pas.
- Foundry en anglais : les textes du module s'affichaient sous forme de clés (`COFBASE.…`). Ils s'affichent désormais en français, comme ceux du système.
- Guide du système : neuf liens internes ne menaient pas à la bonne section. Le nombre de cibles d'une résolution accepte une formule, contrairement à ce qui était écrit.
- Guide du système : deux images ne s'affichaient pas sur un serveur Linux, leur nom de fichier ne respectant pas les minuscules.
- Guide du système : le lien vers la version PDF est retiré, le fichier datant de la 2.1.1, en attendant sa mise à jour.

# 2.5.0

## Améliorations

- Guide du système : nouvelle section « Animations avec Automated Animations » dans Autres fonctionnalités (ce qui est animé, reconnaissance automatique et noms de repli, réglage sur l'objet, animations persistantes liées à la durée des effets), et la nouvelle option du système correspondante.
- Guide du système : un Équipement Rechargeable consomme une charge à l'activation de ses actions sans jet d'attaque ni de dommages, et la case « Ne consomme pas de charges » s'applique désormais aux Équipements.
- Ces deux fonctionnalités nécessitent le système co2 2.5.0.

## Corrections

- Guide du système : les liens du sommaire vers la page Autres fonctionnalités pointaient vers une page inexistante.

# 2.4.1

## Corrections
- Script de migration des armes polyvalentes

# 2.4.0

## Améliorations

- Armes polyvalentes : les attaques « 1 main » et « 2 mains » de l'Épée bâtarde, de l'Épieu et de la Lance portent les conditions « est tenu à une main » et « est tenu à deux mains ». Seule l'attaque correspondant à la prise en main actuelle est proposée : deux mains quand l'autre main est libre, une main avec un bouclier ou une seconde arme. Les armes du compendium, des prétirés et des rencontres sont mises à jour, ainsi que les copies déjà présentes dans le monde, une seule fois et au premier lancement par le MJ.
- Guide du système : armes polyvalentes (usage des Équipements, colonne Usage de l'inventaire, vérification des mains libres) et Conditions « est tenu à une main » / « est tenu à deux mains ». Le guide ne dit plus que cocher les deux cases d'usage est sans effet.
- Nécessite le système co2 2.4.0 ou plus récent.

# 2.3.10

## Corrections
- Ortographe dans la description En jeu de Vampirisation (issue [#101](https://github.com/BlackBookEditions/foundry-cof2-base/issues/101))

# 2.3.9

## Améliorations

- Guide du système : Ajout de la partie Compagnon dans la Feuille rencontre

# 2.3.7

## Corrections

Merci jacaramba pour l'avoir signalé (issue [#97](https://github.com/BlackBookEditions/foundry-cof2-base/issues/97))
- Prétirés du Livre des règles : leur prototype de token n'accorde plus une vision de base de 30 mètres sans source de lumière. La portée par défaut est désormais de 0, sans modifier les capacités de vision dans le noir propres aux personnages. Les anciennes distances de vision résiduelles des prétirés et des deux Chimères ont également été normalisées.

# 2.3.5

## Corrections

Merci jacaramba pour l'avoir signalé (issue [#95](https://github.com/BlackBookEditions/foundry-cof2-base/issues/95))
- Livre des règles : les 5 liens vers les fiches des prétirés Ionas Melenwë et Wilibert Sûreté n'ouvraient plus aucun acteur du Bestiaire (chapitres « I — Le personnage » et « IV — Annexes »). Les deux fiches avaient été recréées sous un nouvel identifiant.

Deux liens de même origine, relevés à cette occasion
- Skodja Brandebois, capacité Grand félin : le lien de la note de jeu vers la fiche Animal fabuleux était mort.
- Momie auguste, capacité Familier : le lien de la note de jeu vers la fiche Familier (Magicien) était mort.

Merci jacaramba pour l'avoir signalé (issue [#96](https://github.com/BlackBookEditions/foundry-cof2-base/issues/96))
- Prétirés du Livre des règles : trois d'entre eux embarquaient des capacités en double, héritées d'anciennes versions. Ces doublons n'apparaissaient nulle part sur la fiche mais étaient bien pris en compte dans les calculs.
  - Keyrel de Xélys, capacité Diversité comptée deux fois : 1 PC de trop (5 au lieu de 4). Les PC et les PM sont désormais au maximum sur la fiche.
  - Eugénie Falkkenblitz, capacité Murmures dans le vent comptée trois fois : +2 DEF et +2 Initiative de trop (16 et 13 au lieu de 14 et 11). Les PM sont désormais au maximum.
  - Tybur Prestepied, capacité Petite taille comptée deux fois : +1 DEF et +3 aux tests d'AGI de trop (DEF 13 au lieu de 12).

# 2.3.0
- Ajout des équipements de départ pour les profils
- Ajout des objets bourse et sac d'aventurier, mise à jour des profils avec le sac d'aventurier, séparation de torche en torche (pour le sac d'aventurier) et torchex3

## Refactoring

- Les postures défensives (défense partielle et défense totale) sont une manœuvre propre à Chroniques Oubliées Fantasy. **Le module cof2-base est désormais nécessaire pour en disposer.**
- Les boutons de récupération rapide et de récupération complète sont eux aussi propres à Chroniques Oubliées Fantasy . **Le module cof2-base est désormais nécessaire pour en disposer.**
- Trois règles propres à Chroniques Oubliées Fantasy — les points de chance, les dés de récupération et les dommages temporaires sont propres à Chroniques Oubliées Fantasy. **Le module cof2-base est désormais nécessaire pour en disposer.**
- Les trois tags d'équipement — DM temporaires, DM temporaires possibles, arme légère — sont propres à Chroniques Oubliées Fantasy. 

# 2.1.5

Merci Fabienmg pour l'avoir signalée (issue [#90](https://github.com/BlackBookEditions/foundry-cof2-base/issues/90))
- Capacité Grosse tête (Mage Forgesort, Voie du Golem) : la formule du bonus de PV (INT à la place de CON) s'appliquait à chaque niveau ; elle est désormais fixe (`@int - @con`), appliquée une seule fois comme le prévoit la règle.

# 2.1.4

- Mise à jour du guide du système par rapport au groupement par choix des modificateurs
- Mise à jour des Peuples par rapport au groupement par choix des modificateurs
- Correction de l'équipement Piège explosif
- Mise àjour des rencontres par rapport à la résolution de type Sauvegarde : Araignée géante, chimère draconique, CryoHydre, Dragon des forêts, Drake givré, Skrambler
- Mise à jour des prétirés par rapport à la résolution de type Sauvegarde : Ionas, Keyrel, Chanterune
- Mise à jour des capacités et des prétirés: modification du nombre de cibles. Correction de Sommeil, Sort illusoire et Ecuyer. 49 capacités avec 0 pour indiquer illimité et non un chiffre élevé.

# 2.1.3

## Corrections
Merci Morkheer pour les avoir signalées (issue [#83](https://github.com/BlackBookEditions/foundry-cof2-base/issues/83))
- Capacités du moine
  - Poings de fer (Voie du poing) : ajout du modificateur de FOR manquant dans les DM de l'action Frappe, réécriture du texte inGame
  - Puissance du ki (Voie de la maîtrise) : dé bonus → dé malus, cible attaque à distance → attaque magique, ajout DM magiques +2d4°
  - Agilité héroïque (Voie du vent) : texte inGame corrigé (bonus permanent automatique)

Merci Morkheer pour les avoir signalées (issue [#85](https://github.com/BlackBookEditions/foundry-cof2-base/issues/85))
- Capacités du prêtre
  - Correction de la capacité Protéger un allié (guerrier) qui ajoutait le 2+rang en caractéristique de perception au lieu d'un bonus aux jets de compétence
  - Correction de Arme de lumière qui n'avait pas les bons bonus de dommages sur les armes alliées
  - Correction de Ailes célestes pour qu'elle consomme bien le mana
  - Correction de Vigueur divine pour qu'elle fasse bien une attaque magique en opposition
  - Correction dans le système pour la capacité Récupération majeure pour laquelle le deuxième dé d'évolution n'était pas converti

Merci Jaka pour l'avoir signalée
- Correction de Protéger un allié : le bonus est aux jets de compétence et non aux jets de caractéristique

# 2.1.1

- Ajout multiciblage dans le guide, organisation des chapitres, corrections

# 2.1.0

## Guide du système

- Mise à jour complète des sections "Options du Système", "Jet d'attaque", "Jet de dommages", "Jet de sauvegarde" et "Jet en opposition" pour refléter le nouveau système multi-cibles
- Suppression des Notes de Version obsolètes (fonctionnalités désormais implémentées)
- Ajout du statut "Autre" dans la documentation de l'enricher @Test

# 2.0.0

- Compatibilité Foundry V14

# 1.6.5

## Corrections

Merci Morkheer pour les avoir signalées

- Capacités de l'ensorceleur (issue [#78](https://github.com/BlackBookEditions/foundry-cof2-base/issues/78))
  - Amitié (Voie de l'envouteur) : espace en trop devant la formule de difficulté qui empêche le jet opposé
  - Arme de mana (Voie de l'invocateur) : durée à @rang au lieu de 3
  - Choc (Voie de l'invocateur) : statut "renversé" manquant
- Capacités du forgesort (issue [#79](https://github.com/BlackBookEditions/foundry-cof2-base/issues/79))
  - Grosse tête : @int - @con → @niv _ @int - @niv _ @con
  - Statuette : spell: false → spell: true
  - Grande Taille : texte inGame clarifié avec explication de la limitation @niv sur les encounters
  - Rune de garde : ajout manaCost: 3 pour forcer le coût à 3 PM au lieu de 5
- Capacités du druide (issue [#82](https://github.com/BlackBookEditions/foundry-cof2-base/issues/82))
  - Maître de la survie : ajouté le modificateur CON 2 + @rang pour les tests de récupération
  - Bâton de druide : @fagi → @agi dans la formule de dégâts
  - Nuée d'insectes : apply: both → apply: others sur le modificateur magic
- Capacités du magicien : (issue [#81](https://github.com/BlackBookEditions/foundry-cof2-base/issues/81))
  - Ajout du familier du magicien et correction de la capacité Familier de la voie de la magie universelle

# 1.6.3

- Guide utilisateur : Renommage d'une image (cof2_capacity_liee.webp)
- Diminution de la hauteur de l'image des scènes et des compendiums

# 1.6.2

- Ajout de modificateurs sur la capacité Charge fantastique (issue [#77](https://github.com/BlackBookEditions/foundry-cof2-base/issues/77))
- Correction du NC du milicien (issue [#75](https://github.com/BlackBookEditions/foundry-cof2-base/issues/75))
- Uniformisation du terme Épée (issue [#74](https://github.com/BlackBookEditions/foundry-cof2-base/issues/74))

# 1.6.1

- Mise à jour du guide utilisateur par rapport à l'enricher @Test

# 1.6.0

- Changement dans les droits des compendiums : les joueurs ont la visibilité sur le guide du système, le livre des règles et les objets
- Les noms de fichiers des images de Elluwe, Keyrel et Tybur sont maintenant en minuscules
- Utilisation de l'enricher @Test pour les scénarios Tour errante et Requiem pour Clairval

# 1.5.1

- Modification des prétirés : ajout des capacités avec une résolution Sauvegarde
- Amélioration des images des rencontres (merci Sasmira)
- Unité manquante pour le prix de l'armure de plaques, de l'épée longue et de la lance

# 1.5.0

- Ajout des Actions de Sauvegarde pour les profils et les voies de prestige
- Ajout des Actions de Sauvegarde pour les capacités de rencontre et mise à jour des rencontres
- Correction d'un lien cassé et Animal Fantastique manquant

# 1.4.1

- Mise à jour du guide utilisateur pour la version 1.4.0
- Correction de la formule de l'équipement Feu grégeois

# 1.4.0

- Modification de l'image du peuple demi-orc (issue [#55](https://github.com/BlackBookEditions/foundry-cof2-base/issues/55))
- Correction Rapière et Vivelame pour ajuster le critique (issue [#57](https://github.com/BlackBookEditions/foundry-cof2-base/issues/57))
- Correction lance cavalerie équipable (issue [#56](https://github.com/BlackBookEditions/foundry-cof2-base/issues/56))
- Correction de mauvais rang (issue [#53](https://github.com/BlackBookEditions/foundry-cof2-base/issues/53))
- Modification des effets avec durée Combat
- Capacité Dentelles et rapière activable et temporaire (issue [#57](https://github.com/BlackBookEditions/foundry-cof2-base/issues/57))
- Correction de la résolution de Nature nourricière (issue [#63](https://github.com/BlackBookEditions/foundry-cof2-base/issues/63))
- Corrections mineures pour les armes (issue [#70](https://github.com/BlackBookEditions/foundry-cof2-base/issues/70))
  - Épée courte : Type de dommages actuellement Tranchants au lieu de Perforants
  - Lance de cavalerie : Équipable non coché
  - Arbalète Lourde : dans la description, elle se recharge sur une Action Limité et non de mouvement.
  - Couteaux de lancer : Dans l’effet « attaque de contact », la formule de compétence doit être @atc et il manque le bonus de force aux dommages
- Correction Protéger un allié : Modificateur "Caractéristique" qui doit être "Jet de compétence".

# 1.3.0

- Correction de la formule de l'attaque sournoise
- Prétirés : Mise à jour des capacités avec les dernières versions
- Correction sur les rencontres
- Correction de la capacité Vampirisation

# 1.2.0

- Capacités Attaque sournoise, Dentelles et rapières : Correction formule
- Capacité diversité : orthographe
- Correction ortographe arme
- Peuple demi-elfe séparé en trois peuples selon l'origine
- Amélioration visuelle des journaux (police et fond) par Sasmira
- Frappe de golem : correction des dommages (issue [#50](https://github.com/BlackBookEditions/foundry-cof2-base/issues/50))
- Mise à jour du guide utilisateur pour la version 1.1.0

# 1.1.0

- Ajoute la caractéristique INT aux dommages de l'arc de feu (issue [#41](https://github.com/BlackBookEditions/foundry-cof2-base/issues/41))
- Corrige l'ordre des capacités de la voie du pagne
- Correction de la Constitution héroïque de la voie de la nature du druide et harmonisation du texte
- Problème de coût en point de compétence (issue [#46](https://github.com/BlackBookEditions/foundry-cof2-base/issues/46))

# 1.0.7

- Correction lien image manque (issue [#33](https://github.com/BlackBookEditions/foundry-cof2-base/issues/33))
- Image mal définie dans le css (issue [#34](https://github.com/BlackBookEditions/foundry-cof2-base/issues/34))
- Correction capacité Course du vent (issue [#35](https://github.com/BlackBookEditions/foundry-cof2-base/issues/35))

# 1.0.6

- Correctif sur les liens des compendiums

# 1.0.5

- Diverses corrections suite au changement d'id

# 1.0.4

- Correction du lien vers les images (suite changement id)

# 1.0.3

- Changement de l'id du package Foundry

# 1.0.2

- Release technique pour le déploiement automatique

# 1.0.1

- Ajout du répertoire templates lors du build
- Ajout du déploiement automatique

# 1.0.0

- Sortie officielle du module

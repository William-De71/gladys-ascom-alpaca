# ASCOM Alpaca

## Présentation

Cette intégration amène votre **observatoire d'astronomie** dans Gladys grâce à **ASCOM Alpaca**, le standard réseau des logiciels d'astronomie. Gladys lit votre moniteur de sécurité, votre station météo (couverture nuageuse, qualité du ciel, point de rosée, vent, pluie), votre toit roulant ou votre coupole, la monture de votre télescope, votre cache et votre panneau de flat et vos boîtiers de prises ; et, une fois que vous l'autorisez, elle peut ouvrir ou fermer le toit, parquer la monture et commuter les sorties.

Usages typiques : fermer le toit dès que le moniteur de sécurité dit « dangereux », être prévenu quand un appareil ne répond plus en pleine nuit, afficher les conditions du ciel sur le tableau de bord, éteindre les résistances chauffantes à l'aube.

Tout reste sur votre réseau : Gladys parle à vos serveurs Alpaca en HTTP simple.

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Un serveur ASCOM Alpaca sur votre réseau, par exemple :
  - **ASCOM Remote**, qui publie sur le réseau les pilotes ASCOM d'un PC Windows ;
  - un appareil Alpaca natif (certains contrôleurs de toit, boîtiers d'alimentation, montures) ;
  - **INDIGO** avec son agent Alpaca ;
  - les **simulateurs Alpaca** officiels (Linux, macOS, Windows), pour essayer sans aucun matériel.
- Pour la recherche automatique, un serveur qui répond à la découverte Alpaca (port UDP 32227) ; sinon vous saisissez son adresse.

## Configuration

1. **Chercher les serveurs Alpaca sur le réseau** : activé par défaut. Gladys envoie le message de découverte Alpaca au démarrage et à chaque recherche.
2. **Serveurs Alpaca** : adresses à joindre sans découverte, séparées par des virgules, par exemple `192.168.1.30:11111` (le port vaut 11111 si vous l'omettez).
3. **Intervalle de lecture** : 2, 5, 10 ou 30 secondes (5 par défaut). La station météo est lue toutes les 30 secondes au plus.
4. **Autoriser la commande** : désactivé par défaut. Tant qu'il est désactivé, Gladys ne fait que lire et ne bouge jamais rien. Ne l'activez qu'une fois que vos pilotes protègent le matériel (capteur de parcage de la monture, verrouillages du toit), et testez chaque scène de jour.
5. Cliquez sur **Tester la connexion** : la recherche est lancée, chaque serveur est contacté et ses appareils sont listés.

## Utilisation

### Appareils

Ouvrez **Découverte** : chaque appareil Alpaca devient un appareil Gladys, avec seulement les fonctionnalités qu'il possède vraiment.

- **Moniteur de sécurité** : « Risque pour l'observation », 0 quand on peut observer, 3 quand ce n'est pas le cas (pluie, nuages, vent, selon votre moniteur).
- **Station météo** : température, point de rosée, température du ciel, humidité, pression, intensité de pluie, vitesse du vent et rafales, direction du vent, couverture nuageuse (%), luminosité du ciel (lux) et qualité du ciel (mag/arcsec²).
- **Toit ou coupole** : « Toit » pour l'ouvrir, le fermer ou l'arrêter, « Toit fermé », l'état (ouvert, fermé, ouverture, fermeture, erreur) et l'azimut d'une coupole rotative.
- **Monture du télescope** : son état (parqué, en mouvement, suivi en cours, non parqué) et le suivi, activé ou non.
- **Cache et panneau de flat** : le cache (ouvrir, fermer, arrêter), son état, et la luminosité du panneau de flat (0 = éteint).
- **Boîtier de prises** : une fonctionnalité par sortie, nommée comme le boîtier la nomme : marche / arrêt, une valeur variable (résistance chauffante), ou une valeur à lire seulement (tension).

Caméras, focuseurs, roues à filtres et rotateurs appartiennent à votre logiciel d'acquisition et ne sont pas proposés.

### Widgets du tableau de bord

![Illustration générée des deux widgets : l'observatoire avec les tuiles du ciel, la sécurité, le toit, le télescope et le cache, et la liste des appareils Alpaca — pas une capture d'écran](https://raw.githubusercontent.com/William-De71/gladys-ascom-alpaca/main/docs/assets/widgets.fr.png)

- **Observatoire** : le ciel en tuiles (couverture nuageuse, qualité du ciel, température, marge de rosée, vent, humidité ; la marge de rosée est l'écart entre la température et le point de rosée, en orange sous 2 °C, quand l'optique s'embue), puis la sécurité, le toit, le télescope et le cache. Avec la commande autorisée : **Ouvrir le toit**, **Fermer le toit** et **Mettre en sécurité**, chacun avec une confirmation.
- **Appareils Alpaca** : combien d'appareils répondent, combien sont muets, la liste avec les muets en premier ; touchez un appareil pour voir son serveur, son pilote, son identifiant unique, sa dernière réponse et son erreur. **Chercher à nouveau** lance une nouvelle découverte.

### Scènes

Action **Mettre l'observatoire en sécurité** : parque les télescopes, attend jusqu'à 60 secondes qu'ils soient parqués, puis ferme les toits et les coupoles, ferme les caches et éteint les panneaux de flat. Chaque étape peut être désactivée. Ses sorties : le nombre de commandes envoyées et les erreurs. Un appareil déjà en sécurité ne reçoit rien.

Actions **Parquer un télescope ou une coupole** et **Déparquer un télescope**.

Ces trois actions nécessitent « Autoriser la commande ».

Déclencheur **Un toit ou un cache est en erreur** : le toit, le cimier de la coupole ou le cache signale l'état Erreur (bloqué, défaut de capteur…).

Déclencheur **Un appareil Alpaca ne répond plus ou répond à nouveau** : son serveur est éteint, le réseau coupé, le pilote planté — ou tout revient.

Pour sûr / dangereux, ouvert / fermé, températures ou couverture nuageuse, utilisez les déclencheurs d'appareil de Gladys (« quand le risque pour l'observation vaut 3 »).

Exemples :

- Quand le risque pour l'observation passe à 3 → Mettre l'observatoire en sécurité → envoyer une notification avec les erreurs, s'il y en a.
- Quand un appareil Alpaca ne répond plus, entre 22 h et 6 h → notifier, puis Mettre l'observatoire en sécurité avec ce qui répond encore.
- Au lever du soleil → Parquer le télescope → éteindre les sorties « Dew heater ».

### Transport

En local uniquement : Gladys parle à vos serveurs Alpaca en HTTP simple sur votre réseau, et envoie elle-même le message de découverte sur le port UDP 32227 (le conteneur de l'intégration ne peut pas diffuser). Alpaca n'a pas de mot de passe : toute personne de votre réseau peut piloter votre observatoire, avec ou sans Gladys. N'ouvrez jamais les ports Alpaca sur Internet.

## Dépannage

- **« Aucun serveur Alpaca pour l'instant »** : la recherche n'a rien trouvé. Vérifiez que le serveur tourne et que sa découverte est activée, ou saisissez son adresse dans « Serveurs Alpaca ».
- **« ne répond pas »** : mauvaise adresse ou mauvais port, serveur éteint, ou pare-feu sur l'ordinateur du serveur.
- **Un appareil manque** : Gladys ne propose que les moniteurs de sécurité, stations météo, toits et coupoles, montures, caches et panneaux de flat, et boîtiers de prises. Cliquez sur « Chercher à nouveau » après avoir ajouté un appareil au serveur.
- **Une fonctionnalité manque** : l'appareil ne l'implémente pas (le pilote répond « non implémenté »). Supprimez l'appareil dans Gladys et ajoutez-le à nouveau après une mise à jour du pilote.
- **« Commande désactivée »** : activez « Autoriser la commande » dans la configuration.
- **Le toit ne s'est pas fermé après « Mettre en sécurité »** : lisez les erreurs dans les sorties de l'action ; un pilote peut refuser de fermer tant que la monture n'est pas parquée. L'action attend 60 secondes la monture, puis ferme quand même et le signale.
- **Les valeurs se figent** : l'appareil a répondu « non connecté » : Gladys le reconnecte d'elle-même. Si cela dure, redémarrez le serveur Alpaca.

# eslint pulsovi

Ma configuration personnelle pour eslint

## Fonctionnement

### Heritage

- Le système d'heritage se fait par prototype :
    + chaque clé et sous-clé de la configuration a pour prototype la même clé/sous-clé de la mouture dont elle hérite
- chaque mouture se compose de plusieurs éléments
    + Nom
    + Nom de la mouture parente
    + configuration minimale: sert à identifier le "type" de la mouture (node, node-browser, react) c.à.d. que lorsqu'on lance le watcher dans un projet externe, sa configuration est comparée à la configuration minimale de chaque mouture et celle qui match sera utilisée pour le watching
        * peut valoir `false` pour signifier que cette mouture n'est pas destinée à l'utilisation telle quelle mais seulement à l'heritage
    + configuration enregistrée: la version "commitée" de la configuration de cette mouture
    + configuration modifiée: chaque clé ou sous-clé modifiée lors du watching viendra modifier cette configuration, lors du "commitage" cette configuration est comparée à la configuration enregistrée et c'est les différences qui seront "commitées"

### Versioning

- La commande `init` va demander l'accès à un repertoire où les modifications seront enregistrées, ce repertoire pourra être suivi par git

### Commandes:

#### init:

- demande l

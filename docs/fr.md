# Coway

Pilotez vos purificateurs d'air **Coway AIRMEGA** depuis Gladys et suivez la qualité de l'air et l'état des filtres, via le cloud Coway IoCare (le compte de l'application mobile **IoCare+**).

## Prérequis

- Vos purificateurs sont configurés dans l'application **Coway IoCare+** et connectés au Wi-Fi.
- L'e-mail et le mot de passe de ce compte Coway.

L'intégration passe par le cloud Coway : Coway ne propose pas d'accès local à ses purificateurs.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Coway** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** de l'intégration :

| Champ                                     | À saisir                                                                                                                                                                     |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **E-mail du compte Coway**                | L'e-mail utilisé pour vous connecter à l'application IoCare+.                                                                                                                |
| **Mot de passe du compte Coway**          | Le mot de passe de ce compte.                                                                                                                                                |
| **Ignorer le changement de mot de passe** | Coway demande de changer un mot de passe de plus de 60 jours, ce qui bloque la connexion. Activé, l'intégration répond « plus tard » pour vous, comme le fait l'application. |
| **Intervalle de rafraîchissement (s)**    | Fréquence de lecture des purificateurs (120 s par défaut, 60 s minimum).                                                                                                     |
| **Seuil d'alerte des filtres (%)**        | Le déclencheur de scène « Filtre à remplacer » se lance quand un filtre descend à cette durée de vie restante (10 % par défaut).                                             |

Enregistrez, puis cliquez sur **Tester la connexion** : l'intégration indique combien de purificateurs elle a trouvés. L'état de connexion de l'écran de configuration explique tout problème (mot de passe refusé, changement de mot de passe demandé, serveurs en maintenance…).

> Coway bloque pendant environ 24 heures un compte qui se connecte trop souvent. L'intégration se connecte une fois puis renouvelle son accès : ne descendez pas l'intervalle de rafraîchissement sous une minute.

## Appareils

Ouvrez l'onglet **Découverte** et ajoutez vos purificateurs. Chaque purificateur propose, quand le modèle le permet :

- **Marche/arrêt** ;
- **Mode** : auto, nuit, éco (AIRMEGA AP-1512HHS), rapide (AIRMEGA 250S) ou manuel ;
- **Vitesse du ventilateur** (1 à 3, passe en mode manuel) ;
- **Voyant** et **Verrouillage des boutons** ;
- **Arrêt programmé** (1, 2, 4 ou 8 heures) et le temps restant ;
- **Sensibilité du mode intelligent** ;
- les capteurs **PM2.5**, **PM10**, **CO2**, **composés organiques volatils** et **indice de qualité de l'air intérieur** ;
- la durée de vie restante du **préfiltre**, du **filtre MAX2** et du **filtre anti-odeurs**.

Un purificateur qui perd son Wi-Fi affiche un badge « injoignable ».

## Scènes et tableaux de bord

Déclencheurs de scène :

- **Qualité de l'air modifiée** : la qualité de l'air mesurée par un purificateur a changé de niveau (filtre par purificateur et par nouveau niveau : bonne, moyenne, mauvaise, très mauvaise). Variables : nom du purificateur, niveau, niveau précédent, PM2.5, PM10.
- **Filtre à remplacer** : un filtre est descendu au seuil d'alerte (filtre par purificateur et par filtre). Variables : nom du purificateur, filtre, durée de vie restante.
- **Purificateur connecté ou déconnecté** : un purificateur a perdu sa connexion au cloud Coway, ou l'a retrouvée.

Actions de scène :

- **Actualiser les purificateurs** : lit tout de suite le cloud Coway (sorties : purificateurs trouvés, purificateurs en ligne).
- **Lire la qualité de l'air** : dernier niveau, PM2.5, PM10, CO2, COV et indice d'un purificateur, à utiliser dans un message.
- **Lire l'état des filtres** : durée de vie restante de chaque filtre et du plus usé.
- **Changer le mode du purificateur** : auto, nuit, éco, rapide ou manuel (allume le purificateur si besoin).
- **Programmer l'arrêt** : éteint le purificateur après 1, 2, 4 ou 8 heures, ou annule la minuterie.

Widget de tableau de bord **Purificateur Coway** : tuiles en direct PM2.5, PM10 et filtres, niveau de qualité de l'air, mode, vitesse, filtre le plus usé et connexion, avec les boutons marche/arrêt, auto et nuit. Choisissez le purificateur dans les réglages du widget (sinon le premier du compte).

Les fonctionnalités habituelles de l'appareil (marche, mode, vitesse…) s'utilisent bien sûr aussi dans les scènes et sur le tableau de bord, comme pour tout appareil Gladys.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-coway/issues).

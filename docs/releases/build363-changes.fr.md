# DSHX 0.3.3-20261220.1409-dsh0.3.0-rc.4 / build363

- Connexion renforcée : le popup différé du correctif OAuth natif appelle désormais directement `window.DshxNativeBridge.openExternal(url)`, ouvrant le navigateur système via le pont natif WebView au lieu de compter sur l’interception de `window.location.assign` ; toute navigation principale externe HTTP(S) part aussi vers le navigateur système. La copie de lien utilise toujours le presse-papiers natif.
- Animation de démarrage et vitesse : l’écran de lancement adopte une intro MD3 Expressive propre à DSHX (nouvelle icône élastique, mot-symbole DSHX gras et slogan, halo tonal) et retire le tracé HARNESS historique ; durée minimale ramenée de 1200ms à 800ms et sortie de 600ms à 450ms.
- Nettoyage À propos : suppression du constant du groupe QQ, de la méthode d’ouverture et du layout/liaison `about_qq` ; seuls le dépôt GitHub et les issues restent.
- Efficacité : les vérifications de mise à jour au démarrage restent ignorées pendant l’installation à froid/maintenance ; même paquet `com.dshx.android` et certificat permettent de mettre à jour build362 en conservant les données.
- Version : versionCode 363 / `0.3.3-20261220.1409-dsh0.3.0-rc.4`. **Non vérifié / non accepté** : retour OAuth sur appareil et suite complète non exécutés ; signature de test locale non officielle.

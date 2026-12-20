# DSHA 0.3.0-20261215.1900-dsh0.3.0-rc.2 / build358

- DSH intégré mis à jour de 0.2.2-rc.1 vers 0.3.0-rc.2 ; 61 correctifs runtime actifs et correctifs specialized réancrés sur rc.2, avec un host manifest de 255 éléments.
- Runtime Node épinglé : Node 24.22.3 verrouillé, avec portes de runtime Node, disposition d'installation, sceau de préparation et porte d'empreinte des octets source de l'APK.
- Adaptations rc.2 : authentification du pont, admission WebServer, notifications de tâches, status-overlay, launch-target, fs-search-scope, conversation-stop, profile-settings, RuntimeTrial, etc. ; plugins intégrés et mcp-version-negotiation adaptés ; nouveau correctif user-only skill approval.
- **Non vérifié / non validé** : la validation complète de l'archive runtime rc.2 réelle et des fixtures de test n'est pas terminée ; aucune compilation Android/appareil/APK n'a été exécutée ; la compatibilité des données Schedule/SQLite entre versions et l'ancienne recovery ne sont pas vérifiées. Cette build n'est ni publiée ni pleinement validée.

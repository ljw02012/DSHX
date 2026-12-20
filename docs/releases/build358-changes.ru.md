# DSHA 0.3.0-20261215.1900-dsh0.3.0-rc.2 / build358

- Встроенный DSH обновлён с 0.2.2-rc.1 до 0.3.0-rc.2; 61 active runtime-патч и specialized-патчи заново привязаны к rc.2, host manifest включает 255 пунктов.
- Среда Node закреплена: Node 24.22.3, добавлены runtime-шлюзы Node, раскладка установки, штамп подготовки и шлюз SHA-256 исходных байтов APK.
- Адаптация под rc.2: аутентификация моста, допуск WebServer, уведомления задач, status-overlay, launch-target, fs-search-scope, conversation-stop, profile-settings, RuntimeTrial и др.; адаптированы встроенные плагины и mcp-version-negotiation; добавлен патч user-only skill approval.
- **Не проверено / не принято**: полная проверка реального runtime-архива rc.2 и тестовых фикстур не выполнена; сборка Android/устройства/APK не запускалась; совместимость данных Schedule/SQLite между версиями и старый recovery не проверены. Сборка не выпущена и не прошла полную приёмку.

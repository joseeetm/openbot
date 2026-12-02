# Tasks

## 1. Flag y arranque de la cuenta sin red (main)

- [x] 1.1 Crear `src/main/guest-mode/guest-mode.ts` con `readGuestMode(env)` (`true` solo si `OPENBOT_GUEST_MODE === "1"`). Verificar con `bun run typecheck:node`.
- [x] 1.2 Añadir la opción `startSignedOut?: boolean` a `CentralAuthManager`: al principio de `#initialize`, con la opción activa, poner el estado `signed_out` sin leer el almacén de sesión ni llamar a `/health/live` (D3). Verificar con `bun run typecheck:node` y el smoke de la tarea 4.1.
- [x] 1.3 Aceptar `startSignedOut` en `createCentralAuthManager` (`src/main/account-service-access.ts`) y pasarlo desde `application-services.ts` con `desktopGuestMode(process.env, headless)`, que lo desactiva en servidor, servidor alojado y servidor local hijo. Comprobar que `server-safe-mode.ts` no recibe la opción. Verificar con `bun run typecheck:node`.
- [x] 1.4 Añadir la opción `signedOutReader?: boolean` a `HostService`: con la opción activa y sin sesión, `#currentAgentReaderId()` devuelve `SIGNED_OUT_CHANNEL_MEMBER_ID`. Pasarla desde `application-services.ts` con `desktopGuestMode(...)`. Verificar con `bun run typecheck:node` y con el smoke (la conversación de un agente carga sin el error 401).

## 2. Flag hacia el renderer (contrato y frontera de confianza)

- [x] 2.1 Añadir `guestMode?: boolean` a `AppInfo` en `packages/contracts/src/ipc-app-auth.ts`. Verificar con el typecheck del paquete `contracts`.
- [x] 2.2 En `src/main/ipc/app-handlers.ts`, añadir `guestMode: true` a la respuesta de `app:get-info` solo cuando el flag está activo, con el mismo patrón que `dynamicIslandUnavailable`. Verificar con `bun run typecheck:node`.
- [x] 2.3 Decodificar `guestMode` en `src/preload/app-decoding.ts` (boolean opcional) y añadir a `src/preload/app-decoding.test.ts` un caso válido (`guestMode: true` se conserva) y uno no válido (`guestMode: "yes"` se rechaza). Verificar con `bun run test:desktop -- src/preload/app-decoding.test.ts`.
- [x] 2.4 Revisar que `src/renderer/src/preview/mock-openbot.ts` sigue compilando sin el campo. Verificar con `bun run typecheck:renderer`.

## 3. Gate del workspace (renderer)

- [x] 3.1 Crear `src/renderer/src/features/guest/guest-workspace-account.ts` con `guestWorkspaceAccount()` (cuenta sintética con `id: SIGNED_OUT_CHANNEL_MEMBER_ID`) y `workspaceAccount(signedIn, guestMode)` (D5). Verificar con `bun run typecheck:renderer`.
- [x] 3.2 En `src/renderer/src/AppView.tsx`, añadir un memo `workspaceAccount()` que use `auth.visibleSignedInAccount()` y `platform.appInfo()?.guestMode === true`, y cambiar los tres usos (`workspaceShown`, el `<Show>` principal y `WhatsNewOverlay`). Verificar con `bun run typecheck:renderer` y `biome check --write --max-diagnostics=none` en los ficheros cambiados.
- [x] 3.3 Comprobar a mano, con `bun run dev` y `OPENBOT_GUEST_MODE=1`, que los sitios que muestran `email` o `name` de la cuenta (`WorkspaceOverlays`, conversación y canal) no dejan un hueco visible. Si lo dejan, usar en `guestWorkspaceAccount()` una clave i18n de "You" que ya exista, sin añadir claves.
- [x] 3.4 Ocultar en modo invitado las pestañas de Ajustes Perfil, Facturación, Invite friends y Conexión móvil: `GUEST_HIDDEN_SETTINGS_TABS` en `features/guest/`, campo `guestMode` en `settingsTabShown()` y sus tres llamadas (D6). Verificar con `bun run typecheck:renderer` y abriendo Ajustes en modo invitado.
- [x] 3.5 No mostrar la tarjeta "Tus agentes, en tu bolsillo" en modo invitado (`WorkspaceSidebar.tsx`). Verificar con `bun run typecheck:renderer` y con una captura del workspace en modo invitado.

## 4. Verificación de extremo a extremo

- [x] 4.1 Crear `scripts/guest-mode-smoke.ts` siguiendo el modelo de `scripts/start-recovery-e2e.ts`: arranca la app real con `OPENBOT_GUEST_MODE=1` y un perfil nuevo; comprueba que no aparece el login, que aparece el flujo de primera ejecución o el workspace, que la conversación de un agente carga y que no hay peticiones a `/health/live`; y escribe `.openbot-build/guest-mode-smoke/report.json`. Verificar ejecutándolo y revisando el informe.
- [x] 4.2 Ampliar el smoke con un perfil con la configuración completa: enviar un mensaje a un canal y comprobar que aparece como propio y no queda como no leído. Reiniciar y comprobar que las marcas de leído siguen iguales (spec: "Identidad local permanente"). Verificado a mano el 2026-12-02: las marcas de leído de canales y de chats de agentes se mantienen tras reiniciar, y un mensaje propio en "Launch room" aparece como "Tú" y no cuenta como no leído.
- [x] 4.3 Ejecutar el smoke sin el flag y comprobar que aparece la pantalla de login (spec: "Flag ausente").
- [x] 4.4 Ejecutar `bun run test:changed` y comprobar que pasa.

## 5. Documentación y notas de versión

- [x] 5.1 Documentar el flag en `docs/guest-mode.md`: cómo activarlo en la AppImage (fichero `.desktop` o script de lanzamiento), qué funciones no están disponibles y la lista de puntos de enganche para el rebase. Verificar que el comando documentado abre el workspace.
- [x] 5.2 Añadir la nota de versión en `changelog.d/feat-access-without-account.md`, como dice `docs/RELEASING.md`. Verificar que el nombre del fichero sigue la regla de la rama.

## Workflow follow-up

- Después de cada rebase sobre upstream, revisar los puntos de enganche (`central-auth-manager.ts#initialize`, `account-service-access.ts`, `app-handlers.ts`, `app-decoding.ts`, `AppView.tsx`) y ejecutar `scripts/guest-mode-smoke.ts`.
- Archivar el cambio con `/opsx:archive` cuando esté implementado y verificado.

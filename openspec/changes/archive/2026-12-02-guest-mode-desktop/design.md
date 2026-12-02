# Design

## Context

Ver proposal.md (Why) para la motivación y `specs/desktop-guest-mode/spec.md` para el comportamiento.

Estado actual que condiciona el diseño:

- **Gate del renderer.** `src/renderer/src/AppView.tsx` usa `auth.visibleSignedInAccount()` en tres sitios: `workspaceShown` (línea ~70, que también controla `splashReady`), el `<Show>` principal (línea ~102, con `AccountLogin` y `LanguageStep` en el fallback) y `WhatsNewOverlay` (línea ~205). El hijo recibe `account: () => CentralAuthUser`.
- **Uso de `account` en el workspace.** `WorkspaceShell` lo pasa a `WorkspaceOverlays`, `WorkspaceConversation` y `WorkspaceChannelConversation`. Solo se lee `id`, `email`, `name` y `chatColor`, para mostrar datos y para overlays de cuenta (`JoinServer`, `HostedUpsell`, `AppSettings`).
- **Main soporta en parte trabajar sin sesión.** `HostService.channelActor()` devuelve `{ id: SIGNED_OUT_CHANNEL_MEMBER_ID ("local"), name: "You" }` cuando `getSignedInUser()` lanza error. `conversationSender()` devuelve `undefined`. `channelPersonIsRemote("local")` es `false`. `#adoptReadsOnce` mueve las marcas de leído de `local` a la cuenta si después se inicia sesión. `isReaderAuthor` del renderer trata `local` como propio cuando `onOwnComputer`.
- **Los contextos del renderer aceptan `signed_out`.** `channels-context` guarda la selección con la clave `signed_out`, `server-scope` borra las cachés remotas, y `WorkspaceSidebar` y `app-bootstrap` ocultan las funciones de cuenta.
- **El arranque de la cuenta usa la red.** Sin token guardado, `CentralAuthManager.#initialize` llama a `/health/live`. Si falla, el estado pasa a `error` (`auth_api_unavailable`) y programa reintentos. Con `error`, `channels-context.writeSelection` no guarda la selección, y la UI de cuenta muestra el error.
- **Frontera de confianza.** `AppInfo` llega al renderer por `app:get-info`, y `src/preload/app-decoding.ts` lo decodifica campo a campo con tests Vitest.

## Goals / Non-Goals

**Goals:**
- Que el diff en ficheros de upstream sea mínimo y esté en pocos puntos de enganche, para que el rebase sea fácil.
- Reusar la identidad `local` sin sesión de upstream, sin una identidad nueva.
- Arrancar sin red en modo invitado.

**Non-Goals:**
- Bloquear el login desde Ajustes en modo invitado. Si la persona inicia sesión desde Ajustes, el comportamiento es el de upstream (adopta las marcas de leído de `local`). No se promociona.
- Ocultar la sección de cuenta de Ajustes. Muestra "sin sesión", como en upstream.
- Quitar otras salidas de red (proveedores, catálogo de plugins, actualizaciones, analítica con consentimiento).

## Decisions

### D1. Identidad: la identidad `local` de upstream, no una identidad nueva
Con la sesión cerrada, los canales del main ya actúan como `local` / "You". Los chats de agentes no: `HostService.#currentAgentReaderId()` lanza error 401 sin sesión, y lo usan la lectura de conversaciones, las páginas, las marcas de leído y no leído y las tareas. Se añade la opción `signedOutReader?: boolean` a `HostService`: con la opción activa y sin sesión, `#currentAgentReaderId()` devuelve `SIGNED_OUT_CHANNEL_MEMBER_ID`. `application-services.ts` la pasa con `desktopGuestMode(...)`. Sin el flag, el comportamiento no cambia. Los usos de equipo y remotos (`configure`, publicar el host, `assertOwnerAccount`) siguen exigiendo sesión. En el renderer, un módulo nuevo da una cuenta sintética `{ id: SIGNED_OUT_CHANNEL_MEMBER_ID, email: "", name: null, avatarUrl: null }` para `WorkspaceShell`.

- Alternativa descartada: ID `guest-<uuid>` en `userData/guest-identity.json`, con un puerto `WorkspaceIdentity` inyectado en `HostService`. Cambiaba unas 14 llamadas en `host-service.ts`, un fichero que cambia mucho, y creaba un segundo concepto de "yo sin cuenta" que upstream no conoce.
- Alternativa descartada: sesión falsa `signed_in` en `CentralAuthManager`. Todas las funciones de nube intentarían llamar al servicio de cuentas y darían errores 401.

### D2. Flag de entorno leído una vez en main
El módulo nuevo `src/main/guest-mode/guest-mode.ts` exporta `readGuestMode(env): boolean` (`env.OPENBOT_GUEST_MODE === "1"`). `index.ts` o `application-services.ts` lo leen al arrancar y lo pasan a los dos consumidores: la fábrica del gestor de cuentas y `app-handlers`. Funciona también en la app empaquetada (AppImage), porque la persona controla el entorno.

- Alternativa descartada: constante de build (`import.meta.env`). Obliga a hacer un build distinto por modo, y no se puede probar el mismo binario con y sin flag.

### D3. El gestor de cuentas arranca en `signed_out` sin red
Una opción nueva `startSignedOut?: boolean` en las opciones de `CentralAuthManager`. Al principio de `#initialize`, si está activa: `return this.#setState({ status: "signed_out" })`. `createCentralAuthManager` (`account-service-access.ts`) la pasa desde el flag. Son unas 3 líneas en ficheros de upstream.

- Alternativa descartada: no llamar a `initialize()`. El estado se queda en `loading`, y `splashReady` no termina nunca.
- Alternativa descartada: subclase en el módulo nuevo. `#setState` es privado (`#`), y una subclase no puede cambiar el estado.
- Alternativa descartada: un `fetch` que falla. El estado pasaría a `error`, no a `signed_out`.

### D4. El renderer recibe el flag en `AppInfo.guestMode`
Un campo opcional `guestMode?: true` en `AppInfo` (`packages/contracts/src/ipc-app-auth.ts`). `app-handlers.ts` lo añade solo cuando está activo, con el mismo patrón que `dynamicIslandUnavailable`. `app-decoding.ts` lo valida como boolean, con un caso de test válido y otro no válido. El mock de preview lo omite.

- Alternativa descartada: un endpoint IPC nuevo. Necesita canal, handler, registro, decodificación y mock, todo nuevo, para un solo booleano.
- Un preload antiguo no envía el campo, y el renderer lo lee como `false`. Es compatible.

### D5. El gate de `AppView` usa un selector del módulo nuevo
`src/renderer/src/features/guest/guest-workspace-account.ts` exporta `guestWorkspaceAccount(): CentralAuthUser` y `workspaceAccount(signedIn: CentralAuthUser | null, guestMode: boolean): CentralAuthUser | null` (cuenta real si hay sesión, cuenta sintética si `guestMode`, si no `null`). En `AppView.tsx`, los tres usos de `auth.visibleSignedInAccount()` pasan a un memo local `workspaceAccount()`. Mientras `appInfo()` no ha cargado, `guestMode` es `false`. Esto no da un parpadeo del login, porque el splash espera `started()`.

- `LanguageStep` y `AccountLogin` siguen en el fallback y no se ven en modo invitado. El idioma viene del sistema o de Ajustes.

### D6. Funciones de cuenta: casi todas se ocultan solas, Ajustes y el anuncio móvil no
La mayoría de las acciones de cuenta dependen de `centralAuth().status === "signed_in"` y, con D3, se ocultan solas. Ajustes y el anuncio de la app móvil no, porque upstream nunca los muestra sin sesión:

- `settingsTabShown()` (`settings-tabs.ts`) recibe `guestMode` y oculta las pestañas de `GUEST_HIDDEN_SETTINGS_TABS` (Perfil, Facturación, Invite friends, Conexión móvil), definidas en `features/guest/`. Sus tres llamadas (`SettingsModal` ×2, `SettingsPage`) pasan `appInfo?.guestMode === true`.
- `WorkspaceSidebar.tsx` no añade la tarjeta "Tus agentes, en tu bolsillo" en modo invitado.
- El interruptor "Vincular la analítica a mi cuenta" se queda: la analítica toma la identidad de la sesión (`account-context.tsx`), que en modo invitado es `null`, así que no se vincula ninguna cuenta.

- Alternativa descartada: una condición en cada panel de cuenta. Son más puntos de enganche, y la lista de pestañas ya tiene un único sitio de decisión.

### D7. Pruebas
- Vitest solo en la frontera de confianza: un caso de `guestMode` en `src/preload/app-decoding.test.ts`. Está permitido por AGENTS.md.
- Smoke E2E `scripts/guest-mode-smoke.ts`: arranca la app real con `OPENBOT_GUEST_MODE=1` y un perfil nuevo, y comprueba que no aparece el login, que se ve el flujo de primera ejecución o el workspace y que no hay peticiones a `/health/live`. Escribe un informe JSON en `.openbot-build/guest-mode-smoke/report.json`. El modelo a seguir es `scripts/start-recovery-e2e.ts`.

## Risks / Trade-offs

- [Upstream añade otro método local que exige sesión, como pasaba con `#currentAgentReaderId`] → El smoke abre un chat de agente y falla si la conversación no carga. Al hacer rebase, buscar llamadas nuevas a `#currentAgentReaderId()` y `getSignedInUser()` en `host-service.ts`.
- [Upstream cambia `#initialize` o el gate de `AppView`] → Los puntos de enganche son 3-5 líneas cada uno, y el módulo nuevo no depende de detalles internos. El smoke detecta una regresión después de cada rebase.
- [Una función nueva de upstream lanza error cuando no hay sesión, en vez de ocultarse] → El smoke cubre el flujo principal. El fork tiene que probar el modo invitado después de cada rebase. Upstream ya prueba el estado `signed_out` en main, así que el riesgo es bajo.
- [`name: null` y `email: ""` en la cuenta sintética dejan un texto vacío en algún sitio, como Ajustes o el remitente] → Revisar en el smoke los sitios que muestran `email` (`WorkspaceOverlays:265`, conversaciones). Si se ve un hueco, usar una clave i18n existente de "You" en el módulo nuevo, sin añadir claves.
- [La persona inicia sesión desde Ajustes en modo invitado] → Sigue el comportamiento de upstream: la cuenta tiene prioridad en `workspaceAccount` y adopta las marcas de leído. No se pierden datos.
- [Commits con el flag activo por error en un entorno de desarrollo] → El flag solo se lee del entorno del proceso y no se guarda en ningún sitio.

## Migration Plan

Sin migración de datos. Para activarlo: arrancar la AppImage con `OPENBOT_GUEST_MODE=1` (por ejemplo, desde el fichero `.desktop` o un script de lanzamiento). Para volver atrás: arrancar sin el flag. El perfil abre la pantalla de login y conserva los datos.

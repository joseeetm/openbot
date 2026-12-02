# Proposal

## Why

La app de escritorio solo deja entrar al workspace con una sesión de cuenta de OpenBot (`AppView.tsx` muestra `AccountLogin` mientras no hay `visibleSignedInAccount()`). Las personas que solo quieren un equipo de agentes local en su ordenador, sin acceso remoto, no necesitan una cuenta, y el núcleo (agentes, chats, SQLite) ya funciona sin sesión, como prueba el proceso hijo del servidor local. Este fork cambia con frecuencia (17 commits en 7 días en los ficheros de autenticación), así que el cambio tiene que estar aislado para que sea fácil hacer rebase.

## What Changes

- Nuevo flag de entorno `OPENBOT_GUEST_MODE=1`. Con el flag, la app de escritorio abre el workspace sin pantalla de login.
- Con el flag, la identidad del workspace es la identidad local sin sesión que upstream ya tiene (`local`, "You"). Es permanente y estable, y no necesita fichero, tabla ni migración de SQLite.
- Con el flag, el gestor de cuentas arranca directamente en `signed_out` sin contactar el servicio de cuentas, para que la app abra también sin red.
- El renderer recibe el flag en `AppInfo` y el gate de `AppView.tsx` deja entrar al workspace en modo invitado. El código nuevo vive en módulos propios (`src/main/guest-mode/`, `src/renderer/src/features/guest/`).
- `HostService` ya usa la identidad `local` en los canales cuando no hay sesión. Los chats de agentes no: su ID de lector exige sesión. Una opción nueva `signedOutReader`, activa solo con el flag, hace que también usen `local`.
- Las funciones que necesitan cuenta (nube, equipo, servidores, créditos, wallet, móvil, extensión) siguen ocultas con la lógica que upstream ya tiene para `signed_out`.
- Sin el flag, el comportamiento es el mismo que en upstream.

Fuera de alcance:
- Servidor autoalojado (`server-mode.ts`), Team API, servidores unidos, web client, móvil y reloj.
- Pasar de invitado a una cuenta, y migrar datos de invitado a una cuenta.
- Un botón "Continuar sin cuenta" en la pantalla de login, y textos nuevos de i18n.

## Capabilities

### New Capabilities
- `desktop-guest-mode`: entrada al workspace de escritorio sin cuenta de OpenBot, activada por un flag de entorno, con la identidad local sin sesión como identidad permanente, y con las funciones que necesitan cuenta no disponibles.

### Modified Capabilities

## Impact

- Main: `src/main/account-service-access.ts` y `src/main/central-auth-manager.ts` (arranque en `signed_out` sin red, unas 3 líneas), `src/main/ipc/app-handlers.ts` (campo `guestMode` en `AppInfo`), `src/main/host-service.ts` (opción `signedOutReader`, unas 5 líneas).
- Renderer: `src/renderer/src/AppView.tsx` (gate, splash y "What's new"). La cuenta sintética para `WorkspaceShell` vive en el módulo nuevo.
- Contratos y frontera de confianza: campo opcional `guestMode` en `AppInfo` (`packages/contracts`), su decodificación en `src/preload/app-decoding.ts` con su test, y el mock de `src/renderer/src/preview/mock-openbot.ts`.
- Datos: sin cambios. Sin ficheros nuevos y sin cambios de esquema de SQLite.
- Red: con el flag, la app no contacta el servicio de cuentas al arrancar. Otras salidas (proveedores, catálogo de plugins, actualizaciones) no cambian.
- Tests: un smoke E2E en `scripts/` que arranca con el flag, abre el workspace y envía un mensaje a un agente.
- Licencia: PolyForm Noncommercial 1.0.0 se mantiene. El fork es de uso no comercial.

# Spec Delta

## MODIFIED Requirements

### Requirement: Activación por flag de entorno
La app de escritorio SHALL activar el modo invitado cuando el proceso arranca con la variable de entorno `OPENBOT_GUEST_MODE` igual a `1`, o cuando el `package.json` empaquetado de la app tiene el campo `openbotGuestMode` igual a `true`. Sin ninguna de las dos cosas, la app SHALL comportarse igual que sin este cambio.

#### Scenario: Flag activo
- **WHEN** la app arranca con `OPENBOT_GUEST_MODE=1`
- **THEN** la app está en modo invitado

#### Scenario: Flag ausente
- **WHEN** la app arranca sin `OPENBOT_GUEST_MODE` y su paquete no tiene `openbotGuestMode`
- **THEN** la app muestra la pantalla de login hasta que hay una sesión de cuenta, igual que antes

#### Scenario: Valor distinto de 1
- **WHEN** la app arranca con `OPENBOT_GUEST_MODE=true` o `OPENBOT_GUEST_MODE=0` y su paquete no tiene `openbotGuestMode`
- **THEN** la app no está en modo invitado

#### Scenario: Build del fork
- **GIVEN** un AppImage construido por la CI del fork, con `openbotGuestMode` igual a `true`
- **WHEN** la persona lo abre desde el dock, sin `OPENBOT_GUEST_MODE` en su sesión
- **THEN** la app está en modo invitado

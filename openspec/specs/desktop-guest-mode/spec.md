# desktop-guest-mode Specification

## Purpose

Permite usar la app de escritorio de OpenBot en local, con un equipo de agentes en el propio ordenador, sin una cuenta de OpenBot y sin pantalla de login.

## Requirements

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

### Requirement: Entrada al workspace sin login
En modo invitado, la app SHALL abrir el workspace local sin mostrar la pantalla de login de la cuenta ni el paso de idioma previo al login. Si la configuración inicial no está completa, SHALL mostrar el flujo de primera ejecución.

#### Scenario: Primera ejecución en modo invitado
- **GIVEN** un perfil nuevo sin configuración inicial
- **WHEN** la app arranca en modo invitado
- **THEN** la app muestra el flujo de primera ejecución y no la pantalla de login

#### Scenario: Arranque con configuración completa
- **GIVEN** un perfil con la configuración inicial completa
- **WHEN** la app arranca en modo invitado
- **THEN** la app muestra el workspace local con sus agentes y chats

### Requirement: Arranque sin servicio de cuentas
En modo invitado, la app SHALL NOT enviar al servicio de cuentas peticiones de sesión o de login al arrancar, y el estado de la cuenta SHALL ser "sin sesión" desde el arranque, también sin conexión de red. Las peticiones públicas que no usan cuenta, como el catálogo de plugins, no cambian.

#### Scenario: Arranque sin red
- **GIVEN** el ordenador no tiene conexión de red
- **WHEN** la app arranca en modo invitado
- **THEN** la app abre el workspace y no muestra un error de servicio de cuentas no disponible

#### Scenario: Sin peticiones de sesión
- **WHEN** la app arranca en modo invitado
- **THEN** la app no envía al servicio de cuentas ninguna petición de comprobación de servicio, de usuario ni de login (`/health/live`, `/v1/me`, `/v1/auth/*`) durante el arranque

### Requirement: Identidad local permanente
En modo invitado, la persona SHALL actuar con la identidad local sin sesión. Esta identidad SHALL ser la misma en cada arranque, de modo que los agentes, los chats, los canales y las marcas de leído se conservan entre reinicios.

#### Scenario: Mensaje propio en un canal
- **WHEN** la persona envía un mensaje en un canal en modo invitado
- **THEN** el mensaje aparece como suyo y no cuenta como no leído para ella

#### Scenario: Reinicio
- **GIVEN** la persona usó la app en modo invitado y leyó un chat
- **WHEN** reinicia la app en modo invitado
- **THEN** los agentes, los chats y las marcas de leído siguen igual

### Requirement: Funciones de cuenta no disponibles
En modo invitado, la app SHALL NOT ofrecer acciones que necesitan una sesión de cuenta (unirse a un servidor, servidores alojados, créditos de OpenBot, wallet, conexión del móvil y del reloj, extensión del navegador), igual que con la sesión cerrada.

#### Scenario: Sin acceso a funciones remotas
- **WHEN** la persona abre el workspace en modo invitado
- **THEN** la app no muestra las acciones de unirse a un servidor ni de conectar el móvil

### Requirement: Sin cambios en los datos guardados
El modo invitado SHALL NOT cambiar el esquema de la base de datos ni crear ficheros de datos nuevos. Un perfil que se usó en modo invitado SHALL abrir sin pérdida de datos en un arranque sin el flag.

#### Scenario: Arranque posterior sin flag
- **GIVEN** un perfil que se usó en modo invitado
- **WHEN** la app arranca sin `OPENBOT_GUEST_MODE`
- **THEN** la app muestra la pantalla de login y, después de iniciar sesión, los agentes y los chats del perfil siguen ahí

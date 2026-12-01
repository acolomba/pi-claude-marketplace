<!-- markdownlint-disable MD033 MD041 -->

<p align="center">
  <img src="https://media.githubusercontent.com/media/acolomba/pi-claude-marketplace/refs/heads/main/images/redpi.png" alt="Pi Claude Marketplace logo" width="360">
</p>
<!-- markdownlint-enable MD033 MD041 -->

# Pi Claude Marketplace

[![CI](https://github.com/acolomba/pi-claude-marketplace/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/acolomba/pi-claude-marketplace/actions/workflows/ci.yml) [![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=alert_status)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Coverage](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=coverage)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Bugs](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=bugs)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Code Smells](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=code_smells)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=sqale_rating)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Reliability Rating](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=reliability_rating)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=security_rating)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![GitHub](https://img.shields.io/badge/GitHub-acolomba%2Fpi--claude--marketplace-181717?logo=github&logoColor=white)](https://github.com/acolomba/pi-claude-marketplace) [![npm](https://img.shields.io/badge/npm-pi--claude--marketplace-cb3837?logo=npm&logoColor=white)](https://www.npmjs.com/package/pi-claude-marketplace) [![pi.dev](https://img.shields.io/badge/pi.dev-pi--claude--marketplace-09090b?logo=data:image/svg%2Bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA4MDAgODAwIj48cmVjdCB3aWR0aD0iODAwIiBoZWlnaHQ9IjgwMCIgcng9IjEyMCIgZmlsbD0iIzA5MDkwYiIvPjxwYXRoIGZpbGw9IiNmZmYiIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTE2NS4yOSAxNjUuMjlINTE3LjM2VjQwMEg0MDBWNTE3LjM2SDI4Mi42NVY2MzQuNzJIMTY1LjI5Wk0yODIuNjUgMjgyLjY1VjQwMEg0MDBWMjgyLjY1WiIvPjxwYXRoIGZpbGw9IiNmZmYiIGQ9Ik01MTcuMzYgNDAwSDYzNC43MlY2MzQuNzJINTE3LjM2WiIvPjwvc3ZnPg==)](https://pi.dev/packages/pi-claude-marketplace)

Accede a los mercados de complementos de Claude desde [Pi Coding Agent](https://pi.dev). Admite los comandos, habilidades, agentes, hooks, servidores MCP y workflows de Claude.

<!-- markdownlint-disable MD033 -->

<p align="center">
  <img src="https://media.githubusercontent.com/media/acolomba/pi-claude-marketplace/refs/heads/main/demos/bootstrap.gif" alt="Bootstrap demo" width="720">
</p>
<!-- markdownlint-enable MD033 -->

## Características

Esta extensión instala complementos desde los mercados de complementos de Claude que contienen los siguientes componentes:

- Comandos.
- Habilidades.
- Agentes. Requiere [pi-subagents](https://pi.dev/packages/pi-subagents). Los permisos MCP de un agente siguen la implementación MCP en uso. El permiso `Workflow` de un agente se descarta, porque Claude Code no da la herramienta Workflow a ningún subagente. Los agentes en subcarpetas reciben los nombres de sus carpetas, como en Claude Code, por ejemplo `demo:review:security`.
- Hooks (ganchos). Soporte parcial. Para más información, consulta [Compatibilidad de hooks](docs/hooks-compatibility.md).
- Servidores MCP. Usa el MCP integrado de Pi o, para más funciones de MCP, [pi-mcp-adapter](https://pi.dev/packages/pi-mcp-adapter). Para más información, consulta [Compatibilidad de MCP](docs/mcp-compatibility.md).
- Workflows (flujos de trabajo). Requiere [@quintinshaw/pi-dynamic-workflows](https://pi.dev/packages/@quintinshaw/pi-dynamic-workflows). Para más información, consulta [Compatibilidad de workflows](docs/workflows-compatibility.md).

Los complementos que contienen componentes compatibles y no compatibles pueden instalarse parcialmente. Un complemento instalado parcialmente puede no funcionar según lo previsto.

El comando `/claude:plugin` gestiona los mercados y complementos de Claude, como `/plugin` de Claude Code. Las configuraciones de estado deseado en `[~/].pi/agent/claude-plugins[.local].json` hacen que las instalaciones de complementos sean automáticas y repetibles. Puedes compartir estas configuraciones entre máquinas o miembros del equipo.

## Requisitos previos

- [Pi Coding Agent](https://pi.dev) 1.5.1 o posterior
- [Git](https://git-scm.com) 2.25 o posterior, en tu `PATH`. Lo necesita un mercado o un complemento que viene de un repositorio de git: un `owner/repo` de GitHub, una URL de git, una dirección SSH o una fuente `git-subdir`. Un mercado de una ruta local, sus complementos locales y un mercado de una URL de `marketplace.json` alojado no necesitan git. Un comando que necesita git y no lo encuentra falla como `{git missing}`.
- [pi-subagents](https://pi.dev/packages/pi-subagents) 0.87.0 o posterior (opcional pero recomendado, `pi install npm:pi-subagents`)
  - Las herramientas MCP directas del entorno en agentes en segundo plano sin restricciones o solo con exclusiones requieren pi-subagents 0.88.1 o posterior.
- [pi-mcp-adapter](https://pi.dev/packages/pi-mcp-adapter) 7.0.1 o una versión 7.x posterior (opcional, `pi install npm:pi-mcp-adapter`). Admite más funciones de MCP que el MCP integrado de Pi.
- [@quintinshaw/pi-dynamic-workflows](https://pi.dev/packages/@quintinshaw/pi-dynamic-workflows) 3.15.0 o posterior (opcional pero recomendado, `pi install npm:@quintinshaw/pi-dynamic-workflows`)

### Autenticación de Git

Para clonar un repositorio privado, git usa las credenciales que tu máquina ya tiene, como en Claude Code. Para una dirección ssh, git usa tu clave ssh o tu agente ssh. Para una dirección `https://`, git usa un asistente de credenciales de git, un programa que guarda contraseñas y tokens para git. Para configurar un asistente de credenciales, usa uno de estos métodos:

- Para GitHub, ejecuta `gh auth login` y después ejecuta `gh auth setup-git`.
- Para GitLab, ejecuta `glab auth setup-git`.
- Para cualquier host, instala [Git Credential Manager](https://github.com/git-ecosystem/git-credential-manager).

La extensión nunca te pide iniciar sesión. No lee ningún token de una variable de entorno como `GITHUB_TOKEN`.

Un complemento de una fuente `owner/repo` de GitHub se clona por SSH. Fuera de Windows, la extensión ejecuta primero tu propio ssh para probar el inicio de sesión en github.com. Cuando la prueba detecta que tu ssh no inicia sesión, y no tienes ningún ajuste de ssh propio, la extensión clona primero por HTTPS y reintenta por SSH. Tus ajustes de ssh propios son `GIT_SSH_COMMAND`, `GIT_SSH`, `core.sshCommand`, una regla `insteadOf` de git para la dirección y un proxy de ssh para github.com. En Windows, la extensión clona primero por SSH. Prueba HTTPS solo después de un fallo de clave SSH o de clave de host, y solo cuando no tienes ningún ajuste de ssh propio. Si HTTPS también falla, prueba SSH una vez más. `update`, `reinstall` y los movimientos de dependencias siguen las mismas reglas. Una dependencia de GitHub con un intervalo de versiones lee sus etiquetas de versión por SSH. Si esa lectura falla en una dependencia de una fuente `github`, la extensión vuelve a leer las etiquetas por HTTPS. Para usar HTTPS en todo, define `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`. Entonces la extensión omite la prueba de ssh, y una fuente que escribes como dirección SSH se clona tal como está escrita. Para las reglas completas, consulta [Variables de entorno](docs/env-vars.md#variables-that-choose-the-github-transport).

Si falla una clonación o una descarga con fetch, el mensaje muestra lo que git imprimió, sin las contraseñas ni los tokens. También dice cómo resolver el problema. La extensión detiene un comando de git que tarda más de 120 segundos. Para fijar otro límite, inicia Pi con `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` igual a un número de milisegundos.

#### Tokens de una versión anterior

Una versión anterior de esta extensión podía iniciar tu sesión en GitHub o GitLab con un código de un solo uso. Guardaba el token en tu asistente de credenciales de git. El token sigue ahí, y git lo sigue usando. La extensión nunca lo borra.

Para quitar el token de GitHub, ejecuta este comando o borra la entrada de `github.com` en tu aplicación de llavero:

```bash
printf 'protocol=https\nhost=github.com\nusername=x-access-token\n\n' | git credential reject
```

El comando nombra el usuario del inicio de sesión antiguo, así que tus otras credenciales de `github.com` se quedan.

Un token de GitLab del inicio de sesión antiguo caduca después de unas dos horas. Antes de que caduque, configura `glab auth setup-git`, Git Credential Manager o una clave ssh. Para quitar el token antiguo de GitLab, ejecuta este comando:

```bash
printf 'protocol=https\nhost=gitlab.com\nusername=oauth2\n\n' | git credential reject
```

### Variables de entorno

Estas variables de entorno cambian cómo la extensión ejecuta git:

- `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`: el límite de tiempo de cada comando de git, en milisegundos. Usa un número entero mayor que 0. Un número mayor que 2147483647 cuenta como 2147483647. Cualquier otro valor mantiene el valor por defecto de 120000.
- `CLAUDE_CODE_PLUGIN_PREFER_HTTPS`: con `1`, `true`, `yes` o `on`, una fuente `owner/repo` de GitHub y cada lectura de etiquetas de GitHub usan HTTPS, sin prueba de ssh. Una fuente que escribes como dirección SSH se queda como está escrita.
- `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE`: con `1`, `true`, `yes` o `on`, una actualización de mercado que no puede alcanzar su remoto conserva la copia actual y muestra una advertencia, en lugar de fallar.
- `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`: una URL base `https://` a la que va cada dirección de GitHub, incluidas las direcciones SSH. No puede contener un nombre de usuario, una contraseña, una consulta, un fragmento ni `=`. Un valor vacío cuenta como no definido. Una base que incumple estas reglas hace fallar el comando que la lee. Mientras está definida, la extensión no ejecuta la prueba de ssh ni intenta SSH.
- `PI_CLAUDE_MARKETPLACE_DEBUG`: con `1`, la extensión escribe un registro de depuración en la salida de error estándar. El registro nombra cada comando de git que falló, y ninguna línea muestra una contraseña ni un token.
- `GIT_ALLOW_PROTOCOL`: la lista de protocolos que git puede usar, con cada nombre separado por `:`. Un nombre debe coincidir exactamente. La extensión bloquea cada uno de `https`, `http`, `ssh` y `file` que tu lista omite.
- `GIT_SSH_COMMAND` y `GIT_SSH`: tu propio comando de ssh. Si defines cualquiera de los dos, un complemento de una fuente `owner/repo` de GitHub se clona por SSH, sin prueba de ssh. `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` y `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` tienen prioridad sobre ellos.

### Submódulos de Git

La extensión descarga los submódulos de git cuando clona un complemento o un mercado. Un submódulo es un repositorio de git que otro repositorio incluye en una confirmación fija.

Las versiones de git anteriores a estas tienen fallos de seguridad conocidos cuando clonan un repositorio que tiene submódulos. Cada lista nombra la primera versión corregida de cada serie de versiones:

- CVE-2024-32002: 2.39.4, 2.40.2, 2.41.1, 2.42.2, 2.43.4, 2.44.1 y 2.45.1.
- CVE-2025-48384: 2.43.7, 2.44.4, 2.45.4, 2.46.4, 2.47.3, 2.48.2, 2.49.1 y 2.50.1.

Las distribuciones de Linux a menudo añaden estas correcciones a una versión anterior de git y mantienen su número de versión. Por ejemplo, Debian 12 incluye git 2.39.5 con la corrección de CVE-2025-48384. Por eso, la salida de `git --version` no te dice si tu git tiene una corrección. Para saberlo, lee el registro de cambios de tu paquete de git o los avisos de seguridad de tu sistema.

Las actualizaciones de tu propio sistema son las que mantienen git seguro. Instálalas con regularidad:

- En Debian y Ubuntu, `apt` actualiza el paquete `git`.
- En macOS, Actualización de Software instala nuevas Command Line Tools, que contienen `/usr/bin/git`.
- En Windows, `git update-git-for-windows` actualiza Git for Windows.

Si instalaste git de otra forma, por ejemplo con Homebrew, actualízalo de esa forma.

Git rechaza un submódulo cuya URL es una ruta local o una URL `file://`. La extensión desactiva las URL de submódulo que ejecutan un comando `ext::`. Un complemento o un mercado con un submódulo así falla como `{unsupported source}`. `GIT_ALLOW_PROTOCOL` es una variable de entorno de git que lista los protocolos que git puede usar. Si la defines, la extensión bloquea cada uno de `https`, `http`, `ssh` y `file` que tu lista omite.

## Uso

Para scripts, consulta [Salida JSON](docs/json-output.md).

Instala la extensión de Pi:

```bash
pi install npm:pi-claude-marketplace
```

Inicializa (bootstrap) el mercado oficial de complementos de Claude (`anthropics/claude-plugins-official`):

```text
/claude:plugin bootstrap
```

Lista los complementos disponibles para instalar:

```text
/claude:plugin list --available
```

Instala un complemento:

```text
/claude:plugin install pr-review-toolkit@claude-plugins-official
```

Agrega otro mercado:

```text
/claude:plugin marketplace add upstash/context7
```

Lista sus complementos:

```text
/claude:plugin list context7-marketplace --available
```

Agrega otro complemento:

```text
/claude:plugin install context7-plugin@context7-marketplace
```

Luego recarga:

```text
/reload
```

Ejecuta un complemento:

```text
/pr-review-toolkit:review-pr
```

### Mapeo de nombres

Esta extensión prefija los nombres de comandos y habilidades con el nombre del complemento. Si el nombre ya empieza con el nombre del complemento y `-`, esta extensión elimina esa parte común.

Los comandos usan dos puntos (`:`) en POSIX y un punto (`.`) en Windows:

| Nombre del complemento | Nombre del comando | Nombre en Pi (POSIX) | Nombre en Pi (Windows) |
| ---------------------- | ------------------ | -------------------- | ---------------------- |
| `foo`                  | `bar`              | `/foo:bar`           | `/foo.bar`             |
| `foo`                  | `foo-bar`          | `/foo:bar`           | `/foo.bar`             |
| `foo`                  | `foo`              | `/foo:foo`           | `/foo.foo`             |

Un comando también tiene alias en las sesiones interactivas y por RPC. Claude Code nombra un comando con el nombre del complemento, dos puntos y la ruta del archivo del comando en `commands/` sin `.md`, con cada `/` cambiada por dos puntos. Cuando ese nombre es distinto del nombre en Pi y el frontmatter del comando no define `name`, el comando también responde a él. Por ejemplo, `foo-bar` en el complemento `foo` aparece como `/foo:bar` y también responde a `/foo:foo-bar`. Si el frontmatter del comando define `name`, el comando también responde a `/<plugin>:<name>`, y a `/<name>` cuando el nombre no tiene dos puntos. Por ejemplo, `bar` con el frontmatter `name: baz` en el complemento `foo` también responde a `/foo:baz` y a `/baz`, porque Claude Code lo nombra `/foo:baz`. Si dos comandos definen el mismo `name`, el primer comando recibe el alias. No se añade un alias que es el nombre en Pi de otro comando. Una habilidad conserva un alias que ya tiene. Los alias de comandos usan dos puntos en todas las plataformas.

Las habilidades usan la forma `/skill:` de Pi y también tienen alias en las sesiones interactivas y por RPC:

| Nombre del complemento | Nombre de la habilidad                   | Forma de Pi      | Alias                          |
| ---------------------- | ---------------------------------------- | ---------------- | ------------------------------ |
| `foo`                  | `bar`                                    | `/skill:foo-bar` | `/foo:bar`                     |
| `foo`                  | `foo-bar`                                | `/skill:foo-bar` | `/foo:foo-bar`                 |
| `foo`                  | `foo`                                    | `/skill:foo`     | `/foo:foo`                     |
| `foo`                  | `bar`, con `name: baz` en el frontmatter | `/skill:foo-bar` | `/foo:bar`, `/foo:baz`, `/baz` |

Los alias son los nombres que Claude Code da a una habilidad. El nombre de la habilidad es el nombre de su carpeta. Si el frontmatter de la habilidad define `name`, la habilidad también responde a `/<plugin>:<name>`, y a `/<name>` cuando el nombre no tiene dos puntos. Para más información, consulta [Compatibilidad de habilidades y comandos](docs/skills-commands-compatibility.md).

Los servidores MCP de los complementos reciben los nombres que les da Claude Code. El modelo ve cada herramienta como `mcp__plugin_<plugin>_<server>__<tool>`. pi-mcp-adapter guarda cada servidor bajo una clave que termina en `_`. El MCP integrado de Pi registra cada servidor como `plugin_<plugin>_<server>`, sin `_` al final. Con el MCP integrado de Pi, el modelo ve cada `-` del nombre de una herramienta como `_`, y Pi recorta el nombre de una herramienta que tiene más de 64 caracteres. Para más información, consulta [Longitud de los nombres](docs/mcp-compatibility.md#name-length). `/claude:plugin info` muestra cada servidor como `plugin:<plugin>:<server>`. Los hooks de los complementos ven la parte del servidor en el nombre de una herramienta tal como la escribe Claude Code. Para más información, consulta [Mapeo de nombres de herramientas](docs/hooks-compatibility.md#tool-name-mapping).

| Nombre del complemento | Clave de `mcpServers` | Clave del servidor en el adaptador | Nombre del servidor integrado | Nombres de las herramientas                                                              | Nombre que muestra `info` |
| ---------------------- | --------------------- | ---------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------- | ------------------------- |
| `foo`                  | `api`                 | `plugin_foo_api_`                  | `plugin_foo_api`              | `mcp__plugin_foo_api__<tool>`                                                            | `plugin:foo:api`          |
| `foo`                  | `my.db`               | `plugin_foo_my_db_`                | `plugin_foo_my_db`            | `mcp__plugin_foo_my_db__<tool>`                                                          | `plugin:foo:my.db`        |
| `foo`                  | `my-db`               | `plugin_foo_my-db_`                | `plugin_foo_my-db`            | `mcp__plugin_foo_my-db__<tool>` (adaptador), `mcp__plugin_foo_my_db__<tool>` (integrado) | `plugin:foo:my-db`        |
| `bar`                  | `api`                 | `plugin_bar_api_`                  | `plugin_bar_api`              | `mcp__plugin_bar_api__<tool>`                                                            | `plugin:bar:api`          |

### Ámbito (Scoping)

Puedes instalar mercados y complementos en el ámbito de usuario o en el ámbito del proyecto. El valor predeterminado es el ámbito de usuario.

El ámbito del proyecto hereda el ámbito de usuario. Así, puedes instalar un complemento desde un mercado de ámbito de usuario en el ámbito del proyecto.

También puedes instalar el mismo complemento en ambos ámbitos, el de usuario y el de proyecto. En ese caso, el complemento del ámbito de usuario tiene prioridad.

### Complementos parcialmente disponibles

Algunos complementos contienen componentes no compatibles: un hook que no se puede mapear, un servidor LSP, un tema, un servidor MCP que la implementación de MCP que ejecuta Pi no puede ejecutar (pi-mcp-adapter o el MCP integrado de Pi) o un paquete MCP. Para instalar o actualizar estos complementos parcialmente, pasa la opción `--partial`. Esta extensión instala los componentes compatibles e ignora los incompatibles.

Un complemento sin ningún componente compatible no está disponible. La opción `--partial` no puede instalarlo.

Lista los complementos parcialmente disponibles.

```text
/claude:plugin list --partial
```

Instala un complemento parcialmente disponible. Coloca `--partial` primero para habilitar el autocompletado de argumentos para complementos parcialmente disponibles. Sin esa opción, el autocompletado los excluye.

```text
/claude:plugin install --partial hookify@claude-plugins-official
```

## Archivos de configuración

Cada ámbito declara sus mercados y complementos en dos capas: la capa base y la capa local. El archivo de una capa es su configuración. La configuración base, `claude-plugins.json`, está bajo la raíz del ámbito.

| Ámbito    | Ruta del archivo                  |
| --------- | --------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.json` |
| `project` | `<cwd>/.pi/claude-plugins.json`   |

Las configuraciones de un ámbito son el estado deseado de sus mercados y complementos. El catálogo de un mercado es la lista de complementos y versiones que ofrece. Una sesión nueva o `/reload` no cambia tus complementos instalados, salvo que actives la [aplicación automática](#aplicaci%C3%B3n-autom%C3%A1tica). Solo lista los cambios que necesitan tus configuraciones y los catálogos de los mercados.

Para ver esos cambios, ejecuta `/claude:plugin pending`. Para hacerlos, ejecuta `/claude:plugin apply`. Después ejecuta `/reload` para que Pi cargue el resultado.

```text
/claude:plugin pending
/claude:plugin apply
/reload
```

Que Pi aplique los componentes de un complemento declarado depende de la clave opcional `enabled` de la entrada y del valor predeterminado de instalación que declara el autor del complemento. Para más información, consulta [Activación de complementos](docs/plugin-enablement.md).

### Aplicación automática

Para que cada sesión nueva y cada `/reload` apliquen tus configuraciones, activa `autoapply`:

```text
/claude:plugin autoapply on
```

Esto pone la clave de primer nivel `autoapply` de una configuración en `true`. Como `enable`, escribe la configuración base del usuario salvo que añadas `--scope project` o `--local`. `/claude:plugin autoapply off` pone la clave en `false`. Ejecuta `/claude:plugin autoapply` sin valor para ver el valor en vigor, la configuración que lo fija y el valor propio de cada configuración. Con `--scope` o `--local`, solo lista esas configuraciones. Fijar el valor no ejecuta `apply`: la carga siguiente lee el valor nuevo. También puedes editar la clave a mano:

```json
{
  "autoapply": true,
  "plugins": { "context7-plugin@context7-marketplace": {} }
}
```

El valor predeterminado es `false`. Cuando `autoapply` está activada, la carga ejecuta `/claude:plugin apply` en los dos ámbitos antes de que Pi busque habilidades y prompts. Así, los complementos que instala están listos en la misma sesión. La carga puede clonar repositorios desde la red, como hace `apply`. Un cambio que falla aparece como una fila fallida y sigue en `pending`. La carga siguiente lo intenta otra vez.

Cualquier configuración puede fijar `autoapply`. Gana la configuración más específica que la fija, en este orden: la configuración local del proyecto, la configuración base del proyecto, la configuración local del usuario y la configuración base del usuario. Si una configuración no es válida, por ejemplo porque `autoapply` no es `true` ni `false`, la carga no aplica nada e informa de esa configuración.

Una configuración de usuario no puede desactivar el `autoapply` de un proyecto, porque las configuraciones del proyecto son más específicas. Para desactivarlo en tu máquina, pon `"autoapply": false` en la configuración local del proyecto. Una carga nunca te pide una credencial. Si un clon necesita una credencial que tu máquina no tiene, su fila falla como `{authentication required}`. Configura la [autenticación de Git](#autenticaci%C3%B3n-de-git) y después ejecuta `/claude:plugin apply`.

> [!WARNING]
> La configuración base de un proyecto suele estar en el control de versiones. Si fija `autoapply` en `true`, iniciar `pi` en ese proyecto instala sus complementos, incluidos sus hooks y servidores MCP, sin preguntar. Lee `.pi/claude-plugins.json` antes de iniciar `pi` en un proyecto que clonaste. Claude Code no tiene este ajuste: no instala un complemento que solo activa la configuración de un proyecto, y tú lo instalas con un comando.

### La configuración local

La configuración local, `claude-plugins.local.json`, está junto a la configuración base.

| Ámbito    | Ruta del archivo                        |
| --------- | --------------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.local.json` |
| `project` | `<cwd>/.pi/claude-plugins.local.json`   |

La configuración local anula entradas de la configuración base. Para escribir en la configuración local, agrega `--local`:

```text
/claude:plugin marketplace add upstash/context7 --local
/claude:plugin install context7-plugin@context7-marketplace --local
```

### Convención de Gitignore

En el ámbito del proyecto, confirma (`commit`) la configuración base, `claude-plugins.json`. Así, tus colaboradores instalan los mismos mercados y complementos. Mantén la configuración local, `claude-plugins.local.json`, fuera del control de versiones. Agrega esta línea al `.gitignore` de tu proyecto:

```text
.pi/claude-plugins.local.json
```

Las configuraciones de ámbito de usuario se encuentran en tu directorio de inicio. Son personales y nunca se comparten.

## Referencia de comandos

Esta extensión replica el comando `/plugin` de Claude Code. Usa `/claude:plugin` en Pi para operaciones de mercado y complementos. Después de instalar, desinstalar, actualizar o reinstalar complementos, recarga Pi. Así, Pi detecta los recursos modificados. En la terminal de Pi, ejecuta `/reload`. Por RPC, que no tiene `/reload`, ejecuta `/claude:plugin reload`. Una ejecución de una sola vez, como `pi -p`, no necesita recarga, porque la siguiente ejecución carga el cambio. Si editas una configuración a mano, ejecuta `/claude:plugin apply` antes de recargar.

### Mercado

Agrega un mercado desde la abreviatura de repositorio de GitHub `owner/repo`.

```text
/claude:plugin marketplace add upstash/context7
```

> [!NOTE]
> Un repositorio privado necesita autenticación de Git en tu máquina. Para más información, consulta [Autenticación de Git](#autenticaci%C3%B3n-de-git).

Agrega el mismo mercado desde una URL de GitHub.

```text
/claude:plugin marketplace add https://github.com/upstash/context7-marketplace
```

Fija un mercado de GitHub a una rama, etiqueta o confirmación con un sufijo `#ref`.

```text
/claude:plugin marketplace add https://github.com/upstash/context7-marketplace#v1.0.30
```

Agrega un mercado por SSH con una dirección de estilo scp. Tu propio `ssh` y sus claves hacen la conexión. Como en Claude Code, la línea de comandos no acepta URL `ssh://`.

```text
/claude:plugin marketplace add git@github.com:upstash/context7-marketplace.git
```

Una abreviatura `owner/repo` clona por SSH cuando tu ssh inicia sesión en github.com, y por HTTPS en otro caso. Para usar siempre HTTPS, define `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`.

Agrega un mercado desde otro host git `https://`, como GitLab.

```text
/claude:plugin marketplace add https://gitlab.com/my-group/my-marketplace
```

Agrega un mercado desde el sistema de archivos local. La ruta puede ser un directorio con `.claude-plugin/marketplace.json`, o una ruta directa a un archivo `marketplace.json`.

```text
/claude:plugin marketplace add ~/my-marketplace
/claude:plugin marketplace add ~/my-marketplace/.claude-plugin/marketplace.json
```

Agrega un mercado local al proyecto actual con `--scope project`. El ámbito predeterminado es `user`.

```text
/claude:plugin marketplace add upstash/context7-marketplace --scope project
```

Lista los mercados configurados.

```text
/claude:plugin marketplace list
/claude:plugin marketplace ls
```

Muestra detalles de un mercado.

```text
/claude:plugin marketplace info context7-marketplace
/claude:plugin marketplace info context7-marketplace --scope user
```

Actualiza un mercado. Si omites el nombre, el comando actualiza todos los mercados.

```text
/claude:plugin marketplace update context7-marketplace
/claude:plugin marketplace update
```

Elimina un mercado y desinstala sus complementos. Una dependencia que otro complemento todavía necesita sigue instalada.

```text
/claude:plugin marketplace remove context7-marketplace
/claude:plugin marketplace rm context7-marketplace
```

### Actualización automática

`autoupdate` es un ajuste de cada mercado. Controla lo que pasa cuando el mercado se actualiza:

- Si `autoupdate` está activado, la extensión actualiza el mercado y sus complementos instalados en segundo plano. La actualización empieza después del primer mensaje de una sesión `tui`, con un retraso aleatorio de hasta diez minutos. Un `marketplace update` manual también actualiza los complementos instalados del mercado.
- La actualización en segundo plano cambia los mercados del ámbito del proyecto solo cuando Pi confía en el proyecto.
- Si `autoupdate` está desactivado, `marketplace update` solo actualiza la lista de complementos del mercado.

Activa o desactiva `autoupdate` para un mercado.

```text
/claude:plugin marketplace autoupdate context7-marketplace
/claude:plugin marketplace noautoupdate context7-marketplace
```

Si un mercado no tiene ajuste de `autoupdate`, `autoupdate` está desactivado. Los mercados oficiales de Claude son la excepción, como en Claude Code. Un mercado oficial es uno cuyo nombre Claude Code reserva para Anthropic, como `claude-plugins-official`. `autoupdate` está activado de forma predeterminada para estos mercados, excepto para `knowledge-work-plugins` y `first-party-plugins`.

### Complemento

Explora complementos de forma interactiva en los mercados configurados. En modo interactivo, ejecutar `/claude:plugin` sin argumentos también abre el explorador.

```text
/claude:plugin browse
/claude:plugin
```

Lista los complementos disponibles para instalar. Omite el nombre del mercado para listar en todos los mercados configurados.

```text
/claude:plugin list context7-marketplace --available
/claude:plugin list --available
```

Filtra la lista por estado del complemento: instalado, disponible para instalación, parcialmente disponible (no todas las características son compatibles), remoto (un complemento en un repositorio remoto que aún no se ha obtenido) o no disponible para instalar.

```text
/claude:plugin list --installed
/claude:plugin list --available
/claude:plugin list --partial
/claude:plugin list --remote
/claude:plugin list --unavailable
```

Muestra detalles de un complemento.

```text
/claude:plugin info context7-plugin@context7-marketplace
```

Instala un complemento con el formato `<plugin>@<marketplace>`.

```text
/claude:plugin install context7-plugin@context7-marketplace
```

Instala en el ámbito del proyecto en lugar del ámbito de usuario.

```text
/claude:plugin install context7-plugin@context7-marketplace --scope project
```

Un complemento puede declarar los otros complementos que necesita. La instalación también los agrega, en el mismo ámbito. Para más información, consulta [Resolución de dependencias](docs/dependency-resolution.md).

Actualiza un complemento instalado, todos los complementos instalados de un mercado, o todos los complementos instalados.

```text
/claude:plugin update context7-plugin@context7-marketplace
/claude:plugin update @context7-marketplace
/claude:plugin update
```

> [!NOTE]
> Las definiciones de agente en los complementos pueden nombrar un modelo preferido para el agente, por ejemplo, "sonnet" u "opus". Esta extensión descarta estos modelos de forma predeterminada. Para mapearlos a modelos de Pi en la medida de lo posible, usa la opción `--map-model` con `install` y `update`. Mapea `sonnet`, `opus`, `haiku`, `fable`, `best` y `opusplan`, con o sin `[1m]`, a los modelos que Claude Code 2.1.328 elige en la API de Anthropic, por ejemplo `claude-sonnet-5-5`. Conserva los ID de modelo completos que empiezan por `claude-`. Un agente con `model: inherit` siempre recibe `model: ""`, con o sin `--map-model`. Así se ejecuta con el modelo de la sesión, también en un paso de un flujo de trabajo. Una entrada `Agent` o `Task` en `tools` permite que un agente inicie cualquier subagente, aunque la entrada nombre tipos de agente, como en `Agent(helper)`. Para más información, consulta [Personalizar los agentes generados](docs/mcp-compatibility.md#customizing-generated-agents).

Reinstala un complemento instalado, todos los complementos instalados de un mercado, o todos los complementos instalados.

```text
/claude:plugin reinstall context7-plugin@context7-marketplace
/claude:plugin reinstall @context7-marketplace
/claude:plugin reinstall
```

Limita la reinstalación a un ámbito con `--scope user` o `--scope project`. La opción puede aparecer antes o después del objetivo:

```text
/claude:plugin reinstall --scope project
/claude:plugin reinstall @context7-marketplace --scope user
```

Desinstala un complemento.

```text
/claude:plugin uninstall context7-plugin@context7-marketplace
```

Conserva la carpeta de datos del complemento con `--keep-data`.

```text
/claude:plugin uninstall context7-plugin@context7-marketplace --keep-data
```

Elimina también las dependencias que ya no necesita ningún complemento restante con `--prune`.

```text
/claude:plugin uninstall context7-plugin@context7-marketplace --prune
```

Puedes desinstalar un complemento que otro complemento instalado necesita. Su fila nombra a los dependientes activados como `{dependents unsatisfied}`. El siguiente `/claude:plugin apply` vuelve a instalar el complemento como dependencia, porque los dependientes todavía lo declaran. Si esa instalación falla, `apply` desactiva esos dependientes. Para más información, consulta [Resolución de dependencias](docs/dependency-resolution.md).

Para eliminar las instalaciones de dependencias huérfanas sin nombrar un complemento que desinstalar, ejecuta `prune`. Selecciona el ámbito del usuario de forma predeterminada. Usa `--scope project` para seleccionar el ámbito del proyecto.

```text
/claude:plugin prune
/claude:plugin prune --scope project
```

Previsualiza el mismo ámbito con `--dry-run`. La vista previa lee el estado actual y no escribe nada. Un `prune` posterior vuelve a comprobar el estado, así que su resultado puede cambiar.

```text
/claude:plugin prune --dry-run
/claude:plugin prune --scope project --dry-run
```

Solo cuentan los complementos instalados como dependencia que ningún complemento instalado del mismo ámbito declara. Incluso los complementos desactivados conservan sus dependencias. Los complementos que instalaste por su nombre siguen instalados. La limpieza se repite hasta que ningún complemento cumple la condición. Las filas reales dicen `(uninstalled) {dependency pruned}`; las filas de la vista previa dicen `(will uninstall) {dependency pruned}`. Si ninguno cumple la condición, los dos comandos informan `Nothing to prune in user scope: no orphaned dependency installs were found.` para el ámbito predeterminado.

Recarga Pi después de los cambios. Ni `/reload` ni `/claude:plugin apply` eliminan las dependencias huérfanas. Ejecuta `prune` o `uninstall <plugin> --prune` para eliminarlas.

```text
/reload
```

Recarga Pi con un comando: `/claude:plugin reload`. En la terminal de Pi, hace lo mismo que `/reload`. Por RPC, que no tiene `/reload`, es la forma de recargar. Una ejecución de una sola vez lo rechaza, porque su siguiente ejecución carga los cambios. Mientras Pi trabaja en un prompt, el comando lo rechaza y no recarga nada. Ejecútalo de nuevo cuando el prompt termine.

```text
/claude:plugin reload
```

#### Complementos remotos

Los mercados pueden declarar complementos remotos alojados en un repositorio Git diferente. Puedes listarlos con la opción `--remote`.

```text
/claude:plugin list --remote
```

Esta extensión obtiene los repositorios de complementos remotos solo cuando es necesario. Por eso, `/claude:plugin info` no resuelve sus componentes. Para obtener el repositorio de un complemento, pasa la opción `--fetch`.

```text
/claude:plugin info 2crunch-api-security-testing@claude-plugins-official --fetch
```

También puedes obtener los repositorios de forma anticipada. Obtén un complemento remoto, todos los complementos de un mercado, o todos los complementos remotos de todos los mercados:

```text
/claude:plugin fetch 2crunch-api-security-testing@claude-plugins-official
/claude:plugin fetch @claude-plugins-official
/claude:plugin fetch
```

Después de la obtención, cada complemento está disponible, parcialmente disponible o no disponible para instalar.

El comando `/claude:plugin install` obtiene automáticamente un complemento remoto.

```text
/claude:plugin install 2crunch-api-security-testing@claude-plugins-official
```

### Bootstrap

`Bootstrap` es una configuración en un solo paso. Agrega el mercado oficial de Anthropic, `claude-plugins-official`, en el ámbito de usuario. `autoupdate` está activado de forma predeterminada para este mercado. Si el mercado ya está agregado, `bootstrap` no cambia su ajuste de [`autoupdate`](#actualizaci%C3%B3n-autom%C3%A1tica).

```text
/claude:plugin bootstrap
```

### Import

El comando `import` agrega mercados y complementos ya definidos en la configuración de Claude Code.

```text
/claude:plugin import
```

Por defecto, la importación agrega cada mercado y complemento al mismo ámbito que tiene en Claude Code. También puedes limitar la importación a un ámbito específico.

```text
/claude:plugin import --scope user
/claude:plugin import --scope project
```

La importación omite los complementos que Pi no puede instalar debido a componentes no compatibles. Muestra una advertencia por cada uno.

## Contribuir

Consulta [CONTRIBUTING](CONTRIBUTING.md) y [CODE_OF_CONDUCT](CODE_OF_CONDUCT.md).

## Descargo de responsabilidad sobre IA

El autor desarrolló este proyecto con prácticas de ingeniería de agentes de IA. Utiliza el sistema de desarrollo basado en especificaciones [Open GSD](https://www.opengsd.net/).

El autor `vibe-coded` (programó intuitivamente) un prototipo hasta que estuvo funcionalmente completo para un primer lanzamiento, luego extrajo y revisó un PRD a partir de la implementación.

El PRD luego guió a GSD a través de las fases de discusión, planificación e implementación de una nueva implementación.

## Licencia

La Licencia MIT cubre este proyecto. Para más detalles, lee el archivo [COPYING](COPYING).

Derechos de autor 2026 [Alessandro Colomba](https://github.com/acolomba)

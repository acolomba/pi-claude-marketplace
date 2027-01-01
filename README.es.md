<!-- markdownlint-disable MD033 MD041 -->

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/redpi-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="images/redpi.svg">
    <img src="https://raw.githubusercontent.com/acolomba/pi-claude-marketplace/refs/heads/main/images/redpi.svg" alt="Logotipo de Pi Claude Marketplace" width="360">
  </picture>
</p>
<!-- markdownlint-enable MD033 MD041 -->

# Pi Claude Marketplace

[![CI](https://github.com/acolomba/pi-claude-marketplace/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/acolomba/pi-claude-marketplace/actions/workflows/ci.yml) [![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=alert_status)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Coverage](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=coverage)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Bugs](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=bugs)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Code Smells](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=code_smells)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=sqale_rating)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Reliability Rating](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=reliability_rating)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=security_rating)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![GitHub](https://img.shields.io/badge/GitHub-acolomba%2Fpi--claude--marketplace-181717?logo=github&logoColor=white)](https://github.com/acolomba/pi-claude-marketplace) [![npm](https://img.shields.io/badge/npm-pi--claude--marketplace-cb3837?logo=npm&logoColor=white)](https://www.npmjs.com/package/pi-claude-marketplace) [![pi.dev](https://img.shields.io/badge/pi.dev-pi--claude--marketplace-09090b?logo=data:image/svg%2Bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA4MDAgODAwIj48cmVjdCB3aWR0aD0iODAwIiBoZWlnaHQ9IjgwMCIgcng9IjEyMCIgZmlsbD0iIzA5MDkwYiIvPjxwYXRoIGZpbGw9IiNmZmYiIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTE2NS4yOSAxNjUuMjlINTE3LjM2VjQwMEg0MDBWNTE3LjM2SDI4Mi42NVY2MzQuNzJIMTY1LjI5Wk0yODIuNjUgMjgyLjY1VjQwMEg0MDBWMjgyLjY1WiIvPjxwYXRoIGZpbGw9IiNmZmYiIGQ9Ik01MTcuMzYgNDAwSDYzNC43MlY2MzQuNzJINTE3LjM2WiIvPjwvc3ZnPg==)](https://pi.dev/packages/pi-claude-marketplace)

Accede a los mercados de complementos de Claude desde [Pi Coding Agent](https://pi.dev). Admite los comandos, habilidades, agentes, hooks, servidores MCP y workflows de Claude.

<!-- markdownlint-disable MD033 -->

<p align="center">
  <img src="https://media.githubusercontent.com/media/acolomba/pi-claude-marketplace/refs/heads/main/demos/bootstrap-tui.gif" alt="Instalación de feature-dev en la TUI" width="720">
</p>
<!-- markdownlint-enable MD033 -->

## Características

Esta extensión de Pi instala complementos desde los mercados de complementos de Claude que contienen los siguientes componentes:

- Comandos.
- Habilidades.
- Agentes. Requiere [pi-subagents](https://pi.dev/packages/pi-subagents). Para más información, consulta [Compatibilidad de agentes](docs/agents-compatibility.md).
- Hooks (ganchos). Soporte parcial. Un hook de un complemento puede enviar datos a una URL o llamar a un modelo, lo que puede costar dinero. Para más información, consulta [Compatibilidad de hooks](docs/hooks-compatibility.md).
- Servidores MCP. Usa el MCP integrado de Pi o, para más funciones de MCP, [pi-mcp-adapter](https://pi.dev/packages/pi-mcp-adapter). Para más información, consulta [Compatibilidad de MCP](docs/mcp-compatibility.md).
- Workflows (flujos de trabajo). Requiere [@quintinshaw/pi-dynamic-workflows](https://pi.dev/packages/@quintinshaw/pi-dynamic-workflows). Para más información, consulta [Compatibilidad de workflows](docs/workflows-compatibility.md).
- [Configuración de usuario](https://code.claude.com/docs/en/plugins/manifest-reference#user-configuration) como [opciones de los complementos](#opciones-de-los-complementos).

Los complementos que contienen componentes compatibles y no compatibles pueden instalarse parcialmente. Un complemento instalado parcialmente puede no funcionar según lo previsto.

El comando `/claude:plugin` gestiona los mercados y complementos de Claude, como `/plugin` de Claude Code. Los archivos `claude-plugins.json` definen el estado deseado y permiten automatizar y repetir la instalación de complementos. Puedes compartir estos archivos entre distintas máquinas o con los miembros de tu equipo.

## Requisitos previos

- [Pi Coding Agent](https://pi.dev) 1.11.0 o posterior.
- [Git](https://git-scm.com) 2.25 o posterior.
- [pi-subagents](https://pi.dev/packages/pi-subagents) 0.91.0 o posterior (opcional pero recomendado; instálalo con `pi install npm:pi-subagents`)
- [pi-mcp-adapter](https://pi.dev/packages/pi-mcp-adapter) 7.0.1 o posterior (opcional; instálalo con `pi install npm:pi-mcp-adapter`). Admite más funciones de MCP que el MCP integrado de Pi.
- [@quintinshaw/pi-dynamic-workflows](https://pi.dev/packages/@quintinshaw/pi-dynamic-workflows) 3.15.0 o posterior (opcional pero recomendado; instálalo con `pi install npm:@quintinshaw/pi-dynamic-workflows`)

## Uso

Instala la extensión de Pi:

```bash
pi install npm:pi-claude-marketplace
```

En Pi, abre la interfaz interactiva de terminal (TUI):

```text
/claude:plugin
```

Puedes gestionar todo el ciclo de vida de los mercados y complementos, incluida su configuración.

Todo lo que puedes hacer en la TUI también puedes hacerlo con [comandos](README.commands.es.md).

### Mapeo de nombres

Esta extensión da a cada comando, habilidad y servidor MCP de un complemento un nombre en Pi. Un comando o una habilidad también responde a los nombres que le da Claude Code. Esos nombres son sus alias.

#### Comandos

Un comando se convierte en el comando de Pi `/<plugin>:<path>` en Linux o macOS, y `/<plugin>.<path>` en Windows. La ruta es la ruta del archivo del comando en `commands/`, sin `.md`. Se aplican estas reglas:

- Cada `/` de la ruta se convierte en el mismo separador: dos puntos (`:`) en Linux o macOS, y un punto (`.`) en Windows.
- Si la ruta empieza con `<plugin>-`, esta extensión elimina esa parte.

Claude Code nombra el mismo comando `/<plugin>:<path>` sin eliminar nada, y con dos puntos en todas las plataformas. Un comando también responde a estos alias:

| Alias                    | Condición                                                       |
| ------------------------ | --------------------------------------------------------------- |
| El nombre de Claude Code | Es distinto del nombre en Pi, y el frontmatter no define `name` |
| `/<plugin>:<name>`       | El frontmatter define `name`                                    |
| `/<name>`                | El frontmatter define `name`, y ese nombre no tiene dos puntos  |

Estos ejemplos son para un complemento llamado `foo`, en Linux o macOS:

| Archivo del comando                         | Nombre en Pi     | Alias              |
| ------------------------------------------- | ---------------- | ------------------ |
| `bar.md`                                    | `/foo:bar`       | Ninguno            |
| `foo-bar.md`                                | `/foo:bar`       | `/foo:foo-bar`     |
| `foo.md`                                    | `/foo:foo`       | Ninguno            |
| `build/web.md`                              | `/foo:build:web` | Ninguno            |
| `bar.md`, con `name: baz` en el frontmatter | `/foo:bar`       | `/foo:baz`, `/baz` |

En Windows, el nombre en Pi de `bar.md` es `/foo.bar`, y `/foo:bar` es su alias.

#### Habilidades

Una habilidad se convierte en la habilidad de Pi `/skill:<plugin>-<name>`. El nombre es el `name` del frontmatter de la habilidad. Si el frontmatter no define `name`, el nombre es el nombre de la carpeta de la habilidad. Se aplican estas reglas:

- Si el nombre empieza con `<plugin>-`, esta extensión elimina esa parte.
- Si el nombre es el nombre del complemento, el nombre en Pi es `/skill:<plugin>`.
- Si el nombre en Pi está ocupado, la habilidad recibe el nombre en Pi de su carpeta. Un nombre en Pi está ocupado cuando lo tiene una habilidad anterior del complemento, o cuando lo da la carpeta de otra habilidad.

Una habilidad responde a los nombres que le da Claude Code:

| Alias                | Condición                                                      |
| -------------------- | -------------------------------------------------------------- |
| `/<plugin>:<folder>` | Siempre                                                        |
| `/<plugin>:<name>`   | El frontmatter define `name`                                   |
| `/<name>`            | El frontmatter define `name`, y ese nombre no tiene dos puntos |

Estos ejemplos son para un complemento llamado `foo`:

| Carpeta de la habilidad                  | Nombre en Pi     | Alias                          |
| ---------------------------------------- | ---------------- | ------------------------------ |
| `bar`                                    | `/skill:foo-bar` | `/foo:bar`                     |
| `foo-bar`                                | `/skill:foo-bar` | `/foo:foo-bar`                 |
| `foo`                                    | `/skill:foo`     | `/foo:foo`                     |
| `bar`, con `name: baz` en el frontmatter | `/skill:foo-baz` | `/foo:bar`, `/foo:baz`, `/baz` |

Esta extensión no añade un alias que es el nombre de otro comando de Pi. Si dos habilidades o comandos reclaman el mismo alias, lo recibe el primero. Las habilidades reclaman sus alias antes que los comandos. Para más información, consulta [Compatibilidad de habilidades y comandos](docs/skills-commands-compatibility.md).

#### Servidores MCP

El modelo suele ver el mismo nombre de herramienta que en Claude Code, `mcp__plugin_<plugin>_<server>__<tool>`. El nombre del servidor depende de la implementación de MCP que usa Pi.

| Implementación de MCP  | Nombre del servidor         |
| ---------------------- | --------------------------- |
| El MCP integrado de Pi | `plugin_<plugin>_<server>`  |
| pi-mcp-adapter         | `plugin_<plugin>_<server>_` |

Se aplican estas reglas:

- Cada carácter del nombre del servidor que no es una letra, un dígito, `_` o `-` se convierte en `_`.
- Con el MCP integrado de Pi, cada `-` del nombre de una herramienta también se convierte en `_`.
- El nombre de una herramienta con más de 64 caracteres conserva sus primeros 55 caracteres, y luego recibe `_` y un hash de 8 caracteres.

Estos ejemplos son para un complemento llamado `foo`:

| Clave de `mcpServers` | Nombre integrado   | Nombre en pi-mcp-adapter | Nombres de las herramientas                                                                   |
| --------------------- | ------------------ | ------------------------ | --------------------------------------------------------------------------------------------- |
| `api`                 | `plugin_foo_api`   | `plugin_foo_api_`        | `mcp__plugin_foo_api__<tool>`                                                                 |
| `my.db`               | `plugin_foo_my_db` | `plugin_foo_my_db_`      | `mcp__plugin_foo_my_db__<tool>`                                                               |
| `my-db`               | `plugin_foo_my-db` | `plugin_foo_my-db_`      | `mcp__plugin_foo_my_db__<tool>` (integrado), `mcp__plugin_foo_my-db__<tool>` (pi-mcp-adapter) |

### Ámbito (Scoping)

Puedes instalar mercados y complementos en el ámbito de usuario o en el ámbito del proyecto. El valor predeterminado es el ámbito de usuario.

El ámbito del proyecto hereda del ámbito de usuario. Así, puedes instalar un complemento desde un mercado de ámbito de usuario en el ámbito del proyecto.

También puedes instalar el mismo complemento en ambos ámbitos, el de usuario y el de proyecto. El complemento del ámbito de usuario tiene prioridad.

### Complementos parcialmente disponibles

Los complementos pueden contener componentes no compatibles: un hook que no se puede mapear, un servidor LSP, un tema, un estilo de respuesta, un servidor MCP que la implementación de MCP que ejecuta Pi no puede ejecutar (pi-mcp-adapter o el MCP integrado de Pi) o un paquete MCP. Para instalar o actualizar parcialmente estos complementos, pasa la opción `--partial`. Esta extensión instala los componentes compatibles e ignora los incompatibles.

Un complemento sin ningún componente compatible no está disponible.

Lista los complementos parcialmente disponibles.

```text
/claude:plugin list --partial
```

Instala un complemento parcialmente disponible. Coloca `--partial` primero para habilitar el autocompletado de argumentos para complementos parcialmente disponibles. Sin esa opción, el autocompletado los excluye.

```text
/claude:plugin install --partial hookify@claude-plugins-official
```

## Archivos de configuración de complementos

Esta extensión registra los mercados, los complementos y sus opciones en archivos de configuración de estado deseado. Cada archivo indica qué mercados y complementos quieres instalar y configurar. Los comandos `marketplace add` e `install`, entre otros, actualizan la configuración. También puedes editarla a mano. Los ámbitos de usuario y de proyecto tienen cada uno su propia configuración:

| Ámbito    | Ruta del archivo                  |
| --------- | --------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.json` |
| `project` | `<cwd>/.pi/claude-plugins.json`   |

Por ejemplo, en el ámbito de usuario:

```json
{
  "schemaVersion": 1,
  "marketplaces": {
    "claude-plugins-official": {
      "source": "anthropics/claude-plugins-official",
      "autoupdate": true
    },
    "context7-marketplace": {
      "source": "upstash/context7"
    }
  },
  "plugins": {
    "feature-dev@claude-plugins-official": {},
    "grafana-mcp@claude-plugins-official": {},
    "context7@context7-marketplace": {}
  },
  "pluginConfigs": {
    "grafana-mcp@github.com/anthropics/claude-plugins-official": {
      "marketplace": "claude-plugins-official",
      "options": {
        "grafana_url": "https://grafana.example.com"
      }
    }
  }
}
```

Puedes confirmar (`commit`) la configuración del proyecto en el control de versiones. Así, puedes instalar un conjunto estándar de complementos en una copia de trabajo nueva del proyecto.

Para ver los cambios que necesitan tus configuraciones, ejecuta `/claude:plugin pending`. Para aplicarlos, ejecuta `/claude:plugin apply`. Después ejecuta `/reload` para que Pi cargue el resultado.

```text
/claude:plugin pending
/claude:plugin apply
/reload
```

### Aplicación automática

De forma predeterminada, al iniciar una sesión o ejecutar `/reload`, Pi no instala ni elimina complementos en función de los archivos de configuración. Para aplicar la configuración automáticamente, activa `autoapply`.

```text
/claude:plugin autoapply on
```

Para activarla solo en un proyecto, agrega `--scope project`:

```text
/claude:plugin autoapply on --scope project
```

El comando fija esta clave en la configuración:

```json
{
  "autoapply": true,
  ...
}
```

Ejecuta `/claude:plugin autoapply` sin valor para ver qué ajuste se aplica y de qué archivo procede. El valor predeterminado es `off`. Si solo cambias el ajuste, los complementos siguen como están hasta la próxima sesión o hasta que ejecutes `/reload`.

Usa `inherit` para volver a usar el valor de la siguiente capa. Por ejemplo, si el proyecto tiene la aplicación automática en `on` y tú la cambiaste a `off` en tu copia local, puedes restablecer el ajuste del proyecto con:

```text
/claude:plugin autoapply inherit --scope project --local
```

### Ámbitos y capas

Cada ámbito tiene dos capas. La capa base es `claude-plugins.json`. La capa local es `claude-plugins.local.json`, en el mismo directorio:

| Ámbito    | Ruta del archivo                        |
| --------- | --------------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.local.json` |
| `project` | `<cwd>/.pi/claude-plugins.local.json`   |

Pi combina la configuración base y la local en cada ámbito. Si ambos archivos declaran el mismo mercado, Pi usa solo la entrada local. Si esa entrada omite `autoupdate`, se aplica el valor predeterminado del mercado. Para los complementos, cada ajuste local tiene prioridad sobre el ajuste correspondiente de la configuración base.

De forma predeterminada, `marketplace add` e `install` escriben en el archivo base del ámbito de usuario. Para escribir en el ámbito del proyecto, agrega `--scope project`. Para escribir en el archivo local, agrega `--local`.

```text
/claude:plugin marketplace add upstash/context7 --local
/claude:plugin install context7@context7-marketplace --local
```

Los comandos `pending` y `apply` actúan sobre los dos ámbitos. Para limitarlos a un ámbito, agrega `--scope user` o `--scope project`.

Para `enable`, `disable`, `uninstall` y `marketplace remove`, Pi usa el registro del proyecto si existe. En caso contrario, usa el del usuario. Para elegir la copia del usuario, agrega `--scope user`. Usa `--local` para cambiar la declaración local.

Pi usa el primer archivo que define `autoapply`. Busca la clave en la capa local del proyecto, la base del proyecto, la local del usuario y la base del usuario, en ese orden. Pi ignora ambos ajustes del proyecto hasta que confíes en él. Aun así puedes guardar un ajuste del proyecto. Si un archivo no es válido, Pi lo identifica y omite los cambios automáticos. Corrige el archivo antes de volver a intentarlo.

### Control de versiones

En un proyecto, confirma (`commit`) la configuración base, `.pi/claude-plugins.json`. Así, cada colaborador recibe los mismos cambios pendientes e instala los mismos mercados y complementos con `/claude:plugin apply`. Pon tus propios cambios en la configuración local y mantenla fuera del control de versiones. Agrega esta línea al `.gitignore` del proyecto:

```text
.pi/claude-plugins.local.json
```

### Activación de complementos

La entrada de un complemento puede desactivarlo. El complemento sigue instalado, pero sus componentes no están disponibles en Pi:

```json
{
  ...
  "plugins": {
    "context7@context7-marketplace": { "enabled": false }
  }
}
```

Los comandos `disable` y `enable` cambian un complemento y escriben su clave `enabled` en la configuración.

```text
/claude:plugin disable context7@context7-marketplace
/claude:plugin enable context7@context7-marketplace
```

Para ocultar un complemento del usuario solo en un proyecto de confianza, usa `disable --scope project`. Para quitar esa excepción, usa `enable --scope project`. Recarga Pi después de cada cambio. Otras extensiones aún pueden leer los agentes, los flujos de trabajo y las entradas MCP de los archivos del usuario.

Para más información, consulta [Activación de complementos](docs/plugin-enablement.md).

## Opciones de los complementos

Un complemento puede pedir la dirección de un servidor, un token de API u otras opciones. En la terminal, ejecuta `/claude:plugin configure` o su alias `/claude:plugin config` para ver los complementos instalados por mercado. Selecciona uno con las flechas arriba y abajo y pulsa Enter. También puedes elegir `Configure options` en los detalles del complemento, aunque esté deshabilitado. Para abrir el formulario directamente, indica el nombre del complemento y el del mercado.

```text
/claude:plugin install grafana-mcp@claude-plugins-official
/claude:plugin configure grafana-mcp@claude-plugins-official
```

Al instalar un solo complemento en la terminal, Pi comprueba sus valores guardados y predeterminados. Si aún falta un valor obligatorio, se abre el formulario. Esto se aplica tanto al comando escrito como a **Install** en la página del complemento. Si no hay opciones obligatorias, la instalación termina sin abrir el formulario. Puedes editarlas después con `configure`.

También puedes pasar pares `<key>=<value>` a `configure` para guardar sin abrir el formulario. Evita escribir secretos en los comandos. El historial de entrada de Pi puede mostrar la línea completa.

```text
/claude:plugin configure grafana-mcp@claude-plugins-official grafana_url=https://grafana.example.com
```

Para establecer opciones durante la instalación, usa `--config` una vez por cada opción.

```text
/claude:plugin install grafana-mcp@claude-plugins-official --config grafana_url=https://grafana.example.com
```

Después de guardar cambios en un complemento habilitado, ejecuta `/reload` para que surtan efecto.

Si el mismo complemento aparece dos veces, elige el ámbito que quieras. Si las dos copias proceden del mismo origen, comparten valores. Si proceden de orígenes distintos, cada una conserva sus propios valores. Pi los guarda en el ámbito de usuario, incluso para los complementos del proyecto. Consulta [Opciones de los complementos](docs/env-vars.md#plugin-options).

| Opción      | Ruta del archivo                          |
| ----------- | ----------------------------------------- |
| No sensible | `~/.pi/agent/claude-plugins.json`         |
| Sensible    | `~/.pi/agent/claude-plugins.secrets.json` |

> [!WARNING]
> No agregues `claude-plugins.secrets.json` a un repositorio, ni lo compartas ni lo sincronices. Contiene tus secretos como texto sin cifrar. Cualquier programa que se ejecute con tu usuario puede leerlo.

## Contribuir

Consulta [CONTRIBUTING](CONTRIBUTING.md) y [CODE_OF_CONDUCT](CODE_OF_CONDUCT.md).

## Descargo de responsabilidad sobre IA

El autor desarrolló este proyecto con prácticas de ingeniería de agentes de IA. Utiliza el sistema de desarrollo basado en especificaciones [Open GSD](https://www.opengsd.net/).

El autor `vibe-coded` (programó intuitivamente) un prototipo hasta que estuvo funcionalmente completo para un primer lanzamiento, luego extrajo y revisó un PRD a partir de la implementación.

El PRD luego guió a GSD a través de las fases de discusión, planificación e implementación de una nueva implementación.

## Licencia

La Licencia MIT cubre este proyecto. Para más detalles, lee el archivo [COPYING](COPYING).

Derechos de autor 2026-2027 [Alessandro Colomba](https://github.com/acolomba)

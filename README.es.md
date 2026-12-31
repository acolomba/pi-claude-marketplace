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
  <img src="https://media.githubusercontent.com/media/acolomba/pi-claude-marketplace/refs/heads/main/demos/bootstrap.gif" alt="Bootstrap demo" width="720">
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

En la terminal de Pi, ejecuta `/claude:plugin` para [abrir el explorador](#plugin-browse). Añade un origen en **Marketplaces**, elige un complemento en **Browse** y selecciona **Install**. También puedes escribir los comandos que siguen.

Inicializa (bootstrap) el mercado oficial de complementos de Claude (`anthropics/claude-plugins-official`):

```text
/claude:plugin bootstrap
```

Lista los complementos disponibles para instalar:

```text
/claude:plugin list --available
```

Busca un complemento:

```text
/claude:plugin search feature
```

Instala un complemento:

```text
/claude:plugin install feature-dev@claude-plugins-official
```

Agrega otro mercado:

```text
/claude:plugin marketplace add upstash/context7
```

Lista sus complementos:

```text
/claude:plugin list context7-marketplace --available
```

Instala otro complemento:

```text
/claude:plugin install context7@context7-marketplace
```

Recarga para que Pi cargue los complementos nuevos:

```text
/reload
```

Ejecuta un complemento:

```text
/feature-dev:feature-dev Create a hello world program in TypeScript
```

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

Los complementos pueden contener componentes no compatibles: un hook que no se puede mapear, un servidor LSP, un tema, un servidor MCP que la implementación de MCP que ejecuta Pi no puede ejecutar (pi-mcp-adapter o el MCP integrado de Pi) o un paquete MCP. Para instalar o actualizar parcialmente estos complementos, pasa la opción `--partial`. Esta extensión instala los componentes compatibles e ignora los incompatibles.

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

Ejecuta `/claude:plugin autoapply` sin valor para ver qué ajuste se aplica y de qué archivo procede. El valor predeterminado es **Off**. Si solo cambias el ajuste, los complementos siguen como están hasta la próxima sesión o hasta que ejecutes `/reload`.

Por ejemplo, para desactivar la aplicación automática en tu copia del proyecto, usa `off` en la capa local del proyecto. Esto escribe `false`, que tiene prioridad sobre `on` en un archivo menos específico. Ejecuta el segundo comando para quitar ese ajuste local.

```text
/claude:plugin autoapply off --scope project --local
/claude:plugin autoapply inherit --scope project --local
```

`inherit` elimina solo la clave `autoapply` del archivo elegido. Si falta la clave, Pi no modifica el archivo. Si falta el archivo, Pi no lo crea.

### Ámbitos y capas

Cada ámbito tiene dos capas. La capa base es `claude-plugins.json`. La capa local es `claude-plugins.local.json`, en el mismo directorio:

| Ámbito    | Ruta del archivo                        |
| --------- | --------------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.local.json` |
| `project` | `<cwd>/.pi/claude-plugins.local.json`   |

Pi combina la configuración base y la local en cada ámbito. Para los mercados y complementos, los ajustes locales tienen prioridad sobre los ajustes correspondientes de la configuración base.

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

Para más información, consulta [Activación de complementos](docs/plugin-enablement.md).

## Opciones de los complementos

Un complemento puede pedir la dirección de un servidor, un token de API u otras opciones. En la terminal, ejecuta `/claude:plugin configure` para ver los complementos instalados por mercado. Selecciona uno con las flechas arriba y abajo y pulsa Enter. También puedes elegir `Configure options` en los detalles del complemento, aunque esté deshabilitado. Para abrir el formulario directamente, indica el nombre del complemento y el del mercado.

```text
/claude:plugin install grafana-mcp@claude-plugins-official
/claude:plugin configure grafana-mcp@claude-plugins-official
```

El navegador muestra `{requires config}` si una opción obligatoria no tiene un valor asignado ni predeterminado, incluso si el complemento está desactivado. Si además hay un valor guardado que no es válido, verás `{invalid options, requires config}`. Si Pi no puede leer las opciones, muestra `{unreadable}` en su lugar.

Al instalar un solo complemento en la terminal, Pi comprueba sus valores guardados y predeterminados. Si aún falta un valor obligatorio, se abre el formulario. Esto se aplica tanto al comando escrito como a **Install** en la página del complemento. Si no hay opciones obligatorias, la instalación termina sin abrir el formulario. Puedes editarlas después con `configure`.

Si ejecutas `enable` o eliges `Enable plugin`, el formulario se abre si queda alguna opción sin asignar, aunque tenga un valor predeterminado. Cuando el formulario se abre automáticamente, solo muestra las opciones sin asignar.

Pi omite el formulario al instalar complementos marcados o dependencias, al actualizar o reinstalar y al ejecutar `apply`. También lo omite si pulsas la barra espaciadora en **Installed**. En los modos print, JSON y RPC, Pi nunca pide valores de forma interactiva.

Cada opción indica si es obligatoria (`required`) u opcional (`optional`) y si tiene un valor asignado (`set`) o no (`unset`). Si un valor guardado no es válido (`{invalid}`), el formulario explica el motivo. Usa las flechas arriba y abajo para cambiar de campo. Donde veas flechas, usa las teclas izquierda y derecha para elegir un valor. Enter avanza al campo siguiente y guarda los cambios en el último campo o en `Save`. Si `Save` muestra un error, vuelve al campo indicado y corrígelo. Escape descarta los cambios. El complemento sigue instalado o habilitado.

Para introducir un secreto, asegúrate de que el campo indique `sensitive`. El formulario oculta el valor guardado y enmascara lo que escribes. Deja el campo en blanco para conservar el secreto. Pi solo guarda los campos que cambias.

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

## Referencia de comandos

Esta extensión replica el comando `/plugin` de Claude Code. Usa `/claude:plugin` en Pi para operaciones de mercado y complementos. Después de instalar, desinstalar, actualizar o reinstalar complementos, recarga Pi. Así, Pi detecta los recursos modificados. En la terminal de Pi, ejecuta `/reload`. Por RPC, que no tiene `/reload`, ejecuta `/claude:plugin reload`. Una ejecución de una sola vez, como `pi -p`, no necesita recarga, porque la siguiente ejecución carga el cambio. Si editas una configuración a mano, ejecuta `/claude:plugin apply` antes de recargar.

Para ver un resumen, ejecuta `/claude:plugin help`. Usa `/claude:plugin help search` para consultar las opciones de búsqueda y `/claude:plugin help marketplace` o `/claude:plugin marketplace help` para ver los comandos de los mercados. Puedes abreviar `marketplace` como `market` y `list` como `ls`.

`list`, `info`, `search`, `fetch`, `marketplace list` y `marketplace info` abarcan ambos ámbitos. Para limitarlos a uno, agrega `--scope user` o `--scope project`.

### Mercado

#### marketplace add

Agrega un mercado desde la abreviatura de repositorio de GitHub `owner/repo`.

```text
/claude:plugin marketplace add upstash/context7
```

> [!NOTE]
> Un repositorio privado necesita autenticación de Git en tu máquina. Para más información, consulta [Autenticación de Git](docs/git-authentication.md).

Agrega el mismo mercado desde una URL de GitHub.

```text
/claude:plugin marketplace add https://github.com/upstash/context7
```

Fija un mercado de GitHub a una rama, etiqueta o confirmación con un sufijo `#ref`.

```text
/claude:plugin marketplace add https://github.com/upstash/context7#master
```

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
/claude:plugin marketplace add upstash/context7 --scope project
```

#### marketplace list

Lista los mercados configurados.

```text
/claude:plugin marketplace list
/claude:plugin marketplace ls
```

#### marketplace info

Muestra detalles de un mercado.

```text
/claude:plugin marketplace info context7-marketplace
/claude:plugin marketplace info context7-marketplace --scope user
```

#### marketplace update

Actualiza un mercado. Si existe en ambos ámbitos, Pi usa la copia del proyecto salvo que agregues `--scope user`. Omite el nombre para actualizar todos los mercados de ambos ámbitos o agrega `--scope project` o `--scope user` para limitar la actualización.

```text
/claude:plugin marketplace update context7-marketplace
/claude:plugin marketplace update
```

#### marketplace remove

Elimina un mercado y desinstala sus complementos. Una dependencia que otro complemento todavía necesita sigue instalada.

```text
/claude:plugin marketplace remove context7-marketplace
/claude:plugin marketplace rm context7-marketplace
```

#### marketplace autoupdate

`autoupdate` es un ajuste de cada mercado. Controla lo que pasa cuando el mercado se actualiza:

- Si `autoupdate` está activado, la extensión actualiza el mercado y sus complementos instalados en segundo plano. La actualización empieza después del primer mensaje de una sesión `tui`, con un retraso aleatorio de hasta diez minutos. Un `marketplace update` manual también actualiza los complementos instalados del mercado.
- La actualización en segundo plano cambia los mercados del ámbito del proyecto solo cuando Pi confía en el proyecto.
- Si `autoupdate` está desactivado, `marketplace update` solo actualiza la lista de complementos del mercado.

Activa o desactiva `autoupdate` para un mercado. Omite el nombre para cambiar todos los mercados. Usa `--scope user` o `--scope project` para limitar el cambio a un ámbito y `--local` para cambiar el ajuste local.

```text
/claude:plugin marketplace autoupdate context7-marketplace
/claude:plugin marketplace noautoupdate context7-marketplace
```

Si un mercado no tiene ajuste de `autoupdate`, `autoupdate` está desactivado. Los mercados oficiales de Claude son la excepción, como en Claude Code. Un mercado oficial es uno cuyo nombre Claude Code reserva para Anthropic, como `claude-plugins-official`. `autoupdate` está activado de forma predeterminada para estos mercados, excepto para `knowledge-work-plugins` y `first-party-plugins`.

### Complemento

#### plugin browse

Abre el explorador en la terminal de Pi con cualquiera de estos comandos.

```text
/claude:plugin browse
/claude:plugin
```

Usa las flechas izquierda y derecha para cambiar entre **Browse** (explorar), **Installed** (instalados), **Marketplaces** (mercados), **Pending** (pendientes), **Messages** (mensajes) y **Settings** (ajustes). Desplázate con las flechas arriba y abajo. Pulsa Intro para abrir la fila seleccionada. Si no tienes mercados, **Bootstrap** añade el mercado oficial de Claude Code. Para añadir el tuyo, elige **Add marketplace**.

Para ver los atajos y los estados de los complementos, abre **Settings** y elige **Help**, o pulsa `?` cuando aparezca en el pie de la pantalla. En una búsqueda, en **Source** o en un campo de texto de **Configure options**, `?` se escribe como texto. Selecciona un comando en **Help** y pulsa Intro para consultar sus opciones sin ejecutarlo. Pulsa Esc una vez para volver a la lista de comandos y otra vez para volver a la misma acción en la pantalla anterior.

En **Settings**, elige [**Import**](#import) para importar tu configuración de Claude Code o [**Reset**](#restablecer) para revisar un restablecimiento.

Para buscar en una lista, empieza a escribir. Un complemento debe coincidir con todas las palabras, y las comillas convierten varias palabras en una sola frase. La mejor coincidencia aparece primero. Pulsa `/` para empezar de nuevo con una búsqueda vacía. En una lista con una búsqueda, Esc borra primero la búsqueda.

Al editar una búsqueda o el campo **Source**, Ctrl+A lleva el cursor al principio de la línea. Para abrir **Actions** desde una búsqueda en **Installed** o **Marketplaces**, pulsa la flecha abajo y luego Ctrl+A. También puedes hacer clic en **Actions**.

Pulsa Ctrl+S para cambiar el ámbito (**Scope**) de una lista: todos los ámbitos, el proyecto o el usuario. Al principio, **Browse** no muestra los complementos instalados ni los no disponibles. Para elegir los estados y los mercados que muestra, pulsa Ctrl+F para abrir los filtros (**Filters**) y marca o desmarca una casilla con la barra espaciadora. Cada pestaña conserva su propia búsqueda y su propio ámbito hasta que cierres el explorador.

Re Pág y Av Pág recorren una lista o un texto largos. Si Pi se ejecuta en modo de pantalla completa, también puedes usar el ratón. Haz clic en una fila para seleccionarla, vuelve a hacer clic para abrirla y gira la rueda o arrastra la barra de desplazamiento para desplazarte.

El explorador muestra un complemento de un repositorio git como `remote` hasta que lo obtienes. Abre el complemento y elige **Fetch** para ver qué contiene. **Install** obtiene primero el complemento. Si contiene una parte que Pi no admite, el explorador te pregunta antes de instalar el resto. **Fetch plugins**, en la página de un mercado, obtiene todos sus complementos. Si has instalado algún complemento, también puedes pulsar Ctrl+A en **Installed** y obtener los complementos de todo un ámbito. Puedes usar el explorador mientras se obtienen, y Ctrl+X cancela la operación. Los complementos que ya se obtuvieron se conservan.

**Messages** conserva el resultado de cada operación hasta que Pi se recarga y muestra el comando que hace lo mismo. Si una operación falló y un nuevo intento puede ayudar, su mensaje ofrece **Retry**. Pulsa Ctrl+L para borrar la lista. Antes, el explorador te pide que lo confirmes.

Abre **Pending** para comparar tu configuración con los complementos y mercados instalados. Ctrl+S alterna entre todos los ámbitos, **Project** y **User**. La lista es de solo lectura. Las marcas de **Browse** no influyen aquí. Si Pi no puede leer un archivo o tiene que mantener la versión actual de un complemento, la lista explica el motivo.

Si hay cambios que aplicar, al abrir la pestaña verás **Apply** seleccionado encima de la lista. Lee el plan completo. Vuelve a **Apply** y pulsa Intro para ejecutar todos los cambios de los ámbitos indicados. Si el plan cambia y Pi pide otra revisión, lee la nueva lista antes de volver a pulsar Intro. **Apply** actualiza la lista. Si Pi te pide que actives los cambios, elige **Reload now** o pulsa Ctrl+R. Si un complemento sigue indicando `requires config`, abre **Configure options** en su página.

Si cierras el explorador mientras se ejecuta **Apply**, el trabajo continúa. Abre **Messages** para ver el resultado. Si falla un ámbito, **Retry** te devuelve a **Pending** para revisar lo que queda por hacer. Si Pi no puede actualizar la lista, corrige el problema indicado y vuelve a abrir el explorador.

Para cambiar el ajuste de aplicación automática, abre **Settings** y elige **Autoapply**. Con las flechas, selecciona la fila **User** o **Project** y la columna **Base** o **Local**. Pulsa la barra espaciadora o Intro para alternar entre **Inherit**, **On** y **Off**. También puedes hacer clic en la celda. Cada cambio se guarda al instante. Consulta **Effective** debajo de las celdas para ver qué ajuste prevalece. Esc vuelve a **Settings**.

Los complementos pueden ejecutar código en tu equipo. Instala solo complementos de confianza. Abre un complemento y elige **Install** para ver la versión que se ofrece, qué contiene el complemento y qué deja fuera Pi. Re Pág y Av Pág desplazan este texto.

Usa las flechas izquierda y derecha en **Scope** (ámbito) o **Configuration** (configuración) para cambiar dónde instalas el complemento. Si puedes elegir, las opciones predeterminadas son **User** y **Base**. **Project** se aplica al repositorio actual y **User** a todos los proyectos. **Base** escribe en `claude-plugins.json` y **Local** en `claude-plugins.local.json`. Si cambias el ámbito, vuelve a revisar los datos del complemento. Selecciona **Install** y pulsa Intro para confirmar.

Si la próxima ejecución de `/claude:plugin apply` va a desactivar un complemento, **Install anyway?** indica el complemento, el ámbito y la configuración. Si **Local** define `enabled`, su valor prevalece. En caso contrario, decide **Base**. Para que el complemento siga activo, cancela y cambia ese valor antes de instalarlo. Si continúas, el complemento se instala activo, pero el valor no cambia.

Si Pi no puede ejecutar una parte de un complemento, el formulario indica qué se omite. Marca **Partial** con la barra espaciadora para instalar el resto. Si falta el valor de una [opción obligatoria](#opciones-de-los-complementos), no hace falta marcar **Partial**. Al instalar desde la página de un complemento, Pi solo abre el formulario si a una opción obligatoria le faltan el valor guardado y el predeterminado.

Para instalar varios complementos, márcalos en **Browse** con la barra espaciadora y pulsa `i`. El pie de la pantalla cuenta incluso los que oculta un filtro o una búsqueda. Abre **Selected plugins** para revisarlos. Intro abre la página del complemento. La barra espaciadora desmarca el complemento y la casilla **Partial**. Si desmarcas el último, el formulario se cierra.

El explorador instala los complementos uno por uno. Ctrl+X deja que termine el actual y omite los demás. Si la instalación falla o no llega a empezar, el complemento sigue marcado mientras se pueda instalar. **Messages** explica los motivos y **Retry** vuelve a intentar instalar esos complementos.

Si instalas una dependencia por nombre, incluso con **Retry**, Pi la conserva cuando eliminas las dependencias sin usar. Si está activa, conserva la versión instalada. Si está desactivada, Pi recupera el commit de git registrado cuando lo hay. Para una carpeta local usa la versión que encuentra en ella.

En **Installed**, comprueba el ámbito antes de pulsar la barra espaciadora para activar o desactivar un complemento. Si **Local** y **Base** no coinciden, la barra espaciadora cambia **Local**. La página del complemento indica `Local overrides Base`. Los agentes conservan los modelos que declaran cuando desactivas y vuelves a activar el complemento. **Info** enumera los complementos instalados que necesitan este.

**Update now** actualiza primero el mercado. **Reinstall** usa el catálogo que ya tienes, que puede incluir una versión más reciente. Para un solo complemento, ambas acciones vuelven a pedirte confirmación si Pi tiene que omitir algo que ni el formulario ni **Info** mencionaron. Esta protección no se extiende a las dependencias. **Messages** avisa de las omisiones aunque la operación termine con éxito.

**Reinstall** borra los datos guardados salvo que marques **Keep data**. La casilla empieza desmarcada. Antes de que **Retry** repita una reinstalación que borra datos, el explorador vuelve a abrir el formulario. Revisa los complementos y elige si quieres conservar sus datos.

**Uninstall** borra el complemento y sus datos guardados, y también elimina las dependencias que ningún otro complemento necesita. Para conservar los datos, marca **Keep data**. Para conservar las dependencias, desmarca **Prune unused dependencies**. Antes de quitar nada, el explorador enumera todos los complementos que elimina e indica qué ocurre con los datos guardados. **Cancel** está seleccionado al principio. Si **Base** y **Local** declaran el complemento, **Uninstall** elimina solo la declaración que elijas, y el complemento se queda.

Para actualizar o reinstalar varios complementos, pulsa Ctrl+A en **Installed** o abre un mercado. Al marcar **Partial** en una actualización en grupo, aceptas todas las omisiones del grupo. Una reinstalación en grupo también acepta las omisiones. Si el explorador no puede actualizar un mercado, la operación se detiene ahí. **Messages** enumera los complementos que perdieron partes y aquellos cuya actualización o reinstalación no llegó a empezar. **Retry** repite solo lo que queda pendiente si el resultado permite identificarlo. Si Pi no dispone de resultados individuales, el mensaje avisa de que **Retry** puede repetir el comando completo.

Ctrl+A en **Installed** también ofrece **Prune unused dependencies**, que borra las dependencias sin usar y sus datos guardados. Marca **Dry run** para ver primero la lista. El explorador recuerda la lista de ese ámbito hasta que elimines las dependencias con éxito o recargues Pi. Si ahora cumple los requisitos una dependencia que no figura en la lista, Pi no borra nada. Repite **Dry run** e inicia una nueva eliminación. Sin una vista previa o con el comando escrito `prune`, Pi elimina todo lo que cumpla los requisitos en ese momento.

En **Marketplaces**, pulsa Ctrl+N para añadir una carpeta, un repositorio de GitHub (`owner/repo`) o una dirección. Si pulsas Intro en **Source**, lo añades con los ajustes que aparecen en pantalla. Para cambiarlos antes, pulsa la flecha abajo y usa las flechas izquierda y derecha en **Scope** y **Configuration**. Selecciona **Add marketplace** y pulsa Intro. Pegar el origen no envía el formulario. Si Pi lo rechaza, puedes corregirlo ahí mismo. Los mensajes ocultan las contraseñas y los tokens del origen. **Retry** puede seguir usando lo que escribiste hasta que recargues Pi.

Abre un mercado para explorar u obtener sus complementos, actualizar su catálogo, activar o desactivar la actualización automática o eliminarlo. Con la actualización automática activa, al actualizar un mercado también se actualizan sus complementos, aunque Pi omita partes de las nuevas versiones. El resultado indica qué partes se omitieron.

En **Marketplaces**, Ctrl+A permite actualizar mercados o cambiar la actualización automática por ámbito. Si un cambio en la actualización automática se interrumpe, **Retry** omite los ámbitos donde ya se completó. Revisa todas las declaraciones de la configuración original en cada ámbito pendiente y cambia solo las que aún lo necesitan.

**Remove marketplace** enumera los complementos que se eliminarán, los que se conservarán y los que aún los necesitan. **Cancel** aparece seleccionado al principio. La eliminación borra los datos guardados de los complementos que desinstala. Si eliminas el mercado por completo, también se borran los datos que conservaste con `--keep-data`. Aquí no hay opción **Keep data**. Si **Base** y **Local** declaran el mercado, elige qué declaración eliminar. La otra se conserva.

Si una dependencia mantiene el mercado en la lista tras eliminar su última declaración, abre su página para ver qué complemento la necesita. Incluso los complementos desactivados cuentan. Abre **Info** para ver una lista larga. Si Pi no puede leer las dependencias que necesita comprobar, la pregunta de eliminación solo ofrece **Cancel**.

Antes de ejecutar **Uninstall** o **Remove marketplace**, Pi vuelve a pedirte confirmación si otro complemento se va a eliminar o va a perder una dependencia. La próxima ejecución de `apply` desactiva los complementos cuyas dependencias no pueda recuperar. Si Pi no puede borrar datos guardados, **Messages** indica qué complementos se vieron afectados. Una eliminación o reinstalación puede dejar archivos aunque termine con éxito.

Esc vuelve a la pantalla anterior y cierra el explorador desde la pantalla principal. Ctrl+C te devuelve a Pi desde cualquier pantalla. El mensaje de progreso indica qué ocurrirá si cierras el explorador. Al cerrarlo, se cancela la obtención de complementos que inició ese explorador, incluso durante **Install**. El cierre puede detener un cambio pendiente antes de la primera escritura. Si instalas varios complementos, incluso con **Retry**, el actual termina y los demás quedan pendientes para otro intento.

Una vez que empieza la escritura, cerrar el explorador no detiene ni deshace el cambio. Vuelve a abrir **Messages** para ver el resultado. Espera a que aparezca antes de recargar o cerrar Pi. Una recarga detiene un **Retry** de varias actualizaciones o reinstalaciones después del complemento actual. Cerrar Pi puede interrumpir la operación antes.

Cuando tus cambios necesiten una recarga, pulsa Ctrl+R o elige **Reload now** en **Settings**. El explorador se cierra y Pi carga los cambios. Si Pi indica que la sesión está ocupada, espera a que quede inactiva e inténtalo de nuevo. Si Pi indica que la recarga falló, ejecuta `/reload`.

Para ver una lista en formato de texto, usa `/claude:plugin list`. También puedes instalar directamente con `/claude:plugin install <plugin>@<marketplace>`.

#### plugin list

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

#### plugin search

Busca complementos en todos los mercados configurados. Un complemento coincide cuando cada término está en su nombre, su nombre para mostrar, su descripción o el nombre de su mercado. Para buscar una frase, ponla entre comillas. Las mejores coincidencias aparecen primero.

```text
/claude:plugin search context7
/claude:plugin search "documentation lookup"
```

Igual que con `list`, filtra los resultados de la búsqueda por estado del complemento: instalado, disponible para instalación, parcialmente disponible (no todas las características son compatibles), remoto (un complemento en un repositorio remoto que aún no se ha obtenido) o no disponible para instalar. Usa `--limit` para mostrar otra cantidad de resultados y `--scope` para buscar en un solo ámbito.

```text
/claude:plugin search review --available
/claude:plugin search review --limit 5 --scope project
```

#### plugin info

Muestra los detalles de un complemento.

```text
/claude:plugin info context7@context7-marketplace
```

#### plugin install

Instala un complemento con el formato `<plugin>@<marketplace>`.

```text
/claude:plugin install context7@context7-marketplace
```

Para establecer [opciones](#opciones-de-los-complementos) durante la instalación, usa `--config` una vez por cada opción. Usa el formulario para los secretos.

```text
/claude:plugin install grafana-mcp@claude-plugins-official --config grafana_url=https://grafana.example.com
```

Instala en el ámbito del proyecto en lugar del ámbito de usuario.

```text
/claude:plugin install context7@context7-marketplace --scope project
```

Un complemento puede declarar otros complementos que necesita. La instalación también los agrega, en el mismo ámbito. Para más información, consulta [Resolución de dependencias](docs/dependency-resolution.md).

#### plugin configure

En la terminal, consulta las [opciones de los complementos](#opciones-de-los-complementos) por mercado o abre el formulario de un complemento. En los modos print, JSON y RPC, ambos comandos solicitan una lista de solo lectura.

```text
/claude:plugin configure
/claude:plugin configure grafana-mcp@claude-plugins-official
```

Pasa pares `<key>=<value>` para guardar sin abrir el formulario. Las opciones que omitas conservan sus valores guardados o predeterminados. Usa el formulario para los secretos.

```text
/claude:plugin configure grafana-mcp@claude-plugins-official grafana_url=https://grafana.example.com
```

#### plugin update

Actualiza un complemento instalado, todos los complementos instalados de un mercado, o todos los complementos instalados.

Con `update` y `reinstall`, el nombre de un complemento o `@<marketplace>` selecciona la copia del proyecto si existe y, en caso contrario, la del usuario. Sin un nombre, ambos comandos abarcan los dos ámbitos. Usa `--scope user` o `--scope project` para elegir uno. Para un solo complemento, `--local` selecciona la declaración local. Para un grupo, limita la operación a los complementos declarados en la capa local y sus dependencias. Ninguno de los comandos modifica las declaraciones.

```text
/claude:plugin update context7@context7-marketplace
/claude:plugin update @context7-marketplace
/claude:plugin update
```

> [!NOTE]
> Una definición de agente en un complemento puede nombrar un modelo, y entonces el agente se ejecuta con él. Una palabra de familia como `opus` significa el modelo más reciente de esa familia que ofrece el proveedor de la conversación. Si ese proveedor no tiene ninguno, otro proveedor para el que tienes una clave recibe el prompt del agente. Si la conversación ya se ejecuta con un modelo de esa familia, el agente usa ese mismo. Cuando el modelo no se puede ejecutar, el agente se ejecuta con el modelo de la sesión, con una advertencia. Un agente que inicia `/run`, un flujo de trabajo u otra extensión no recibe su propio modelo. La opción `--map-model` de `install` y `update` no tiene efecto. La sección [Modelo](docs/agents-compatibility.md#model) da los detalles. Una entrada `Agent` o `Task` en `tools` permite que un agente inicie cualquier subagente, aunque la entrada nombre tipos de agente, como en `Agent(helper)`. Para más información, consulta [Personalizar los agentes generados](docs/mcp-compatibility.md#customizing-generated-agents).

#### plugin reinstall

Reinstala un complemento instalado, todos los complementos instalados de un mercado, o todos los complementos instalados.

```text
/claude:plugin reinstall context7@context7-marketplace
/claude:plugin reinstall @context7-marketplace
/claude:plugin reinstall
```

Una reinstalación borra el directorio de datos del complemento. Para conservarlo, añade `--keep-data`:

```text
/claude:plugin reinstall context7@context7-marketplace --keep-data
```

Limita la reinstalación a un ámbito con `--scope user` o `--scope project`. La opción puede aparecer antes o después del objetivo:

```text
/claude:plugin reinstall --scope project
/claude:plugin reinstall @context7-marketplace --scope user
```

#### plugin uninstall

Desinstala un complemento.

```text
/claude:plugin uninstall context7@context7-marketplace
```

Conserva la carpeta de datos del complemento con `--keep-data`.

```text
/claude:plugin uninstall context7@context7-marketplace --keep-data
```

Elimina también las dependencias que ya no necesita ningún complemento restante con `--prune`.

```text
/claude:plugin uninstall context7@context7-marketplace --prune
```

Puedes desinstalar un complemento que otro complemento instalado necesita, y el siguiente `/claude:plugin apply` vuelve a instalar el complemento como dependencia. Si esa instalación falla, `apply` desactiva esos dependientes. Para más información, consulta [Resolución de dependencias](docs/dependency-resolution.md).

#### plugin prune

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

#### plugin reload

Recarga Pi con un comando: `/claude:plugin reload`. En la terminal de Pi, hace lo mismo que `/reload`. Por RPC, que no tiene `/reload`, es la forma de recargar. Una ejecución de una sola vez lo rechaza, porque su siguiente ejecución carga los cambios. Mientras Pi trabaja en un prompt, el comando lo rechaza y no recarga nada. Ejecútalo de nuevo cuando el prompt termine.

```text
/claude:plugin reload
```

#### Complementos remotos

Los mercados pueden declarar complementos remotos alojados en un repositorio Git diferente. Puedes listarlos con la opción `--remote`.

```text
/claude:plugin list --remote
```

Esta extensión obtiene los repositorios de complementos remotos solo cuando es necesario. Por eso, `/claude:plugin info` no resuelve los componentes de un complemento remoto que no está instalado. Para obtener el repositorio de un complemento, pasa la opción `--fetch`.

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

`Bootstrap` es una configuración en un solo paso. Agrega el mercado oficial de Anthropic, `claude-plugins-official`, en el ámbito de usuario. `autoupdate` está activado de forma predeterminada para este mercado. Si el mercado ya está agregado, `bootstrap` no cambia su ajuste de [`autoupdate`](#marketplace-autoupdate).

```text
/claude:plugin bootstrap
```

### Import

El comando `import` agrega los mercados y los complementos habilitados de tu configuración de Claude Code.

En **Settings**, abre **Import**. **All** conserva cada elemento en su ámbito original. Elige **Project** o **User** para importar solo ese ámbito. Pulsa Esc para volver sin cambiar nada. Al pulsar Intro sobre un ámbito, la importación empieza de inmediato.

```text
/claude:plugin import
```

Omitir `--scope` equivale a elegir **All**. Para importar un ámbito, usa uno de estos comandos.

```text
/claude:plugin import --scope user
/claude:plugin import --scope project
```

La importación omite los complementos que Pi no puede instalar debido a componentes no compatibles. Muestra una advertencia por cada uno.

Después de importar desde el explorador, abre **Messages** para ver qué encontró y agregó Pi en cada ámbito, qué omitió y qué no pudo importar. Si falló un ámbito, corrige el problema indicado. Cuando esté disponible, **Retry** vuelve a leer toda la configuración actual de Claude Code en el ámbito que falló. El otro ámbito conserva los cambios que se aplicaron correctamente. Pulsa Ctrl+R cuando Pi te pida que recargues.

### Restablecer

Reset elimina los archivos que la extensión generó para los ámbitos elegidos. Después, Pi vuelve a crear los mercados y complementos declarados en sus archivos de configuración. Reset conserva tus propios agentes, servidores MCP y flujos de trabajo. También conserva las opciones guardadas de los complementos y `data/_shared`. De forma predeterminada, elimina los demás datos de los complementos, incluso los de aquellos que ya eliminaste.

Para revisar los cambios antes de decidir, abre **Settings** y elige **Reset**.

1. Para conservar los datos de los complementos, ve a **Keep data** y pulsa la barra espaciadora. La casilla empieza desmarcada.
2. Elige **All**, **Project** o **User** y pulsa Intro. Si hay ámbitos con registros incompatibles, **All** selecciona solo esos ámbitos. En caso contrario, selecciona ambos.
3. Revisa los ámbitos, los datos que puedes perder y lo que Pi volverá a crear. **Cancel** aparece seleccionado al principio. Pulsa Intro para volver sin cambiar nada. Para continuar, pulsa la flecha derecha para seleccionar **Reset** y luego pulsa Intro.

Si la vista previa indica que Pi puede recuperar un archivo `claude-plugins.json` ausente a partir de los registros de instalación, solo lo hará cuando confirmes la operación. Si Pi excluye un ámbito porque no puede leer un archivo, aún puede modificar el otro ámbito. Cancela la operación y corrige el archivo indicado, por ejemplo, si `claude-plugins.local.json` no es válido. Si cambian los elementos afectados, vuelve a abrir **Reset** y revisa la nueva lista.

Abre **Messages** para ver qué ámbitos limpió Pi y cuáles volvió a crear. Una vez que corrijas el problema, **Retry** abre una nueva vista previa del trabajo pendiente con **Cancel** seleccionado. Si Pi limpió un ámbito pero no pudo volver a crearlo, corrige la causa y ejecuta el comando `apply` que aparece en el mensaje. Recarga Pi para activar los complementos que volvió a instalar.

Si Pi se niega a abrir el explorador porque un registro de instalación es incompatible, sigue las instrucciones del aviso de inicio. Mueve `state.json` a otra carpeta solo si el mensaje te lo pide. Conserva esa copia.

El comando escrito `/claude:plugin reset` se ejecuta de inmediato sin pedir confirmación. Sin `--scope`, selecciona los mismos ámbitos que **All**. Agrega `--keep-data` para conservar los datos de los complementos. Si el aviso menciona solo el proyecto, ejecuta los comandos siguientes. Para el ámbito de usuario, sustituye `--scope project` por `--scope user`. Si necesitas restablecer ambos ámbitos, omite `--scope project`.

```text
/claude:plugin reset --scope project --keep-data
/reload
/claude:plugin browse
```

Abre **Installed** para ver los complementos reinstalados y sus ámbitos.

## Contribuir

Consulta [CONTRIBUTING](CONTRIBUTING.md) y [CODE_OF_CONDUCT](CODE_OF_CONDUCT.md).

## Descargo de responsabilidad sobre IA

El autor desarrolló este proyecto con prácticas de ingeniería de agentes de IA. Utiliza el sistema de desarrollo basado en especificaciones [Open GSD](https://www.opengsd.net/).

El autor `vibe-coded` (programó intuitivamente) un prototipo hasta que estuvo funcionalmente completo para un primer lanzamiento, luego extrajo y revisó un PRD a partir de la implementación.

El PRD luego guió a GSD a través de las fases de discusión, planificación e implementación de una nueva implementación.

## Licencia

La Licencia MIT cubre este proyecto. Para más detalles, lee el archivo [COPYING](COPYING).

Derechos de autor 2026 [Alessandro Colomba](https://github.com/acolomba)

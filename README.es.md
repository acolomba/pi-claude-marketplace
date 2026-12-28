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

Los complementos que contienen componentes compatibles y no compatibles pueden instalarse parcialmente. Un complemento instalado parcialmente puede no funcionar según lo previsto.

El comando `/claude:plugin` gestiona los mercados y complementos de Claude, como `/plugin` de Claude Code. Las configuraciones de estado deseado, `claude-plugins.json` y `claude-plugins.local.json`, hacen que las instalaciones de complementos sean automáticas y repetibles. Puedes compartir estas configuraciones entre máquinas o miembros del equipo. Las configuraciones del usuario también pueden contener valores de [opciones de los complementos](#opciones-de-los-complementos), a veces un token, así que revísalas antes de compartirlas.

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

El modelo ve cada herramienta de un servidor MCP de un complemento como `mcp__plugin_<plugin>_<server>__<tool>`. Ese es el nombre que Claude Code da a la herramienta. El nombre del servidor depende de la implementación de MCP que ejecuta Pi:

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

Hay una excepción. Con pi-mcp-adapter, un servidor que usa un secreto en su comando, sus argumentos o su dirección tiene otros nombres de herramientas en Pi. Para más información, consulta [Servidores que usan un secreto](docs/mcp-compatibility.md#servers-that-use-a-secret).

Los hooks de los complementos ven la parte del servidor en el nombre de una herramienta tal como la escribe Claude Code. Para más información, consulta [Nombres de servidores y herramientas](docs/mcp-compatibility.md#server-and-tool-names), [Longitud de los nombres](docs/mcp-compatibility.md#name-length) y [Mapeo de nombres de herramientas](docs/hooks-compatibility.md#tool-name-mapping).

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

Esta extensión registra los mercados y complementos en archivos de configuración de estado deseado. Un archivo de configuración lista los mercados y complementos que quieres tener instalados. Comandos como `marketplace add` e `install` actualizan la configuración, y también puedes editarla a mano. Cada ámbito, de usuario y de proyecto, tiene su propia configuración, y la del ámbito de usuario también contiene los valores que guardas para las [opciones de los complementos](#opciones-de-los-complementos):

| Ámbito    | Ruta del archivo                  |
| --------- | --------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.json` |
| `project` | `<cwd>/.pi/claude-plugins.json`   |

Por ejemplo:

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
    "context7@context7-marketplace": {}
  }
}
```

Puedes confirmar (`commit`) la configuración del proyecto en el control de versiones. Así, puedes instalar un conjunto estándar de complementos en una copia de trabajo nueva del proyecto.

Una carga es el inicio de una sesión o un `/reload`. De forma predeterminada, una carga no instala ni elimina nada.

Para ver los cambios que necesitan tus configuraciones, ejecuta `/claude:plugin pending`. Para aplicarlos, ejecuta `/claude:plugin apply`. Después ejecuta `/reload` para que Pi cargue el resultado.

```text
/claude:plugin pending
/claude:plugin apply
/reload
```

### Aplicación automática

Para aplicar las configuraciones en cada carga, activa `autoapply`:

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

Para ver el valor en vigor, ejecuta `/claude:plugin autoapply` sin valor. Un valor nuevo entra en vigor en la carga siguiente.

### Ámbitos y capas

Cada ámbito tiene dos capas. La capa base es `claude-plugins.json`. La capa local es `claude-plugins.local.json`, en el mismo directorio:

| Ámbito    | Ruta del archivo                        |
| --------- | --------------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.local.json` |
| `project` | `<cwd>/.pi/claude-plugins.local.json`   |

El estado deseado de un ámbito es la combinación de sus dos configuraciones. Un valor de la configuración local anula el mismo valor de la configuración base. Los valores de opciones son la excepción: de estas configuraciones, solo la configuración base del ámbito de usuario puede darlos.

De forma predeterminada, los comandos escriben la configuración base del ámbito de usuario. Para escribir en el ámbito del proyecto, agrega `--scope project`. Para escribir en la configuración local, agrega `--local`:

```text
/claude:plugin marketplace add upstash/context7 --local
/claude:plugin install context7@context7-marketplace --local
```

Los comandos `pending` y `apply` actúan sobre los dos ámbitos. Para limitarlos a un ámbito, agrega `--scope user` o `--scope project`.

Cualquiera de las cuatro configuraciones puede fijar `autoapply`. Gana la configuración más específica que la fija. El orden es: local del proyecto, base del proyecto, local del usuario, base del usuario. Para fijar la clave en una configuración local, agrega `--local` al comando `autoapply`. Si una configuración no es válida, la carga no aplica nada e informa de esa configuración.

### Control de versiones

En un proyecto, confirma (`commit`) la configuración base, `.pi/claude-plugins.json`. Así, cada colaborador recibe los mismos cambios pendientes e instala los mismos mercados y complementos con `/claude:plugin apply`. Pon tus propios cambios en la configuración local y mantenla fuera del control de versiones. Agrega esta línea al `.gitignore` del proyecto:

```text
.pi/claude-plugins.local.json
```

Los valores de opciones en la configuración de un proyecto no tienen efecto, así que cada colaborador guarda los suyos. Los archivos generados en `.pi/agents/` pueden contener valores de opciones como texto. Para más información, consulta [Valores en un proyecto compartido](docs/agents-compatibility.md#values-in-a-shared-project).

Si guardas las configuraciones del ámbito de usuario en un repositorio, deja fuera `claude-plugins.secrets.json`. La configuración base, `claude-plugins.json`, contiene tus demás valores de opciones como texto, a veces un token. Los archivos generados en `~/.pi/agent/agents/` pueden repetir estos valores. Revisa estos archivos antes de agregarlos al repositorio.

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

Un complemento puede declarar opciones, como la dirección de un servidor o una clave de API. Puedes guardar los valores mientras instalas el complemento, con un `--config` por cada opción:

```text
/claude:plugin install my-plugin@my-marketplace --config mode=fast --config limit=5
```

Para un complemento instalado, usa `configure`:

```text
/claude:plugin configure my-plugin@my-marketplace mode=fast limit=5
```

El complemento recibe los valores guardados con el siguiente `/reload`.

Para ver las opciones de un complemento y cuáles tienen un valor, omite los valores:

```text
/claude:plugin configure my-plugin@my-marketplace
```

Claude Code abre un formulario para las opciones. Esta extensión no lo hace, así que usa estos comandos.

Los valores se guardan en el ámbito de usuario, también para un complemento del ámbito del proyecto:

| Valores                  | Ruta del archivo                          |
| ------------------------ | ----------------------------------------- |
| Secretos                 | `~/.pi/agent/claude-plugins.secrets.json` |
| Todas las demás opciones | `~/.pi/agent/claude-plugins.json`         |

El complemento decide qué opciones son secretas, y la lista las marca como `sensitive`. Busca la marca antes de guardar un token. Sin ella, el token va a `claude-plugins.json`. Un token que guardaste antes de que el complemento marcara su opción permanece en `claude-plugins.json` hasta que lo guardes de nuevo. Para un complemento que no está instalado, `/claude:plugin info` muestra las mismas marcas. Si el complemento aún no se ha descargado, agrega `--fetch`.

> [!WARNING]
> No agregues `claude-plugins.secrets.json` a un repositorio, ni lo compartas ni lo sincronices. Contiene tus secretos como texto sin cifrar. Cualquier programa que se ejecute con tu usuario puede leerlo. Antes de escribir un secreto, lee [Dónde puede quedar un secreto escrito](docs/env-vars.md#where-a-typed-secret-can-stay).

Las habilidades, los comandos y los agentes de un complemento reciben sus opciones, pero no sus secretos. Sus hooks de comando y servidores MCP reciben ambos. Guarda un secreto solo para un complemento en el que confíes.

Los valores guardados pertenecen al complemento y al origen de su mercado. Un complemento con el mismo nombre de otro origen no los recibe. Ningún comando los borra, y una desinstalación los conserva. Para eliminarlos, consulta [Opciones guardadas después de una desinstalación](docs/env-vars.md#saved-options-after-an-uninstall).

Con pi-mcp-adapter, un servidor MCP que usa un secreto en su comando, sus argumentos o su dirección se conecta al inicio de cada sesión, sin preguntarte. Para más información, consulta [Servidores que usan un secreto](docs/mcp-compatibility.md#servers-that-use-a-secret).

Para los valores que acepta una opción, consulta [Opciones de los complementos](docs/env-vars.md#plugin-options). Para lo que funciona de otra manera en Claude Code, consulta [Diferencias con Claude Code](docs/env-vars.md#differences-from-claude-code).

## Referencia de comandos

Esta extensión replica el comando `/plugin` de Claude Code. Usa `/claude:plugin` en Pi para operaciones de mercado y complementos. Después de instalar, desinstalar, actualizar o reinstalar complementos, recarga Pi. Así, Pi detecta los recursos modificados. En la terminal de Pi, ejecuta `/reload`. Por RPC, que no tiene `/reload`, ejecuta `/claude:plugin reload`. Una ejecución de una sola vez, como `pi -p`, no necesita recarga, porque la siguiente ejecución carga el cambio. Si editas una configuración a mano, ejecuta `/claude:plugin apply` antes de recargar. Un valor de opción modificado solo necesita la recarga.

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

Actualiza un mercado. Si omites el nombre, el comando actualiza todos los mercados.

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

Activa o desactiva `autoupdate` para un mercado.

```text
/claude:plugin marketplace autoupdate context7-marketplace
/claude:plugin marketplace noautoupdate context7-marketplace
```

Si un mercado no tiene ajuste de `autoupdate`, `autoupdate` está desactivado. Los mercados oficiales de Claude son la excepción, como en Claude Code. Un mercado oficial es uno cuyo nombre Claude Code reserva para Anthropic, como `claude-plugins-official`. `autoupdate` está activado de forma predeterminada para estos mercados, excepto para `knowledge-work-plugins` y `first-party-plugins`.

### Complemento

#### plugin browse

Explora complementos de forma interactiva en los mercados configurados. En modo interactivo, ejecutar `/claude:plugin` sin argumentos también abre el explorador.

```text
/claude:plugin browse
/claude:plugin
```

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

Muestra detalles de un complemento, con sus opciones y cuáles tienen un valor.

```text
/claude:plugin info context7@context7-marketplace
```

#### plugin install

Instala un complemento con el formato `<plugin>@<marketplace>`.

```text
/claude:plugin install context7@context7-marketplace
```

Instala un complemento y guarda los valores de sus [opciones](#opciones-de-los-complementos). Usa `--config` una vez por cada opción.

```text
/claude:plugin install my-plugin@my-marketplace --config mode=fast
```

Instala en el ámbito del proyecto en lugar del ámbito de usuario.

```text
/claude:plugin install context7@context7-marketplace --scope project
```

Un complemento puede declarar otros complementos que necesita. La instalación también los agrega, en el mismo ámbito. Para más información, consulta [Resolución de dependencias](docs/dependency-resolution.md).

#### plugin configure

Guarda valores para las [opciones](#opciones-de-los-complementos) de un complemento instalado. Sin ningún valor, el comando lista las opciones.

```text
/claude:plugin configure my-plugin@my-marketplace
/claude:plugin configure my-plugin@my-marketplace mode=fast
```

#### plugin update

Actualiza un complemento instalado, todos los complementos instalados de un mercado, o todos los complementos instalados.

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

Desinstala un complemento. Los valores que guardaste para sus opciones se conservan.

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

```text
/claude:plugin import
```

Por defecto, la importación agrega cada mercado y complemento al mismo ámbito que tiene en Claude Code. También puedes limitar la importación a un ámbito específico.

```text
/claude:plugin import --scope user
/claude:plugin import --scope project
```

La importación no copia los valores de opciones que guardaste en Claude Code. Guárdalos otra vez con `configure`.

La importación omite los complementos que Pi no puede instalar debido a componentes no compatibles. Muestra una advertencia por cada uno.

### Restablecer

Reset vuelve a crear un ámbito a partir de sus archivos de configuración. Ejecútalo después de una actualización de la extensión que cambia cómo la extensión representa los componentes de los complementos, o cuando los archivos de la extensión están dañados. Reset elimina todo lo que la extensión creó para el ámbito y luego agrega todos los mercados y complementos que declaran los archivos de configuración del ámbito. Tus propios agentes, servidores MCP y flujos de trabajo se conservan, y también los valores que guardaste para las opciones de los complementos.

```text
/claude:plugin reset
/reload
```

Después de una actualización que necesita reset, cada carga muestra una advertencia, y los demás comandos `/claude:plugin` se rechazan hasta que lo ejecutes. Sin `--scope`, reset se ejecuta en los ámbitos que muestran la advertencia, o en los dos ámbitos cuando ninguno la muestra. Para restablecer un solo ámbito, agrega `--scope user` o `--scope project`.

Reset también elimina los datos de todos los complementos y no pide confirmación. Para conservar los datos, agrega `--keep-data`:

```text
/claude:plugin reset --keep-data
```

## Contribuir

Consulta [CONTRIBUTING](CONTRIBUTING.md) y [CODE_OF_CONDUCT](CODE_OF_CONDUCT.md).

## Descargo de responsabilidad sobre IA

El autor desarrolló este proyecto con prácticas de ingeniería de agentes de IA. Utiliza el sistema de desarrollo basado en especificaciones [Open GSD](https://www.opengsd.net/).

El autor `vibe-coded` (programó intuitivamente) un prototipo hasta que estuvo funcionalmente completo para un primer lanzamiento, luego extrajo y revisó un PRD a partir de la implementación.

El PRD luego guió a GSD a través de las fases de discusión, planificación e implementación de una nueva implementación.

## Licencia

La Licencia MIT cubre este proyecto. Para más detalles, lee el archivo [COPYING](COPYING).

Derechos de autor 2026 [Alessandro Colomba](https://github.com/acolomba)

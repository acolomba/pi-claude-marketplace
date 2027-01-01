# Comandos

<!-- markdownlint-disable MD033 -->

<p align="center">
  <img src="https://media.githubusercontent.com/media/acolomba/pi-claude-marketplace/refs/heads/main/demos/bootstrap.gif" alt="Instalación de feature-dev con comandos" width="720">
</p>
<!-- markdownlint-enable MD033 -->

## Descripción general

Esta extensión replica el comando `/plugin` de Claude Code. Usa `/claude:plugin` en Pi para operaciones de mercado y complementos. Después de instalar, desinstalar, actualizar o reinstalar complementos, recarga Pi. Así, Pi detecta los recursos modificados. En Pi, escribe `/reload`. Por RPC, que no tiene `/reload`, ejecuta `/claude:plugin reload`. Una ejecución de una sola vez, como `pi -p`, no necesita recarga, porque la siguiente ejecución carga el cambio. Si editas una configuración a mano, ejecuta `/claude:plugin apply` antes de recargar.

## Primeros pasos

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

## Referencia

Para ver un resumen, ejecuta `/claude:plugin help` o `/claude:plugin help <command>`.

Para obtener un resultado JSON, añade `--json` a `install`, `update`, `uninstall`, `enable`, `disable`, `list`, `configure` o a los comandos de mercado `add`, `list`, `update` y `remove`. En los modos JSON y RPC, busca la entrada `claude-plugin-result`. La terminal y el modo de impresión usan una notificación.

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

Abre el explorador en Pi con cualquiera de estos comandos.

```text
/claude:plugin browse
/claude:plugin
```

Usa `manage` para abrir la pestaña de complementos instalados. Ejecuta `errors` para ver los avisos y errores de la última carga. Para desactivar todos los complementos de ambos ámbitos, ejecuta `disable --all` sin indicar un ámbito ni una capa.

#### plugin list

Usa `--enabled` o `--disabled` para filtrar los complementos instalados. Con `--json --data-size`, Pi mide el tamaño de la carpeta de datos de cada complemento. Para medir una sola carpeta, añade `<plugin>@<marketplace>` después de `--data-size`.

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

Si solo un mercado ofrece el complemento, basta con el nombre. Si hay varias coincidencias, Pi muestra las opciones. Para añadir el mercado e instalar el complemento en un solo paso, usa `install <plugin> --marketplace <source>`. Si un repositorio Git tiene un catálogo con un solo complemento, puedes usar `install <git-address>`.

Instala un complemento con el formato `<plugin>@<marketplace>`.

```text
/claude:plugin install context7@context7-marketplace
```

Para establecer [opciones](README.es.md#opciones-de-los-complementos) durante la instalación, usa `--config` una vez por cada opción. Usa el formulario para los secretos.

```text
/claude:plugin install grafana-mcp@claude-plugins-official --config grafana_url=https://grafana.example.com
```

Instala en el ámbito del proyecto en lugar del ámbito de usuario.

```text
/claude:plugin install context7@context7-marketplace --scope project
```

Un complemento puede declarar otros complementos que necesita. La instalación también los agrega, en el mismo ámbito. Para más información, consulta [Resolución de dependencias](docs/dependency-resolution.md).

#### plugin configure

En la terminal, consulta las [opciones de los complementos](README.es.md#opciones-de-los-complementos) por mercado o abre el formulario de un complemento. En los modos print, JSON y RPC, ambos comandos solicitan una lista de solo lectura.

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

```text
/claude:plugin update context7@context7-marketplace
/claude:plugin update @context7-marketplace
/claude:plugin update
```

Limita las actualizaciones a un ámbito con `--scope user` o `--scope project`. La opción puede aparecer antes o después del objetivo:

```text
/claude:plugin update --scope project
/claude:plugin update @context7-marketplace --scope user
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

Limita las reinstalaciones a un ámbito con `--scope user` o `--scope project`. La opción puede aparecer antes o después del objetivo:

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

Recarga Pi con un comando: `/claude:plugin reload`. En Pi, hace lo mismo que `/reload`. Por RPC, que no tiene `/reload`, es la forma de recargar. Una ejecución de una sola vez lo rechaza, porque su siguiente ejecución carga los cambios. Mientras Pi trabaja en un prompt, el comando lo rechaza y no recarga nada. Ejecútalo de nuevo cuando el prompt termine.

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

De forma predeterminada, Pi importa cada mercado y complemento al mismo ámbito que tiene en Claude Code. También puedes limitar la importación a un solo ámbito.

```text
/claude:plugin import --scope user
/claude:plugin import --scope project
```

La importación omite los complementos que Pi no puede instalar debido a componentes no compatibles. Muestra una advertencia por cada uno.

### Restablecer

Reset elimina los archivos que la extensión generó para los ámbitos elegidos. Después, Pi vuelve a crear los mercados y complementos declarados en sus archivos de configuración. Reset conserva tus propios agentes, servidores MCP y flujos de trabajo.

> [!WARNING]
> `/claude:plugin reset` se ejecuta sin pedir confirmación. Conserva las opciones guardadas de los complementos y `data/_shared`, pero borra los demás datos de los complementos en los ámbitos elegidos, incluso los de aquellos que ya eliminaste. Para conservar esos datos, añade `--keep-data`.

```text
/claude:plugin reset
/reload
```

Si una actualización requiere un restablecimiento, Pi muestra un aviso en cada inicio y rechaza los demás comandos de `/claude:plugin` hasta que ejecutes `reset`. Sin `--scope`, `reset` se aplica a los ámbitos que muestran el aviso o a ambos si ninguno lo muestra. Para restablecer un solo ámbito, añade `--scope user` o `--scope project`.

Para restablecer solo el proyecto y conservar los datos de sus complementos, ejecuta estos comandos.

```text
/claude:plugin reset --scope project --keep-data
/reload
/claude:plugin browse
```

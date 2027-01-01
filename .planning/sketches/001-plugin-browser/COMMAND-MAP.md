# Command-to-screen map

This map is the completeness checklist for the rewrite. A route in this sketch
does not mean its production semantics are implemented. Aliases use the same UI
route as their canonical commands.

| Command | UI route | Options to preserve | Sketch depth |
| --- | --- | --- | --- |
| browse, bare command | Browser entry | No arguments | Interactive |
| bootstrap | Search notice; Marketplaces notice | User scope, fixed official source | Interactive |
| list, ls | Search; Installed; marketplace plugin list | Marketplace, scope, installed/available/unavailable/partial/remote filters | Interactive; ranking and scope resolution are simplified |
| search | Search field and filters; result pagination | Terms, phrases, scope, five status filters | Interactive paging through all matches; ranking is not implemented. TUI-S12 replaces the browser's limit control with pagination; the typed command's `--limit` contract is unchanged. |
| info | Plugin details | Plugin, scope; explicit fetch action | Interactive with fixture components |
| info --fetch | Plugin details → Fetch and inspect | Scope | Interactive |
| install | Plugin details → installation options | Scope, local layer, partial, map-model | Interactive |
| update | Plugin details; Installed → Update all; marketplace details → Update plugins | Plugin, marketplace, or all; scope, local, partial, map-model | Simplified simulation |
| fetch | Plugin details; Installed → Fetch all; marketplace details → Fetch plugins | Plugin, marketplace, or all; scope | Interactive for one remote fixture; bulk is simplified |
| reinstall | Plugin details; Installed → Reinstall all; marketplace details → Reinstall plugins | Plugin, marketplace, or all; scope, local | Simplified simulation |
| enable, disable | Installed → plugin details | Plugin, scope, local | Interactive fixture enablement |
| uninstall | Installed → plugin details → Uninstall | Scope, local, keep-data, prune (selected by default in the browser) | Interactive fixture removal; data and dependency effects are not modeled |
| prune | Installed → Prune unused dependencies | Scope, dry-run | Empty preview only; explicit dry-run command still needs a route |
| pending | Changes → Awaiting application | All/Project/User view scope; All by default | Pending declarations are partitioned by scope; import can add another sample scope |
| apply | Changes → Apply project/user changes | Specific target scope | Applies only the chosen scope's sample declaration |
| reload | Pending-reload notice; Changes → Reload now | No arguments | Closes the simulated browser |
| reset | Settings → Reset scope | Scope, keep-data | Simplified simulation |
| autoapply | Settings → Autoapply | Read/on/off, scope, local | Inline On/Off choices per scope and layer |
| import | Settings → Import Claude configuration | Scope | Simplified proposal; verify the actual import flow before implementation |
| marketplace add | Marketplaces → Add marketplace | Source, scope, local | Form validation and one custom sample |
| marketplace remove, rm | Marketplace details → Remove | Name, scope, local | Simplified cascade |
| marketplace list, ls | Marketplaces | All/Project/User view scope; All by default | Interactive scope filtering |
| marketplace info | Marketplace details | Name, scope | Fixture details |
| marketplace update | Marketplace details → Refresh catalog; Refresh all catalogs | Optional name, scope | Simulated result |
| marketplace autoupdate, noautoupdate | Marketplace details → Automatic updates | Optional name, scope, local | One marketplace; all-marketplace setting still needs a route |
| help, help search, help marketplace | Footer → Help | Topic | Keyboard and icon legend only; contextual command help remains |

## Required before implementation sign-off

Reconcile this map with every router entry, accepted flag, positional argument,
default, and outcome. Cover the remaining routes above in later sketches. Use
the same canonical operation semantics from typed commands and the browser.
Do not add favorites, built-in plugin inventories, or other upstream-only
features without a separate scope decision.

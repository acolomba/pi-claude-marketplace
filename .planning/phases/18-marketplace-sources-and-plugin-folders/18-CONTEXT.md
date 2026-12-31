# Marketplace sources and plugin folders

PSRK-04 extends the marketplace lifecycle. PSRK-05 is a decision requirement. The maintainer chose D-CPL18-01 to decline all six cache, seed and temporary loading controls, including mod watching under D-CPL-02. The maintainer chose D-CPL18-02 to amend containment for user-only header storage. Both answers came during the autonomous run. See [marketplace fields](https://code.claude.com/docs/en/plugins/marketplace-reference), [hosting](https://code.claude.com/docs/en/plugins/host-marketplace), [variables](https://code.claude.com/docs/en/env-vars) and [session flags](https://code.claude.com/docs/en/plugins/cli-reference). The Homebrew Claude 2.1.358 binary confirmed marketplace helper scope and trust checks. The ledger records 2.1.358.

<decisions>

- **D-CPL18-01:** Keep Pi's two persistent scopes and decline the cache, seed and temporary plugin controls.
- **D-CPL18-02:** Save literal marketplace headers in the user secrets file.
- **D-CPL18-03:** Use marketplace headers on the original catalog origin only. Require project trust for a project helper. Pending maintainer review.

</decisions>

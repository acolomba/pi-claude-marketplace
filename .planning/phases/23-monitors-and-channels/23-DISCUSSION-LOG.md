# Decisions

- The maintainer approved plugin monitor support after reviewing its two trigger modes and the shutdown trial.
- The maintainer chose partial native channel support and adapter-only incoming delivery. A separate MCP client could duplicate the server and separate replies from incoming messages.
- The maintainer chose a persistent allowChannels boolean beside enabled in the user plugin entry. Missing is off. This replaces the upstream launch flag and avoids a separate list of names.

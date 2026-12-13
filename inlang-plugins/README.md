# inlang-plugins

The inlang plugins `project.inlang/settings.json` loads, kept in the repo so `i18n:compile` never
reaches the network.

| File | Package | Licence | sha256 |
| --- | --- | --- | --- |
| `plugin-message-format-2.2.0.js` | [`@inlang/plugin-message-format@2.2.0`](https://www.npmjs.com/package/@inlang/plugin-message-format/v/2.2.0) `dist/index.js` | MIT | `f206c76a6a590e7f17e2ba6f6cfdd22d56b1d96a2c8a812f2c5310316e733949` |

## Why

`settings.json` used to name `https://cdn.jsdelivr.net/npm/@inlang/plugin-message-format@2/dist/index.js`.
The inlang SDK fetches a URL module on every compile and falls back to `project.inlang/cache/`
only when the fetch fails, and that cache is gitignored, so a fresh CI checkout has none: on
2026-12-12 one docker-e2e job's fetch failed and its build had no messages. A path that does not
start with `http` is read from disk instead (`importLocalPlugins` in `@inlang/sdk`), resolved from
the folder that holds `project.inlang`.

The pinned file is byte-identical to what `@2` resolved to on 2026-12-13 (2.2.0), so nothing
about the compile changed except where the plugin comes from.

## Bumping

```bash
v=2.2.0   # the version to pin
curl -fL "https://cdn.jsdelivr.net/npm/@inlang/plugin-message-format@$v/dist/index.js" \
  -o "inlang-plugins/plugin-message-format-$v.js"
sha256sum "inlang-plugins/plugin-message-format-$v.js"
```

Then point `modules` in `project.inlang/settings.json` at the new file, delete the old one, update
the table above, and run `npm run i18n:compile` and the unit suite.

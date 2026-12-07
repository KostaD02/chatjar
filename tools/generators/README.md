# generators

Never create libraries by hand, always use the generators:

```
pnpm exec nx g @chatjar/generators:angular-library <domain> --type=<type>
pnpm exec nx g @chatjar/generators:nest-library <domain> --type=<type>
```

- `angular-library` creates `libs/client/<domain>/<type>`, types: `feature`, `data-access`, `ui`, `core`, `types`, `util`
- `nest-library` creates `libs/server/<domain>/<type>`, types: `feature`, `domain`, `data-access`, `core`, `types`, `util`
- `--subname=card` nests the library one level deeper, for example `libs/client/infra/ui/card`

# Learner

The product requirements and unresolved decisions for this country learning game are maintained in [docs/requirements.md](docs/requirements.md). That document is the source of truth for product behavior.

## Development

Run the local development server with:

```bash
npm start
```

Run a production build with `npm run build`. Other available commands are `npm test`, `npm run lint`, `npm run format`, and `npm run format:check`.

## Map data

`src/app/features/data/country-boundaries.ts` is generated from Natural Earth; don't edit it by hand. [docs/map-data.md](docs/map-data.md) explains how it is built and how to regenerate it.

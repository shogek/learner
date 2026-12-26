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

## Credits

Windows has no flag emoji. There the game uses the flags of [Twemoji](https://github.com/twitter/twemoji) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), from [country-flag-emoji-polyfill](https://github.com/talkjs/country-flag-emoji-polyfill).

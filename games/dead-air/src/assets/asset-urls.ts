// Every runtime asset under games/dead-air/assets, as a URL Vite serves (dev) or emits (build). Only the URL strings are
// bundled. WAVs, GIFs, concept art, sprite previews and the OS icons are never matched, so never shipped.
import { createAssetMap, type AssetMap } from 'horror-kit';

const raw = import.meta.glob<string>(
  ['../../assets/**/*.{png,ogg,json,xml}', '../../assets/ui/icons/*.svg', '!../../assets/concept/**', '!../../assets/sprites/previews/**', '!../../assets/icon/**'],
  { eager: true, query: '?url', import: 'default' },
);

export const assetUrls: AssetMap = createAssetMap(raw, '../../assets/');

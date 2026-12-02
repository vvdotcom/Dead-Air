// Playtest page entry: load and validate the data, then start a run (or show the data errors).
import '../assets/palette/dead-air-16.css';
import './styles.css';
import { checkReferences, createValidator, dataHash, fileOfRole, parseSeed, validateDataSet } from 'horror-kit';
import { buildContext } from '../src/data/context.ts';
import { crossCheck } from '../src/data/cross-checks.ts';
import { manifest } from '../src/data/manifest.ts';
import { shopBindings } from '../src/data/shop-bindings.ts';
import { registerDefaultPanels } from './panels/index.ts';
import { installDevApi } from './shell/dev-api.ts';
import { loadData } from './shell/load-data.ts';
import { Shell } from './shell/shell.ts';

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

const root = document.getElementById('app');
if (!root) throw new Error('#app missing');

const loaded = loadData(location.search);
const result = validateDataSet(loaded.files, manifest, createValidator(loaded.schemas));
const errors = [...result.errors];
if (result.data) {
  errors.push(...checkReferences(result.data, (role) => fileOfRole(manifest, role)));
  errors.push(...crossCheck(result.data, shopBindings, fileOfRole(manifest, 'economy'), fileOfRole(manifest, 'items')));
}

const shell = new Shell({ root, manifest, dataHash: dataHash(loaded.files) });
registerDefaultPanels(shell);
installDevApi(shell);

if (result.data && errors.length === 0) {
  shell.start(buildContext(result.data), parseSeed(new URLSearchParams(location.search).get('seed') ?? '') ?? randomSeed());
} else {
  shell.showErrors(errors);
}

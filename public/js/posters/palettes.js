// Twelve color sets for each kind of printing. Every poster picks the family that suits the object it is.

const family = (keys, rows) => rows.map(([name, ...v]) => ({ id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, ...Object.fromEntries(keys.map((key, i) => [key, v[i]])) }));

/** Two inks on stock: letterpress, paperbacks, labels. */
export const PRINT = family(['paper', 'a', 'b'], [
  ['Red and navy', '#f1dfb2', '#cf3420', '#1b2750'],
  ['Black and red', '#efe4cb', '#cc281c', '#1b1817'],
  ['Yellow stock', '#f4cd45', '#c62d1d', '#17181c'],
  ['Green and brown', '#efe2bd', '#1f7048', '#38231a'],
  ['Blue and orange', '#f2e6c9', '#e2611c', '#143c78'],
  ['Pink stock', '#f3b4bb', '#c21f4e', '#231a3c'],
  ['Teal and rust', '#efe6cf', '#c4502a', '#0f4a52'],
  ['Purple and gold', '#f3e7c4', '#b07712', '#3a1d5c'],
  ['Mint stock', '#c3e4d0', '#cf3a35', '#12352f'],
  ['Sky stock', '#bcdaeb', '#d4432c', '#14284b'],
  ['Orange stock', '#f2a65a', '#8f1d14', '#201512'],
  ['All black', '#ece7db', '#1c1a18', '#1c1a18'],
]);

/** Flat modern color: a loud pair, a near-black, and one that pops on it. */
export const FLAT = family(['bg', 'alt', 'ink', 'pop'], [
  ['Lime and pink', '#d4f53c', '#ff4fa3', '#121212', '#d4f53c'],
  ['Orange and pink', '#ff5a1f', '#ffd0ee', '#1d0c2b', '#ff8a5c'],
  ['Blue and yellow', '#1780ea', '#ffe24a', '#0c1524', '#ffe24a'],
  ['Violet and mint', '#5b2be0', '#8dfcd0', '#120a2b', '#8dfcd0'],
  ['Red and peach', '#f12b3c', '#ffd7c7', '#200a10', '#ff8b91'],
  ['Black and white', '#ffffff', '#111111', '#111111', '#ffffff'],
  ['Teal and butter', '#00998f', '#ffe27a', '#04211f', '#ffe27a'],
  ['Pink and wine', '#ff8cc3', '#7a1138', '#2a0616', '#ffb0d6'],
  ['Gold and navy', '#ffc21a', '#1c2b6b', '#10142b', '#ffd35c'],
  ['Green and cream', '#118f49', '#f7f0c0', '#06210f', '#c8f56a'],
  ['Sky and coral', '#8fd6ff', '#ff5436', '#0d1d33', '#8fd6ff'],
  ['Cocoa and apricot', '#6b3a1e', '#ffcf9a', '#1d0f07', '#ffcf9a'],
]);

/** After dark: a deep ground, a lighter one, two lights and a pale tone. */
export const NIGHT = family(['dark', 'mid', 'glow', 'hot', 'pale'], [
  ['Teal and orange', '#061319', '#0e4452', '#ff9a3c', '#ff6a2b', '#ffe3c2'],
  ['Midnight blue', '#070b1c', '#1c3a8f', '#7fb4ff', '#ffd45c', '#e3edff'],
  ['Blood red', '#140406', '#7a0f16', '#ff5a48', '#ffc24a', '#ffe1d6'],
  ['Neon green', '#04120b', '#0d5a35', '#5cffa0', '#d8ff4a', '#dcffe9'],
  ['Violet', '#0f0620', '#4a1c9a', '#c08bff', '#ff79c6', '#f0e3ff'],
  ['Gold', '#130d03', '#6e4a0a', '#ffd056', '#ffe9a3', '#fff3d1'],
  ['Hot pink', '#1a0414', '#8a1260', '#ff62b8', '#ffd23e', '#ffe0f1'],
  ['Ice', '#07131a', '#2b6f8c', '#9fe8ff', '#ffffff', '#e6faff'],
  ['Amber', '#150a02', '#7a3c08', '#ffab3d', '#ffdf7a', '#ffeccb'],
  ['Silver', '#0b0c0f', '#474d58', '#cfd6e2', '#ffffff', '#f3f5f9'],
  ['Emerald', '#03140f', '#0b5f4f', '#45e6c0', '#ffcf5a', '#d9fff4'],
  ['Magenta and cyan', '#0b0618', '#5a1478', '#2fe0ff', '#ff3fae', '#def9ff'],
]);

const twelve = (list, map) => list.map((k) => ({ id: k.id, name: k.name, ...map(k) }));
export const fromPrint = (map = (k) => k) => twelve(PRINT, (k) => ({ swatch: k.a === k.b || k.id.endsWith('stock') ? [k.paper, k.a] : [k.a, k.b], ...k, ...map(k) }));
export const fromStock = (map = (k) => k) => twelve(PRINT, (k) => ({ swatch: [k.paper, k.a], ...k, ...map(k) }));
export const fromFlat = (map = (k) => k) => twelve(FLAT, (k) => ({ swatch: [k.bg, k.alt], ...k, ...map(k) }));
export const fromNight = (map = (k) => k) => twelve(NIGHT, (k) => ({ swatch: [k.mid, k.glow], ...k, ...map(k) }));

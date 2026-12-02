// Colour-literal patterns shared by the playtest and game colour tests: every colour must come from the palette.

const NAMED = (
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue ' +
  'chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey ' +
  'darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray ' +
  'darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen ' +
  'fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki ' +
  'lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen ' +
  'lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime ' +
  'limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue ' +
  'mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive ' +
  'olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum ' +
  'powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue ' +
  'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke ' +
  'yellow yellowgreen'
).split(' ');

/** `#rgb`, `#rrggbb`, `#rrggbbaa` as a token (CSS selectors like `#log` don't match: they aren't hex). */
export const HEX = /(?<![\w-])#[0-9a-fA-F]{3,8}(?![\w-])/;
/** CSS colour functions. */
export const FUNC = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/;
/** A CSS named colour as a whole word. */
export const NAMED_RE = new RegExp(`(?<![\\w-])(${NAMED.join('|')})(?![\\w-])`, 'i');
/** A Phaser-style colour number, 0xRRGGBB. */
export const HEX_NUMBER = /\b0x[0-9a-fA-F]{6}\b/;

/** CSS declaration values only (selectors such as #log are not colours). */
export function cssValues(text: string): string[] {
  const out: string[] = [];
  for (const block of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\{([^}]*)\}/g)) {
    for (const decl of (block[1] ?? '').split(';')) {
      const i = decl.indexOf(':');
      if (i >= 0) out.push(decl.slice(i + 1).trim());
    }
  }
  return out;
}

/** Colour literals in one CSS file's values (palette `var(--x)` references are fine). */
export function cssColourProblems(text: string): string[] {
  return cssValues(text).filter((v) => HEX.test(v) || FUNC.test(v) || NAMED_RE.test(v.replace(/var\(--[\w-]+\)/g, '')));
}

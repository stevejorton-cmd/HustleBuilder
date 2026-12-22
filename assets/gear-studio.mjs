/* My Business Gear receives public brand data. It never reads an account, draft,
   job store, or contact details. Printing links appear only for signed-in parents. */

export const GEAR_STYLES = Object.freeze([
  Object.freeze({ id: 'classic', name: 'Classic', detail: 'A clean, everyday mark' }),
  Object.freeze({ id: 'work-crew', name: 'Work Crew', detail: 'Made for getting it done' }),
  Object.freeze({ id: 'bold', name: 'Bold', detail: 'A name that stands out' })
]);
export const GEAR_COLORS = Object.freeze([
  Object.freeze({ id: 'charcoal', name: 'Charcoal', hex: '#252B2F' }),
  Object.freeze({ id: 'natural', name: 'Natural', hex: '#F1EADB' }),
  Object.freeze({ id: 'forest', name: 'Forest', hex: '#294A3B' }),
  Object.freeze({ id: 'navy', name: 'Navy', hex: '#263D56' }),
  Object.freeze({ id: 'white', name: 'White', hex: '#FFFFFF' })
]);
// Verified official pages (200 OK). Zero artwork, identity, or checkout data is sent.
export const GEAR_PRINT_LINKS = Object.freeze({
  shirt: 'https://www.printful.com/make-your-own-shirt',
  hoodie: 'https://www.printful.com/custom-hoodies',
  cap: 'https://www.printful.com/custom-embroidered-hats',
  printify: 'https://printify.com/custom-hoodies/'
});
const FONTS = Object.freeze({
  workwear: { family: 'Barlow Condensed', weight: 900, italic: true },
  bebas: { family: 'HB-bebas', weight: 400, copyright: 'Bebas Neue. Copyright 2019 The Bebas Neue Project Authors (https://github.com/dharmatype/Bebas-Neue).' },
  anton: { family: 'HB-anton', weight: 400, copyright: 'Anton. Copyright 2020 The Anton Project Authors (https://github.com/googlefonts/AntonFont.git).' },
  bungee: { family: 'HB-bungee', weight: 400, copyright: 'Bungee. Copyright 2023 The Bungee Project Authors (https://github.com/djrrb/Bungee).' },
  blackops: { family: 'HB-blackops', weight: 400, copyright: 'Black Ops One. Copyright 2022 The Black Ops Project Authors (https://github.com/SorkinType/Black-Ops).' },
  bangers: { family: 'HB-bangers', weight: 400, copyright: 'Bangers. Copyright 2010 The Bangers Project Authors (https://github.com/googlefonts/bangers).' },
  fredoka: { family: 'HB-fredoka', weight: 700, copyright: 'Fredoka. Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One).' },
  pacifico: { family: 'HB-pacifico', weight: 400, copyright: 'Pacifico. Copyright 2018 The Pacifico Project Authors (https://github.com/googlefonts/Pacifico).' },
  playfair: { family: 'HB-playfair', weight: 900, copyright: 'Playfair Display. Copyright 2017 The Playfair Display Project Authors (https://github.com/clauseggers/Playfair-Display). Reserved Font Name Playfair Display.' },
  gochi: { family: 'HB-gochi', weight: 400, copyright: 'Gochi Hand. Copyright 2011, HT Fonts (www.htfonts.com info@htfonts.com). Reserved Font Names Gochi and Gochi Hand.' }
});
const BODY_FONT = Object.freeze({ family: 'Barlow', weight: 700, italic: false });
const BASE_FONT_COPYRIGHT = 'Barlow and Barlow Condensed. Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow).';
const OFL = "SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007\n-----------------------------------------------------------\n\nPREAMBLE\nThe goals of the Open Font License (OFL) are to stimulate worldwide\ndevelopment of collaborative font projects, to support the font creation\nefforts of academic and linguistic communities, and to provide a free and\nopen framework in which fonts may be shared and improved in partnership\nwith others.\n\nThe OFL allows the licensed fonts to be used, studied, modified and\nredistributed freely as long as they are not sold by themselves. The\nfonts, including any derivative works, can be bundled, embedded,\nredistributed and/or sold with any software provided that any reserved\nnames are not used by derivative works. The fonts and derivatives,\nhowever, cannot be released under any other type of license. The\nrequirement for fonts to remain under this license does not apply\nto any document created using the fonts or their derivatives.\n\nDEFINITIONS\n\"Font Software\" refers to the set of files released by the Copyright\nHolder(s) under this license and clearly marked as such. This may\ninclude source files, build scripts and documentation.\n\n\"Reserved Font Name\" refers to any names specified as such after the\ncopyright statement(s).\n\n\"Original Version\" refers to the collection of Font Software components as\ndistributed by the Copyright Holder(s).\n\n\"Modified Version\" refers to any derivative made by adding to, deleting,\nor substituting -- in part or in whole -- any of the components of the\nOriginal Version, by changing formats or by porting the Font Software to a\nnew environment.\n\n\"Author\" refers to any designer, engineer, programmer, technical\nwriter or other person who contributed to the Font Software.\n\nPERMISSION & CONDITIONS\nPermission is hereby granted, free of charge, to any person obtaining\na copy of the Font Software, to use, study, copy, merge, embed, modify,\nredistribute, and sell modified and unmodified copies of the Font\nSoftware, subject to the following conditions:\n\n1) Neither the Font Software nor any of its individual components,\nin Original or Modified Versions, may be sold by itself.\n\n2) Original or Modified Versions of the Font Software may be bundled,\nredistributed and/or sold with any software, provided that each copy\ncontains the above copyright notice and this license. These can be\nincluded either as stand-alone text files, human-readable headers or\nin the appropriate machine-readable metadata fields within text or\nbinary files as long as those fields can be easily viewed by the user.\n\n3) No Modified Version of the Font Software may use the Reserved Font\nName(s) unless explicit written permission is granted by the corresponding\nCopyright Holder. This restriction only applies to the primary font name as\npresented to the users.\n\n4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font\nSoftware shall not be used to promote, endorse or advertise any\nModified Version, except to acknowledge the contribution(s) of the\nCopyright Holder(s) and the Author(s) or with their explicit written\npermission.\n\n5) The Font Software, modified or unmodified, in part or in whole,\nmust be distributed entirely under this license, and must not be\ndistributed under any other license. The requirement for fonts to\nremain under this license does not apply to any document created\nusing the Font Software.\n\nTERMINATION\nThis license becomes null and void if any of the above conditions are\nnot met.\n\nDISCLAIMER\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND,\nEXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF\nMERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT\nOF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE\nCOPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,\nINCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL\nDAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING\nFROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM\nOTHER DEALINGS IN THE FONT SOFTWARE.";

export function escapeGearSVG(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]));
}
function cleanText(value) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '';
}
function color(value, fallback) {
  if (typeof value !== 'string' || !/^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(value)) return fallback;
  return (value.length === 4 ? '#' + [...value.slice(1)].map(c => c + c).join('') : value).toUpperCase();
}
export function normalizeGearBrand(input = {}) {
  const first = cleanText(input.firstName), count = Number(input.completedJobs), previewOnly = input.previewOnly === true;
  const name = cleanText(input.businessName) || (first ? first + '’s Business' : 'My Business');
  const sample = previewOnly && /^Taylor['’]s Yard (?:Cleanup|Crew)$/i.test(name);
  return Object.freeze({
    businessName: sample ? 'Taylor’s Yard Crew' : name,
    firstName: first, tagline: cleanText(input.tagline),
    accent: color(input.accent, input.theme === 'neighbor' ? '#245B45' : '#CF4335'),
    theme: input.theme === 'neighbor' ? 'neighbor' : (input.theme === 'hustle' ? 'hustle' : (color(input.accent, '') === '#245B45' ? 'neighbor' : 'hustle')),
    font: Object.hasOwn(FONTS, input.font) ? input.font : 'workwear',
    completedJobs: previewOnly ? 0 : Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0,
    operatorUnlocked: !previewOnly && (input.operatorUnlocked === true || (Number.isFinite(count) && count >= 3)),
    previewOnly
  });
}
function normalizeSelection(input = {}) {
  return {
    style: GEAR_STYLES.some(style => style.id === input.style) ? input.style : 'classic',
    color: GEAR_COLORS.find(c => c.id === input.color) || GEAR_COLORS[0],
    placement: input.placement === 'back' ? 'back' : 'compact',
    garment: ['shirt', 'hoodie', 'cap', 'badge'].includes(input.garment) ? input.garment : 'shirt',
    operator: input.operator === true
  };
}
function rgb(hex) { return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
function luminance(hex) {
  const [r, g, b] = rgb(hex).map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}
function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
function mix(a, b, amount) {
  const target = rgb(b);
  return '#' + rgb(a).map((v, i) => Math.round(v + (target[i] - v) * amount).toString(16).padStart(2, '0')).join('').toUpperCase();
}
export function gearInkColors(accent, garmentColor) {
  const cloth = color(garmentColor, GEAR_COLORS[0].hex), ink = luminance(cloth) > .4 ? '#1E2925' : '#FFF9EB';
  let highlight = color(accent, '#CF4335');
  for (let step = 0; contrast(highlight, cloth) < 3 && step < 16; step++) highlight = mix(highlight, ink, .17);
  return { ink, accent: highlight };
}
export function gearMonogram(name) {
  const all = cleanText(name).replace(/['’]s\b/gi, '').match(/[\p{L}\p{N}]+/gu) || [];
  const drop = new Set(['the', 'a', 'an']);
  const meaningful = all.filter(w => !drop.has(w.toLowerCase()));
  const words = meaningful.length >= 2 ? meaningful : all;
  return words.slice(0, 2).map(word => [...word][0]).join('').toLocaleUpperCase() || 'HB';
}
function wrapName(name, limit = 22) {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words;
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line && [...line + ' ' + word].length > limit && lines.length < 2) { lines.push(line); line = word; }
    else line += (line ? ' ' : '') + word;
  }
  if (line) lines.push(line);
  // Avoid an orphaned short final word (e.g., "Care") on a 3rd line by balancing splits evenly.
  if (lines.length === 3 && words.length >= 3 && [...lines[2]].length <= 6) {
    const target2 = limit + 5;
    let best2 = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      if ([...a].length <= target2 && [...b].length <= target2) {
        const diff = Math.abs([...a].length - [...b].length);
        if (!best2 || diff < best2.diff) best2 = { lines: [a, b], diff };
      }
    }
    if (best2) return best2.lines;
    let best3 = null;
    for (let i = 1; i < words.length - 1; i++) {
      for (let j = i + 1; j < words.length; j++) {
        const a = words.slice(0, i).join(' '), b = words.slice(i, j).join(' '), c = words.slice(j).join(' ');
        const span = Math.max([...a].length, [...b].length, [...c].length) - Math.min([...a].length, [...b].length, [...c].length);
        if (!best3 || span < best3.span) best3 = { lines: [a, b, c], span };
      }
    }
    if (best3) return best3.lines;
  }
  return lines;
}
function widthEstimate(text, size) {
  return [...text].reduce((sum, c) => sum + (/\s/.test(c) ? .28 : /[ilI1!.,'’]/.test(c) ? .25 : /[MW@&]/.test(c) ? .85 : /[^\u0000-\u024f]/.test(c) ? .9 : .54), 0) * size;
}
function textNode(value, x, y, size, fill, font = BODY_FONT, maxWidth = 850, extra = '') {
  const width = Math.min(maxWidth, widthEstimate(value, size));
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${escapeGearSVG(font.family)},sans-serif" font-weight="${font.weight}" font-style="${font.italic ? 'italic' : 'normal'}" font-size="${size}" fill="${fill}" textLength="${Math.max(1, width).toFixed(2)}" lengthAdjust="spacingAndGlyphs" ${extra}>${escapeGearSVG(value)}</text>`;
}
function nameBlock(brand, { x = 500, y = 490, size = 112, width = 840, font = FONTS[brand.font], limit = 22 } = {}) {
  const lines = wrapName(brand.businessName, limit), fitted = Math.min(size, 180 / Math.max(1, lines.length - .2));
  return { svg: lines.map((line, i) => textNode(line, x, y + i * fitted * 1.16, fitted, 'currentColor', font, width, 'data-business-name="true"')).join(''), bottom: y + (lines.length - 1) * fitted * 1.16 };
}
function star(x, y, radius, fill) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? radius * .46 : radius;
    return `${(x + Math.cos(angle) * r).toFixed(2)},${(y + Math.sin(angle) * r).toFixed(2)}`;
  }).join(' ');
  return `<polygon points="${points}" fill="${fill}"/>`;
}
function mark(brand, style, x, y, size, ink, accent, operator) {
  const initials = gearMonogram(brand.businessName);
  const frame = style === 'work-crew'
    ? `<path d="M-98-90H98V26L0 112-98 26Z" fill="none" stroke="${accent}" stroke-width="14" stroke-linejoin="round"/><path d="M-76-68H76V18L0 84-76 18Z" fill="none" stroke="${accent}" stroke-width="4" stroke-linejoin="round"/>`
    : style === 'bold'
      ? `<path d="M-105 84 12-106H69L-48 84Z M-38 106 72-72H119L9 106Z" fill="${accent}"/>`
      : `<circle r="100" fill="none" stroke="${accent}" stroke-width="13"/><circle r="80" fill="none" stroke="${accent}" stroke-width="3.5" stroke-dasharray="10 7"/>`;
  // Bold initials sit below the diagonal mark, keeping a single solid ink usable.
  return `<g transform="translate(${x} ${y}) scale(${size / 220})">${frame}${style === 'bold' ? '' : textNode(initials, 0, style === 'work-crew' ? 18 : 31, style === 'work-crew' ? 92 : 102, ink, BODY_FONT, 148)}${operator ? star(86, -84, 26, accent) : ''}</g>`;
}
function operatorRibbon(y, ink, accent) {
  return `<path d="M275 ${y - 27}H725M275 ${y + 28}H725" fill="none" stroke="${accent}" stroke-width="5"/>${star(320, y, 16, accent)}${textNode('OPERATOR', 500, y + 15, 43, ink, BODY_FONT, 290)}${star(680, y, 16, accent)}`;
}
export function gearRasterSize(size = { width: 4500, height: 4500 }) {
  // iOS Safari caps canvas area at 16,777,216 px (4096×4096). Keep PNG exports
  // comfortably below that cap while leaving vector SVG dimensions full size.
  const MAX_DIM = 4000, MAX_AREA = 16_000_000;
  let w = Math.max(1, Math.round(Number(size.width) || MAX_DIM));
  let h = Math.max(1, Math.round(Number(size.height) || MAX_DIM));
  const scale = Math.min(1, MAX_DIM / Math.max(w, h), Math.sqrt(MAX_AREA / (w * h)));
  if (scale < 1) { w = Math.max(1, Math.floor(w * scale)); h = Math.max(1, Math.floor(h * scale)); }
  return { width: w, height: h };
}
export function gearExportSize(garment = 'shirt') {
  return garment === 'cap' ? { width: 4800, height: 2400 } : { width: 4500, height: 4500 };
}
function artworkContent(brand, selection) {
  const { style, garment } = selection, { ink, accent } = gearInkColors(brand.accent, selection.color.hex), operator = brand.operatorUnlocked && selection.operator;
  if (garment === 'badge') {
    if (!brand.operatorUnlocked) throw new Error('The Operator badge unlocks after three completed jobs.');
    const name = nameBlock(brand, { y: 625, size: 86, width: 700 });
    return { viewBox: '0 0 1000 1000', content: `<g color="${ink}"><path d="M170 155Q500 20 830 155V580Q805 760 500 930Q195 760 170 580Z" fill="none" stroke="${accent}" stroke-width="24"/><path d="M220 185Q500 75 780 185" fill="none" stroke="${accent}" stroke-width="7"/>${star(500, 240, 78, accent)}${textNode('OPERATOR', 500, 438, 122, ink, BODY_FONT, 720)}${textNode('THREE JOBS. REAL PROGRESS.', 500, 505, 30, ink, BODY_FONT, 650)}${name.svg}</g>` };
  }
  if (garment === 'cap') {
    // One ink, sturdy lines and plain bold type for an embroidery review.
    // Fine taglines and small milestone text are deliberately omitted.
    const name = nameBlock(brand, { x: 760, y: 260, size: 106, width: 690, font: BODY_FONT, limit: 20 });
    return { viewBox: '0 0 1200 600', content: `<g color="${ink}">${mark(brand, style, 205, 290, 260, ink, ink, operator)}${name.svg}${style === 'work-crew' ? `<path d="M425 135H1090M425 455H1090" stroke="${ink}" stroke-width="14"/>` : ''}</g>` };
  }
  if (brand.previewOnly && brand.businessName === 'Taylor’s Yard Crew' && style === 'classic') {
    return { viewBox: '0 0 1000 1000', content: `<g stroke-linecap="round" stroke-linejoin="round"><path d="M134 376V257Q500 77 866 257V376M134 629V741Q500 920 866 741V629" fill="none" stroke="${accent}" stroke-width="13"/><path d="M447 299Q456 223 535 216Q520 282 447 299ZM552 293Q528 252 561 228Q591 260 552 293Z" fill="${accent}"/><path d="M455 310Q484 273 518 245" fill="none" stroke="${ink}" stroke-width="8"/>${textNode('TAYLOR’S',500,434,144,ink,FONTS.workwear,670)}${textNode('YARD CREW',500,606,208,ink,FONTS.workwear,815)}<path d="M245 704H344M656 704H755" stroke="${accent}" stroke-width="12"/>${textNode('YARD CLEANUP',500,718,50,ink,BODY_FONT,298)}</g>` };
  }
  const name = nameBlock(brand, { y: style === 'bold' ? 515 : 490, size: style === 'bold' ? 126 : 112 });
  let content = mark(brand, style, 500, style === 'bold' ? 265 : 255, style === 'bold' ? 330 : 255, ink, accent, operator);
  if (style === 'work-crew') content += textNode('WORK CREW', 500, 105, 35, ink, BODY_FONT, 410) + `<path d="M115 398H885M115 773H885" stroke="${accent}" stroke-width="7"/>`;
  content += name.svg;
  if (brand.tagline) content += textNode(brand.tagline, 500, Math.max(730, name.bottom + 57), 33, ink, BODY_FONT, 790);
  if (operator) content += operatorRibbon(860, ink, accent);
  else if (style === 'bold') content += `<path d="M350 840H650" stroke="${accent}" stroke-width="15"/>`;
  return { viewBox: '0 0 1000 1000', content: `<g color="${ink}">${content}</g>` };
}

// Only allowlisted font families and WOFF2 data enter artwork. Caller CSS, remote
// URLs, SVG markup, and account links cannot enter an exported file as markup.
export function gearFontFaces(fontCss = '', font = 'workwear', fontData = '') {
  const faces = [];
  for (const block of String(fontCss).match(/@font-face\s*\{[^}]+\}/g) || []) {
    const family = block.match(/font-family\s*:\s*["'](Barlow(?: Condensed)?)["']/)?.[1];
    const weight = Number(block.match(/font-weight\s*:\s*(\d+)/)?.[1]);
    const italic = /font-style\s*:\s*italic/.test(block);
    const data = block.match(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/)?.[1];
    if (data && data.length < 400000 && ((family === 'Barlow' && weight === 700 && !italic) || (family === 'Barlow Condensed' && weight === 900 && italic))) faces.push({ family, weight, italic, data });
  }
  if (font !== 'workwear' && Object.hasOwn(FONTS, font) && typeof fontData === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(fontData) && fontData.length < 400000) faces.push({ ...FONTS[font], data: fontData });
  // A supplied stylesheet may include one base face and need the local fallback
  // for another. Keep each family/weight/style once in both previews and exports.
  return [...new Map(faces.map(face => [face.family + ':' + face.weight + ':' + !!face.italic, face])).values()];
}
function embeddedFonts(faces = []) {
  return faces.map(face => `@font-face{font-family:"${face.family}";font-weight:${face.weight};font-style:${face.italic ? 'italic' : 'normal'};src:url(data:font/woff2;base64,${face.data}) format("woff2")}`).join('');
}
export function buildGearArtworkSVG(input = {}, options = {}) {
  const brand = normalizeGearBrand(input), selection = normalizeSelection(options);
  const { viewBox, content } = artworkContent(brand, selection), size = gearExportSize(selection.garment);
  const faces = gearFontFaces(options.fontCss, brand.font, options.fontData), fonts = embeddedFonts(faces);
  const license = fonts ? `<metadata>${escapeGearSVG(BASE_FONT_COPYRIGHT + '\n' + (FONTS[brand.font].copyright || '') + '\n' + OFL)}</metadata>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="${viewBox}" role="img" aria-label="${escapeGearSVG(brand.businessName + ' — ' + selection.garment + ' artwork')}"><title>${escapeGearSVG(brand.businessName)}</title>${license}${fonts ? `<defs><style>${fonts}</style></defs>` : ''}${content}</svg>`;
}
export function buildGearPreviewSVG(input = {}, options = {}) {
  const brand = normalizeGearBrand(input), selection = normalizeSelection(options);
  const { color: cloth, garment, placement } = selection, fabric = cloth.hex;
  const shade = mix(fabric, '#000000', .3), light = mix(fabric, '#FFFFFF', .12), art = artworkContent(brand, selection);
  const id = 'hbgear-' + String(options.idPrefix || 'preview').replace(/[^a-z0-9-]/gi, '') + '-' + garment;
  const defs = `<defs><linearGradient id="${id}-fabric" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${light}"/><stop offset=".52" stop-color="${fabric}"/><stop offset="1" stop-color="${shade}"/></linearGradient><radialGradient id="${id}-shadow"><stop stop-color="#15221B" stop-opacity=".16"/><stop offset="1" stop-color="#15221B" stop-opacity="0"/></radialGradient></defs>`;
  let body;
  if (garment === 'cap') {
    body = `<ellipse cx="305" cy="391" rx="235" ry="32" fill="url(#${id}-shadow)"/><path d="M131 297Q112 185 207 135Q271 97 346 124Q429 146 452 299L386 331 201 337Z" fill="url(#${id}-fabric)" stroke="${shade}" stroke-width="2"/><path d="M290 120Q260 194 269 309M290 120Q354 184 369 311M200 142Q177 222 183 310" fill="none" stroke="${shade}" stroke-width="2"/><path d="M290 124Q261 200 273 306M294 124Q359 189 372 306" fill="none" stroke="${light}" stroke-width="1.5"/><path d="M138 296Q279 259 450 296Q505 311 537 344Q449 400 252 367Q174 354 114 333Z" fill="${shade}"/><path d="M137 288Q279 253 448 290Q504 304 535 337Q448 391 253 359Q172 346 113 326Z" fill="url(#${id}-fabric)" stroke="${shade}" stroke-width="2"/><path d="M143 310Q292 289 499 342M165 325Q310 308 468 354M195 339Q324 329 430 364" fill="none" stroke="${light}" stroke-width="1.6" opacity=".6"/><ellipse cx="289" cy="120" rx="13" ry="7" fill="${shade}"/><ellipse cx="288" cy="117" rx="12" ry="5" fill="${fabric}"/><ellipse cx="196" cy="190" rx="3.5" ry="5" fill="${shade}"/><ellipse cx="372" cy="192" rx="3.5" ry="5" fill="${shade}"/><svg x="209" y="186" width="179" height="90" viewBox="${art.viewBox}">${art.content}</svg>`;
  } else if (garment === 'hoodie') {
    const back = placement === 'back';
    body = `<ellipse cx="300" cy="465" rx="229" ry="25" fill="url(#${id}-shadow)"/>
    <path d="M216 137 249 117H351L385 137Q419 143 434 168L506 366 457 397 407 295 421 421Q300 468 179 421L193 295 143 397 94 366 166 168Q181 143 216 137Z" fill="url(#${id}-fabric)" stroke="${shade}" stroke-width="3"/>
    <path d="M99 362 144 384 136 405 87 383ZM501 362 456 384 464 405 513 383ZM181 416Q299 444 419 416L420 439Q300 466 180 439Z" fill="${shade}"/>
    <path d="M103 376 134 390M497 376 466 390M195 433Q300 454 405 433M171 174Q184 196 195 289M429 174Q416 196 405 289M196 313L190 397M404 313L410 397" fill="none" stroke="${light}" stroke-width="2" opacity=".55"/>
    <path d="M222 140Q225 57 270 38Q300 27 330 38Q375 57 378 140L327 166H273Z" fill="url(#${id}-fabric)" stroke="${shade}" stroke-width="4"/>
    ${back ? `<path d="M301 35Q296 89 302 156" fill="none" stroke="${shade}" stroke-width="3"/>` : `<path d="M243 138Q237 79 270 60Q300 45 330 60Q363 79 357 138L321 154H279Z" fill="${shade}" stroke="${light}" stroke-width="2"/><path d="M267 149Q265 183 271 205M333 149Q335 183 329 205" fill="none" stroke="${light}" stroke-width="3" stroke-linecap="round"/><path d="M247 334Q239 352 225 371V398Q300 413 375 398V371Q361 352 353 334Z" fill="${fabric}" stroke="${shade}" stroke-width="2.5"/><path d="M231 392Q300 405 369 392" fill="none" stroke="${light}" stroke-width="1.5"/>`}
    <svg x="${back ? 192 : 200}" y="${back ? 178 : 172}" width="${back ? 216 : 200}" height="${back ? 216 : 177}" viewBox="${art.viewBox}">${art.content}</svg>`;
  } else {
    const back = placement === 'back';
    const sample = brand.previewOnly && brand.businessName === 'Taylor’s Yard Crew';
    body = `<ellipse cx="300" cy="471" rx="209" ry="23" fill="url(#${id}-shadow)"/><path d="M209 69 252 53Q300 65 348 53L391 69Q409 76 423 88L478 130 442 221 382 197Q381 300 392 438Q300 455 208 438Q219 300 218 197L158 221 122 130 177 88Q191 76 209 69Z" fill="url(#${id}-fabric)" stroke="${shade}" stroke-width="2"/><path d="M208 66 234 135M392 66 366 135M214 191 207 423M386 191 393 423M125 140 159 211M475 140 441 211M211 429Q300 444 389 429" fill="none" stroke="${shade}" stroke-width="2" opacity=".7"/><path d="M220 196 213 418M380 196 387 418M134 143 164 206M467 143 437 206M212 433Q300 448 388 433" fill="none" stroke="${light}" stroke-width="1.6" opacity=".75"/><path d="M251 51Q300 ${back ? 69 : 125} 349 51L340 49Q300 ${back ? 62 : 103} 260 49Z" fill="${shade}"/><path d="M253 57Q300 ${back ? 77 : 130} 347 57" fill="none" stroke="${light}" stroke-width="2"/><path d="M222 164Q236 240 222 326M377 168Q363 249 380 325" fill="none" stroke="${shade}" stroke-width="8" opacity=".11"/><svg x="${back || sample ? 197 : 306}" y="${back || sample ? 145 : 131}" width="${back || sample ? 206 : 67}" height="${back || sample ? 206 : 78}" viewBox="${art.viewBox}" preserveAspectRatio="xMidYMid meet">${art.content}</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 500" role="img" aria-label="${escapeGearSVG(cloth.name + ' ' + garment + ' with ' + brand.businessName + (['shirt', 'hoodie'].includes(garment) ? ', ' + (placement === 'back' ? 'large back design' : garment === 'hoodie' || (brand.previewOnly && brand.businessName === 'Taylor’s Yard Crew') ? 'front chest design' : 'compact chest mark') : ''))}"><title>${escapeGearSVG(brand.businessName + ' ' + garment + ' preview')}</title>${defs}${body}</svg>`;
}
export function gearFilename(input = {}, options = {}, extension = 'png') {
  const brand = normalizeGearBrand(input), selection = normalizeSelection(options);
  const stem = brand.businessName.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'my-business';
  return `${stem}-${selection.garment}-${selection.style}${['shirt', 'hoodie'].includes(selection.garment) ? '-' + selection.placement : ''}${selection.operator && brand.operatorUnlocked ? '-operator' : ''}.${extension === 'svg' ? 'svg' : 'png'}`;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
function button(label, className = '') { const node = element('button', className, label); node.type = 'button'; return node; }
function addStyle() {
  if (document.querySelector('link[data-hb-gear-style]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet'; link.href = new URL('./gear-studio.css', import.meta.url).href; link.dataset.hbGearStyle = 'true';
  document.head.append(link);
}
function showSVG(container, source) {
  // Builders escape all text and allowlist every style attribute. Parsing as SVG
  // also prevents a business name from becoming HTML.
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  if (doc.querySelector('parsererror')) throw new Error('The artwork could not be prepared.');
  container.replaceChildren(document.importNode(doc.documentElement, true));
}
async function loadFonts(props, brand) {
  let css = typeof props.fontCss === 'string' ? props.fontCss : '';
  let faces = gearFontFaces(css, brand.font, props.fontData);
  // The builder's FONT_CSS can contain only an @import and the font license.
  // Exported SVG images need embedded data, so resolve missing base faces from
  // our fixed local asset rather than following caller-supplied stylesheet URLs.
  if (!faces.some(face => face.family === 'Barlow') || !faces.some(face => face.family === 'Barlow Condensed')) {
    const response = await fetch(new URL('./barlow.css', import.meta.url), { credentials: 'omit' });
    if (!response.ok) throw new Error('The print fonts could not load. Reopen Gear Studio and try again.');
    css += '\n' + await response.text();
    faces = gearFontFaces(css, brand.font, props.fontData);
  }
  if (!faces.some(face => face.family === 'Barlow') || !faces.some(face => face.family === 'Barlow Condensed')) throw new Error('The print fonts could not load. Reopen Gear Studio and try again.');
  if (brand.font !== 'workwear' && !faces.some(face => face.family === FONTS[brand.font].family)) throw new Error('Your business font is still loading. Reopen Gear Studio in a moment.');
  const loaded = await Promise.all(faces.map(async face => {
    const font = new FontFace(face.family, `url(data:font/woff2;base64,${face.data}) format('woff2')`, { weight: String(face.weight), style: face.italic ? 'italic' : 'normal' });
    await font.load(); return font;
  }));
  return { css, loaded };
}
export async function renderGearPNG(svg, size) {
  const target = gearRasterSize(size);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), url = URL.createObjectURL(blob);
  const image = new Image();
  try {
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('The artwork image could not load. Please try again.')); image.src = url; });
    const canvas = document.createElement('canvas'); canvas.width = target.width; canvas.height = target.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser could not create a PNG. Try the SVG download.');
    context.clearRect(0, 0, target.width, target.height); context.drawImage(image, 0, 0, target.width, target.height);
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    // Release the large drawing buffer, particularly on small mobile devices.
    canvas.width = 1; canvas.height = 1;
    if (!png) throw new Error('This browser could not create a PNG. Try the SVG download.');
    return png;
  } finally { URL.revokeObjectURL(url); }
}
async function saveDownload(filename, blob, saveFile) {
  if (typeof saveFile === 'function') return saveFile(filename, blob, blob.type);
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = filename; link.rel = 'noopener'; document.body.append(link); link.click();
  setTimeout(() => { link.remove(); URL.revokeObjectURL(url); }, 6000);
  return { ok: true, how: 'browser' };
}

/** Open an isolated studio. onPreferenceChange(boolean) must persist the setting
 *  or throw; returning false / {ok:false,error?} also reports a failure.
 *  Return value: {close()}. Closing never cancels a server save already requested,
 *  but prevents stale UI updates and restores the original trigger's focus.
 */
export function openGearStudio(props = {}) {
  addStyle();
  const brand = normalizeGearBrand(props), previousFocus = props.returnFocus || document.activeElement;
  const uid = 'hbgear-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));
  const selection = { style: 'classic', color: brand.accent === '#245B45' ? 'natural' : 'charcoal', placement: 'compact', operator: brand.operatorUnlocked };
  let closed = false, busy = false, preferenceBusy = false, emailOptIn = props.emailOptIn === true, fontAssets = null;
  const ownedFonts = [];
  const dialog = element('dialog', 'hbgear'); dialog.dataset.gearTheme = brand.theme; dialog.setAttribute('aria-labelledby', uid + '-title');
  const inner = element('div', 'hbgear-inner'), header = element('header', 'hbgear-header'), heading = element('div');
  const eyebrowRow = element('div', 'hbgear-eyebrow-row');
  eyebrowRow.append(element('p', 'hbgear-eyebrow', 'YOUR BUSINESS. YOUR LOOK.'), element('span', 'hbgear-free-pill', 'Free logo & print files'));
  heading.append(eyebrowRow);
  const title = element('h2', 'hbgear-title', 'My Business Gear'); title.id = uid + '-title';
  const business = element('p', 'hbgear-business', brand.businessName); heading.append(title, business);
  const closeButton = button('×', 'hbgear-close'); closeButton.setAttribute('aria-label', 'Close My Business Gear');
  header.append(heading, closeButton); inner.append(header);
  inner.append(element('p', 'hbgear-intro', props.canShop === true && !brand.previewOnly ? 'Preview your logo on real gear. Download free print-ready PNG & SVG files anytime — parents can print them below.' : 'Preview your logo on real gear. Download free print-ready PNG & SVG files anytime.'));
  if (brand.previewOnly) inner.append(element('p', 'hbgear-draft-note', 'Preview from this device’s draft. A parent can open My Business Gear from their account for saved job milestones.'));

  const content = element('div', 'hbgear-content');
  const previewArea = element('section', 'hbgear-preview-area'); previewArea.setAttribute('aria-label', 'Gear previews');
  const previewGrid = element('div', 'hbgear-preview-grid'), previewCards = {};
  const photoBase = garment => garment === 'shirt' ? 'tee' : garment;
  for (const garment of ['shirt', 'hoodie', 'cap']) {
    const card = element('figure', 'hbgear-preview-card hbgear-preview-' + garment), stage = element('div', 'hbgear-garment hbgear-photo-stage');
    const photo = document.createElement('img');
    photo.className = 'hbgear-garment-photo';
    photo.alt = '';
    photo.decoding = 'async';
    photo.width = 720; photo.height = 720;
    const overlay = element('div', 'hbgear-art-overlay');
    stage.append(photo, overlay);
    const caption = element('figcaption', 'hbgear-preview-caption');
    caption.append(element('strong', '', garment === 'shirt' ? 'Heavyweight tee' : garment === 'hoodie' ? 'Pullover hoodie' : 'Work cap'));
    const placement = element('span', '', ''); caption.append(placement);
    card.append(stage, caption); previewGrid.append(card); previewCards[garment] = { card, photo, overlay, placement };
  }
  previewArea.append(previewGrid, element('p', 'hbgear-preview-note', 'Studio mockup previews only. Actual garment dye and print placement vary slightly by print shop.'));

  if (!brand.previewOnly) {
    const milestone = element('section', 'hbgear-milestone');
    const badge = element('div', 'hbgear-rank-symbol', brand.operatorUnlocked ? '★' : '3'); badge.setAttribute('aria-hidden', 'true');
    const copy = element('div', 'hbgear-rank-copy');
    copy.append(element('p', 'hbgear-eyebrow', brand.operatorUnlocked ? 'YOU EARNED THIS' : 'YOUR NEXT MILESTONE'));
    copy.append(element('h3', '', brand.operatorUnlocked ? 'Operator unlocked.' : 'Three jobs. Operator status.'));
    copy.append(element('p', '', brand.operatorUnlocked ? 'Three jobs marked Done by a parent. Your Operator design and badge are yours to keep. No purchase needed.' : `${Math.min(brand.completedJobs, 3)} of 3 jobs marked Done by a parent. Your free Operator design and badge unlock at three. No purchase needed.`));
    const progress = element('div', 'hbgear-progress'); progress.setAttribute('role', 'img'); progress.setAttribute('aria-label', `${Math.min(brand.completedJobs, 3)} of 3 jobs marked Done by a parent`);
    for (let index = 0; index < 3; index++) progress.append(element('span', index < brand.completedJobs || brand.operatorUnlocked ? 'is-complete' : ''));
    if (!brand.operatorUnlocked) copy.append(progress);
    milestone.append(badge, copy); previewArea.append(milestone);
  }

  const controls = element('section', 'hbgear-controls'); controls.setAttribute('aria-label', 'Personalize your gear');
  function fieldset(legend) { const field = element('fieldset', 'hbgear-field'); field.append(element('legend', '', legend)); controls.append(field); return field; }
  const styles = fieldset('1. Pick your style'), styleButtons = [], styleList = element('div', 'hbgear-style-list'); styles.append(styleList);
  for (const item of GEAR_STYLES) {
    const pick = button('', 'hbgear-style'); pick.dataset.gearStyle = item.id;
    const icon = element('span', 'hbgear-style-icon'); icon.setAttribute('aria-hidden', 'true');
    const iconSvg = item.id === 'classic'
      ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6" stroke-dasharray="2.5 2"/></svg>'
      : item.id === 'work-crew'
        ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 4h16v10l-8 7-8-7Z"/></svg>'
        : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M4 19 11 5h4L8 19Zm7 0 7-14h3.5l-7 14Z"/></svg>';
    showSVG(icon, iconSvg);
    const words = element('span'); words.append(element('strong', '', item.name), element('small', '', item.detail)); pick.append(icon, words);
    pick.addEventListener('click', () => { selection.style = item.id; render(); }); styleList.append(pick); styleButtons.push(pick);
  }
  const colors = fieldset('2. Choose a garment color'), colorList = element('div', 'hbgear-swatches'), colorButtons = [];
  colors.append(colorList); const colorName = element('p', 'hbgear-color-name'); colors.append(colorName);
  for (const item of GEAR_COLORS) {
    const pick = button('', 'hbgear-swatch'); pick.dataset.gearColor = item.id; pick.style.setProperty('--swatch', item.hex);
    pick.setAttribute('aria-label', item.name); pick.title = item.name; pick.append(element('span', 'hbgear-swatch-tick', '✓'));
    pick.addEventListener('click', () => { selection.color = item.id; render(); }); colorList.append(pick); colorButtons.push(pick);
  }
  const placements = fieldset('3. Place your design'), placementList = element('div', 'hbgear-segment'), placementButtons = []; placements.append(placementList);
  for (const [value, label] of [['compact', brand.previewOnly && brand.businessName === 'Taylor’s Yard Crew' ? 'Front chest design' : 'Front chest mark'], ['back', 'Large back design']]) {
    const pick = button(label); pick.dataset.gearPlacement = value; pick.addEventListener('click', () => { selection.placement = value; render(); });
    placementList.append(pick); placementButtons.push(pick);
  }
  if (brand.operatorUnlocked) {
    const label = element('label', 'hbgear-check'), check = document.createElement('input'); check.type = 'checkbox'; check.checked = true; check.dataset.gearOperator = 'true';
    label.append(check, element('span', '', 'Add my free Operator detail'));
    check.addEventListener('change', () => { selection.operator = check.checked; render(); }); controls.append(label);
  }
  content.append(previewArea, controls); inner.append(content);

  const downloads = element('section', 'hbgear-downloads'), downloadHeading = element('div', 'hbgear-section-heading');
  downloadHeading.append(element('h3', '', 'Keep your design'), element('p', '', 'Transparent artwork, ready to share with a printer.')); downloads.append(downloadHeading);
  const downloadGrid = element('div', 'hbgear-download-grid'), downloadButtons = [];
  for (const garment of ['shirt', 'hoodie', 'cap', ...(brand.operatorUnlocked ? ['badge'] : [])]) {
    const box = element('div', 'hbgear-download-card');
    box.append(element('h4', '', garment === 'shirt' ? 'Shirt artwork' : garment === 'hoodie' ? 'Hoodie artwork' : garment === 'cap' ? 'Cap artwork' : 'Your Operator badge'));
    const size = gearExportSize(garment), rSize = gearRasterSize(size);
    box.append(element('p', '', `${rSize.width.toLocaleString('en-US')} × ${rSize.height.toLocaleString('en-US')} px PNG · ${size.width.toLocaleString('en-US')} × ${size.height.toLocaleString('en-US')} px SVG`));
    const actions = element('div', 'hbgear-download-actions');
    for (const extension of ['png', 'svg']) {
      const action = button(extension === 'png' ? 'Download PNG' : 'Vector SVG', extension === 'png' ? 'hbgear-primary' : 'hbgear-secondary');
      action.setAttribute('aria-label', `Download ${garment} ${extension.toUpperCase()}`); action.dataset.gearDownload = garment + '-' + extension; action.disabled = true;
      action.addEventListener('click', () => download(garment, extension)); actions.append(action); downloadButtons.push(action);
    }
    box.append(actions); downloadGrid.append(box);
  }
  downloads.append(downloadGrid, element('p', 'hbgear-print-note', 'Cap files use one solid ink and bold lettering. PNG and SVG files are print artwork, not embroidery stitch files — ask your printer to digitize and check letter size before ordering.'));
  const status = element('p', 'hbgear-status', 'Preparing your print fonts…'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); downloads.append(status); inner.append(downloads);

  if (props.canShop === true && !brand.previewOnly) {
    const handoff = element('section', 'hbgear-handoff');
    const handoffHeading = element('div', 'hbgear-section-heading');
    handoffHeading.append(element('h3', '', 'Print this design'), element('p', '', 'Parent-only options · zero kid data sent'));
    handoff.append(handoffHeading);
    handoff.append(element('p', 'hbgear-handoff-copy', 'Download the PNG or SVG above, then upload it yourself at a local print shop or print-on-demand service. Hustle Builder sells nothing printed, adds no markup, and sends no account or child data when you open these links.'));
    const links = element('div', 'hbgear-print-links');
    for (const [key, label] of [['shirt', 'Tees at Printful ↗'], ['hoodie', 'Hoodies at Printful ↗'], ['printify', 'Youth blanks at Printify ↗'], ['cap', 'Embroidered caps at Printful ↗']]) {
      const link = document.createElement('a');
      link.className = 'hbgear-print-link';
      link.href = GEAR_PRINT_LINKS[key];
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.dataset.gearPrintLink = key;
      link.textContent = label;
      links.append(link);
    }
    const copyBtn = button('Copy print shop specs', 'hbgear-secondary');
    copyBtn.dataset.gearCopySpecs = 'true';
    const copyStatus = element('p', 'hbgear-handoff-status');
    copyStatus.setAttribute('role', 'status');
    copyBtn.addEventListener('click', async () => {
      const cloth = GEAR_COLORS.find(c => c.id === selection.color) || GEAR_COLORS[0];
      const styleObj = GEAR_STYLES.find(s => s.id === selection.style) || GEAR_STYLES[0];
      const specs = [
        `Business: ${brand.businessName}`,
        `Style: ${styleObj.name} · Garment color: ${cloth.name} (${cloth.hex})`,
        `Placement: ${selection.placement === 'back' ? 'Large back print (tee/hoodie)' : 'Left chest mark (tee) / Center chest (hoodie)'} · Cap: front crown, single-ink embroidery`,
        `Artwork files: Transparent PNG (4,000×4,000 px tee/hoodie/badge, 4,000×2,000 px cap) or embedded-font Vector SVG (4,500×4,500 px tee/hoodie/badge, 4,800×2,400 px cap)`,
        `Note: Please review sizing, color contrast, and embroidery digitization before production.`
      ].join('\n');
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(specs);
        else throw new Error('no clipboard');
        if (!closed) copyStatus.textContent = 'Print specs copied. Paste into an email or message to your print shop.';
      } catch {
        if (!closed) copyStatus.textContent = 'Could not copy automatically. Specs: ' + specs.replace(/\n/g, ' | ');
      }
    });
    const handoffActions = element('div', 'hbgear-handoff-actions');
    handoffActions.append(copyBtn);
    handoff.append(links, handoffActions, copyStatus);
    inner.append(handoff);
  }

  if (props.canManagePreference === true && !brand.previewOnly && typeof props.onPreferenceChange === 'function') {
    const preference = element('section', 'hbgear-preference'), label = element('label', 'hbgear-check'), input = document.createElement('input');
    input.type = 'checkbox'; input.checked = emailOptIn; input.dataset.gearEmailOptIn = 'true';
    const words = element('span'); words.append(element('strong', '', 'Email me when this business earns Operator'), element('small', '', 'Optional parent email about the three-job milestone and free gear designs. Turn it off any time. Turning it on after Operator is earned does not send a past milestone.'));
    label.append(input, words); const prefStatus = element('p', 'hbgear-preference-status'); prefStatus.setAttribute('role', 'status');
    input.addEventListener('change', async () => {
      if (preferenceBusy || closed) return;
      const desired = input.checked; preferenceBusy = true; input.disabled = true; prefStatus.textContent = 'Saving your preference…';
      try {
        const result = await props.onPreferenceChange(desired);
        if (result === false || result?.ok === false) throw new Error(result?.error || 'Your preference could not be saved.');
        if (closed) return;
        emailOptIn = desired; prefStatus.textContent = desired ? 'Milestone email is on for this business.' : 'Milestone email is off for this business.';
      } catch (error) {
        if (closed) return;
        input.checked = emailOptIn; prefStatus.textContent = 'Could not save this change. ' + (error instanceof Error ? error.message : 'Please try again.');
      } finally { preferenceBusy = false; if (!closed) input.disabled = false; }
    });
    preference.append(label, prefStatus); inner.append(preference);
  }
  dialog.append(inner); document.body.append(dialog);

  function render() {
    if (closed) return;
    const lightCloth = selection.color === 'white' || selection.color === 'natural';
    for (const garment of ['shirt', 'hoodie', 'cap']) {
      const slot = previewCards[garment];
      const nextSrc = new URL(`./v5/gear/${photoBase(garment)}-${selection.color}.webp`, import.meta.url).href;
      if (slot.photo.getAttribute('src') !== nextSrc) slot.photo.src = nextSrc;
      const clothObj = GEAR_COLORS.find(item => item.id === selection.color) || GEAR_COLORS[0];
      slot.photo.alt = `${clothObj.name} ${garment === 'shirt' ? 'heavyweight tee' : garment === 'hoodie' ? 'pullover hoodie' : 'work cap'} with ${brand.businessName}`;
      slot.overlay.className = 'hbgear-art-overlay is-' + garment + (garment !== 'cap' ? ' is-' + selection.placement : '') + (lightCloth ? ' is-light-fabric' : ' is-dark-fabric');
      const art = artworkContent(brand, normalizeSelection({ ...selection, garment }));
      showSVG(slot.overlay, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${art.viewBox}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${art.content}</svg>`);
      slot.placement.textContent = garment === 'cap'
        ? 'Front crown · single-ink embroidery'
        : selection.placement === 'back'
          ? 'Large back print'
          : garment === 'hoodie'
            ? 'Center chest print'
            : 'Left chest mark';
    }
    for (const pick of styleButtons) pick.setAttribute('aria-pressed', String(pick.dataset.gearStyle === selection.style));
    for (const pick of colorButtons) pick.setAttribute('aria-pressed', String(pick.dataset.gearColor === selection.color));
    for (const pick of placementButtons) pick.setAttribute('aria-pressed', String(pick.dataset.gearPlacement === selection.placement));
    const cloth = GEAR_COLORS.find(item => item.id === selection.color); colorName.textContent = cloth.name + ' · ink contrast adjusts automatically';
  }
  // Lazy-warm swatch photos only when the parent interacts with color choices.
  const warmedColors = new Set([selection.color]);
  function warmColor(colorId) {
    if (closed || warmedColors.has(colorId) || typeof Image !== 'function') return;
    warmedColors.add(colorId);
    for (const g of ['tee', 'hoodie', 'cap']) {
      const pre = new Image(); pre.decoding = 'async'; pre.src = new URL(`./v5/gear/${g}-${colorId}.webp`, import.meta.url).href;
    }
  }
  for (const pick of colorButtons) {
    const cid = pick.dataset.gearColor;
    pick.addEventListener('pointerenter', () => warmColor(cid), { once: true });
    pick.addEventListener('focus', () => warmColor(cid), { once: true });
  }
  async function download(garment, extension) {
    if (closed || busy || !fontAssets) return;
    busy = true; for (const action of downloadButtons) action.disabled = true;
    status.textContent = 'Preparing your ' + garment + ' ' + extension.toUpperCase() + '…';
    // Capture the selection so clicks while rendering cannot mix two designs.
    const chosen = { ...selection, garment, fontCss: fontAssets.css, fontData: props.fontData };
    try {
      const svg = buildGearArtworkSVG(brand, chosen);
      const blob = extension === 'svg' ? new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }) : await renderGearPNG(svg, gearExportSize(garment));
      if (closed) return;
      const result = await saveDownload(gearFilename(brand, chosen, extension), blob, props.saveFile);
      if (closed) return;
      if (result?.ok === false) status.textContent = result.declined ? 'Download canceled. Your design is still here.' : 'The file could not be saved. Please try again.';
      else status.textContent = `${garment === 'badge' ? 'Operator badge' : garment === 'hoodie' ? 'Hoodie artwork' : garment === 'cap' ? 'Cap artwork' : 'Shirt artwork'} download prepared. Check your downloads or save prompt.`;
    } catch (error) { if (!closed) status.textContent = error instanceof Error ? error.message : 'The download could not be prepared. Please try again.'; }
    finally { busy = false; if (!closed) for (const action of downloadButtons) action.disabled = false; }
  }
  function close() {
    if (closed) return;
    closed = true;
    if (dialog.open) dialog.close(); dialog.remove();
    for (const font of ownedFonts) document.fonts.delete(font);
    if (previousFocus?.isConnected && typeof previousFocus.focus === 'function') previousFocus.focus({ preventScroll: true });
    if (typeof props.onClose === 'function') props.onClose();
  }
  closeButton.addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('close', close);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  });
  render(); dialog.showModal(); closeButton.focus({ preventScroll: true });
  loadFonts(props, brand).then(assets => {
    if (closed) return;
    fontAssets = assets;
    for (const font of assets.loaded) { document.fonts.add(font); ownedFonts.push(font); }
    render(); for (const action of downloadButtons) action.disabled = false;
    status.textContent = 'Your artwork is ready. Downloads contain the design with a transparent background.';
  }).catch(error => { if (!closed) status.textContent = error instanceof Error ? error.message : 'The print fonts could not load. Reopen Gear Studio and try again.'; });
  return Object.freeze({ close });
}

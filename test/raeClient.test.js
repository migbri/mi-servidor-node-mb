import assert from 'node:assert/strict';
import test from 'node:test';

import { buildRaeUrl, normalizeSearchTerm, parseRaeHtml } from '../src/raeClient.js';

const html = `
<!doctype html>
<html lang="es">
  <head>
    <meta property="og:title" content="casa | Diccionario de la lengua española">
  </head>
  <body>
    <h1>casa</h1>
    <div class="n2 c-text-intro">Del <abbr title="latín">lat.</abbr> <em>casa</em> 'choza'.</div>
    <ol class="c-definitions">
      <li id="abc" class="j">
        <div class="c-definitions__item" role="definition">
          <div>
            <span class="n_acep">1. </span>
            <abbr class="d" title="nombre femenino">f.</abbr>
            Edificio para habitar.
            <span class="h">Una casa de ocho plantas.</span>
          </div>
          <div class="c-definitions__item-footer">
            <div class="c-word-list">
              <ul class="c-word-list__items" role="list">
                <li>
                  <span><span class="sin">vivienda</span></span>,
                  <span><span class="sin">hogar</span></span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </li>
      <li id="def" class="j">
        <div class="c-definitions__item" role="definition">
          <div>
            <span class="n_acep">2. </span>
            <abbr class="d" title="nombre femenino">f.</abbr>
            Edificio de una o pocas plantas destinado a vivienda unifamiliar.
          </div>
        </div>
      </li>
    </ol>
  </body>
</html>`;

test('normaliza y valida términos de búsqueda', () => {
  assert.equal(normalizeSearchTerm('  árbol  '), 'árbol');
  assert.equal(buildRaeUrl('casa'), 'https://dle.rae.es/casa');
  assert.throws(() => normalizeSearchTerm('   '), /Debes indicar/);
});

test('parsea una página del DLE en una respuesta JSON', () => {
  const result = parseRaeHtml(html, {
    requestedWord: 'casa',
    sourceUrl: 'https://dle.rae.es/casa',
  });

  assert.deepEqual(result, {
    word: 'casa',
    source: 'https://dle.rae.es/casa',
    etymology: "Del lat. casa 'choza'.",
    definitions: [
      {
        number: 1,
        partOfSpeech: 'f.',
        definition: 'Edificio para habitar. Una casa de ocho plantas.',
        synonyms: ['vivienda', 'hogar'],
      },
      {
        number: 2,
        partOfSpeech: 'f.',
        definition: 'Edificio de una o pocas plantas destinado a vivienda unifamiliar.',
        synonyms: [],
      },
    ],
  });
});

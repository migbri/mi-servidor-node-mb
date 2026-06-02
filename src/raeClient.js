import * as cheerio from 'cheerio';

const RAE_BASE_URL = 'https://dle.rae.es';
const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36';

export class RaeLookupError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = 'RaeLookupError';
    this.statusCode = statusCode;
  }
}

export function normalizeSearchTerm(term) {
  const normalized = String(term ?? '').trim();

  if (!normalized) {
    throw new RaeLookupError('Debes indicar una palabra para consultar.', 400);
  }

  if (normalized.length > 80) {
    throw new RaeLookupError('La palabra no puede superar 80 caracteres.', 400);
  }

  return normalized;
}

export function buildRaeUrl(term) {
  return `${RAE_BASE_URL}/${encodeURIComponent(normalizeSearchTerm(term))}`;
}

export async function lookupRaeTerm(term, options = {}) {
  const word = normalizeSearchTerm(term);
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;

  if (!fetchImpl) {
    throw new RaeLookupError('Este entorno no tiene fetch disponible.', 500);
  }

  const sourceUrl = buildRaeUrl(word);
  const response = await fetchImpl(sourceUrl, {
    headers: {
      accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'accept-language': 'es-ES,es;q=0.9,en;q=0.8',
      'user-agent': options.userAgent ?? DEFAULT_USER_AGENT,
    },
  });

  if (response.status === 404) {
    throw new RaeLookupError(`No se encontró "${word}" en el DLE.`, 404);
  }

  if (!response.ok) {
    throw new RaeLookupError(
      `La RAE respondió con estado ${response.status}.`,
      502,
    );
  }

  const html = await response.text();
  const entry = parseRaeHtml(html, { requestedWord: word, sourceUrl });

  if (entry.definitions.length === 0) {
    throw new RaeLookupError(`No se encontraron acepciones para "${word}".`, 404);
  }

  return entry;
}

export function parseRaeHtml(html, { requestedWord, sourceUrl } = {}) {
  const $ = cheerio.load(html);
  const titleWord = cleanText(
    $('h1').first().text() || $('meta[property="og:title"]').attr('content'),
  )
    .split('|')[0]
    .trim();
  const word = titleWord || requestedWord;
  const etymology = cleanText($('.n2.c-text-intro').first().text());
  const definitions = [];

  $('ol.c-definitions > li.j').each((_, element) => {
    const item = parseDefinitionItem($, element);

    if (item) {
      definitions.push(item);
    }
  });

  return {
    word,
    source: sourceUrl,
    etymology: etymology || null,
    definitions,
  };
}

function parseDefinitionItem($, element) {
  const item = $(element);
  const definitionNode = item.find('.c-definitions__item[role="definition"]').first();
  const contentNode = definitionNode.children('div').first().clone();

  if (contentNode.length === 0) {
    return null;
  }

  const numberText = cleanText(contentNode.find('.n_acep').first().text()).replace(
    /\.$/,
    '',
  );
  const number = Number.parseInt(numberText, 10);
  const partOfSpeech = cleanText(contentNode.find('abbr.d').first().text());

  contentNode.find('.n_acep').remove();
  contentNode.find('abbr.d').remove();

  const definition = cleanText(contentNode.text());

  if (!definition) {
    return null;
  }

  return {
    number: Number.isNaN(number) ? null : number,
    partOfSpeech: partOfSpeech || null,
    definition,
    synonyms: item
      .find('.c-word-list .sin')
      .map((_, synonym) => cleanText($(synonym).text()))
      .get()
      .filter(Boolean),
  };
}

function cleanText(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

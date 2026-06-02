# API RAE con Node.js

Servidor Express que consulta el Diccionario de la lengua española de la RAE
(`https://dle.rae.es`) y devuelve una respuesta JSON con definiciones,
categoría gramatical, etimología y sinónimos cuando están disponibles.

> Nota: la RAE no ofrece aquí una API pública oficial. Este ejemplo consulta y
> parsea la página pública del DLE, por lo que debes usarlo con moderación y
> respetar las condiciones de uso del sitio.

## Instalación

```bash
npm install
```

## Ejecutar

```bash
npm start
```

Por defecto la API queda disponible en `http://localhost:3000`.

## Endpoints

### Salud

```http
GET /health
```

Respuesta:

```json
{
  "ok": true
}
```

### Consultar una palabra en la RAE

```http
GET /api/rae/casa
```

Ejemplo de respuesta:

```json
{
  "word": "casa",
  "source": "https://dle.rae.es/casa",
  "etymology": "Del lat. casa 'choza'.",
  "definitions": [
    {
      "number": 1,
      "partOfSpeech": "f.",
      "definition": "Edificio para habitar. Una casa de ocho plantas.",
      "synonyms": ["vivienda", "inmueble", "domicilio"]
    }
  ]
}
```

## Desarrollo

```bash
npm run dev
```

## Pruebas

```bash
npm test
```
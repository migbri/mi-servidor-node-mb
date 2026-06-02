# JobHunterAI - Agente de busqueda y filtrado de ofertas laborales en n8n

Este documento explica como usar el workflow importable `workflows/JobHunterAI.n8n.json` y que hace cada paso.

> Nota critica sobre LinkedIn: LinkedIn no ofrece una API publica simple para buscar ofertas laborales. Este workflow esta preparado para consumir un endpoint compatible configurado en `LINKEDIN_JOBS_API_URL`, que puede ser una API autorizada de partner, un proveedor de terceros/proxy o una API interna propia. Evita scraping no autorizado y revisa terminos de servicio y normativa de datos antes de automatizar busquedas.

## Archivos incluidos

- `workflows/JobHunterAI.n8n.json`: workflow listo para importar en n8n.
- `.env.example`: plantilla de variables de entorno necesarias.
- `docs/jobhunterai-paso-a-paso.md`: esta guia de configuracion y uso.

## Campos exportados

El workflow exporta a Google Sheets estos campos:

1. `job_id`
2. `titulo_puesto`
3. `empresa`
4. `ubicacion`
5. `url`
6. `fecha_publicacion`
7. `nivel_experiencia`
8. `tipo_empleo`
9. `salario`
10. `habilidades_coincidentes`
11. `score_habilidades`
12. `descripcion_resumen`
13. `estado`
14. `fecha_descubrimiento`

El campo `estado` queda como `New` por defecto. En Google Sheets puedes cambiarlo manualmente a `Aplicada`, `Interesado` o `Descartada`.

## Paso 1: Preparar variables de entorno en n8n

Configura estas variables en el servidor o contenedor donde corre n8n:

```bash
LINKEDIN_JOBS_API_URL=https://api.example.com/linkedin/jobs/search
LINKEDIN_API_KEY=tu_api_key
LINKEDIN_API_SECRET=tu_api_secret
GOOGLE_SHEET_ID=id_de_tu_google_sheet
USER_EMAIL=tu_email@example.com
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=notificaciones@example.com
SMTP_PASS=tu_password_smtp
SMTP_FROM="JobHunterAI <notificaciones@example.com>"
```

Que se hace en este paso:

- Se separan las credenciales del workflow para cumplir seguridad y mantenibilidad.
- `LINKEDIN_JOBS_API_URL` apunta al proveedor que devuelve ofertas en formato JSON.
- `GOOGLE_SHEET_ID` indica donde se guardaran las ofertas filtradas.
- Las variables SMTP permiten enviar el correo con nuevas ofertas.

## Paso 2: Crear Google Sheet de almacenamiento/exportacion

1. Crea una hoja de calculo en Google Sheets.
2. Crea una pestana llamada `Ofertas`.
3. En la primera fila, agrega los encabezados listados en "Campos exportados".
4. Copia el ID del documento desde la URL y usalo como `GOOGLE_SHEET_ID`.

Que se hace en este paso:

- Google Sheets funciona como exportacion legible y como mini base de datos operativa.
- El usuario puede revisar resultados y cambiar `estado` sin crear una interfaz adicional.

## Paso 3: Importar el workflow en n8n

1. Abre n8n.
2. Ve a **Workflows**.
3. Selecciona **Import from file**.
4. Importa `workflows/JobHunterAI.n8n.json`.
5. Guarda el workflow importado.

Que se hace en este paso:

- n8n crea el flujo `JobHunterAI` con nodos ya conectados.
- El workflow queda inactivo por defecto para que puedas revisar parametros antes de programarlo.

## Paso 4: Configurar credenciales de Google Sheets y SMTP

1. Abre el nodo `Google Sheets - Append Ofertas`.
2. Selecciona o crea una credencial OAuth2 de Google Sheets.
3. Abre el nodo `Email - Notificar Nuevas Ofertas`.
4. Selecciona o crea una credencial SMTP.
5. Guarda el workflow.

Que se hace en este paso:

- n8n usa su gestor de credenciales para tokens OAuth y SMTP.
- El workflow no contiene contrasenas ni secretos reales.

## Paso 5: Ajustar parametros de busqueda

Abre el nodo `Set - Parametros de Busqueda` y cambia los valores:

| Parametro | Ejemplo | Que controla |
| --- | --- | --- |
| `keywords` | `Desarrollador Backend` | Palabras clave principales |
| `location` | `Remoto` | Ubicacion objetivo |
| `job_type` | `Full-time` | Tipo de empleo |
| `experience_level` | `Mid-Senior level` | Nivel de experiencia |
| `salary_min` | `60000` | Salario minimo opcional |
| `salary_max` | `80000` | Salario maximo opcional |
| `posted_date` | `Past week` | Antiguedad maxima de la oferta |
| `exclude_companies` | `Acme Corp, Globex Corporation` | Empresas a excluir |
| `negative_keywords` | `sales, ventas, comercial, junior` | Palabras que descartan ofertas |
| `user_skills` | `Python, Django, REST API, PostgreSQL, AWS` | Habilidades del perfil |
| `max_pages` | `2` | Maximo de paginas a consultar |
| `min_skill_matches` | `1` | Minimo de skills requeridas para pasar filtro |

Que se hace en este paso:

- El usuario personaliza la busqueda sin tocar codigo.
- Las listas se escriben separadas por coma y luego el workflow las convierte a arrays.

## Paso 6: Validacion de parametros

Nodo: `Code - Validar Parametros`

Que hace:

- Limpia espacios.
- Convierte `exclude_companies`, `negative_keywords` y `user_skills` en listas.
- Convierte salarios y limites numericos.
- Limita `max_pages` entre 1 y 10 para evitar ejecuciones excesivas.

## Paso 7: Crear paginas de busqueda

Nodo: `Code - Crear Paginas de Busqueda`

Que hace:

- Genera un item por pagina.
- Cada item incluye los mismos filtros y un par `page`/`limit`.
- Permite que el nodo HTTP consulte resultados paginados.

## Paso 8: Buscar ofertas en LinkedIn Jobs o proveedor compatible

Nodo: `HTTP - Buscar Jobs LinkedIn/Proxy`

Que hace:

- Ejecuta una peticion `GET` a `LINKEDIN_JOBS_API_URL`.
- Envia como query params: keywords, location, job type, experience level, salary, posted date, page y limit.
- Envia `Authorization: Bearer <LINKEDIN_API_KEY>` y `X-API-Key`.
- Reintenta hasta 3 veces si hay fallos temporales.
- Continua el workflow si una pagina falla, para no perder las demas paginas.

Respuesta esperada:

El workflow acepta respuestas comunes como:

```json
{
  "jobs": [
    {
      "id": "123",
      "title": "Backend Developer",
      "companyName": "Example Corp",
      "location": "Remoto",
      "url": "https://...",
      "description": "Python, Django, PostgreSQL...",
      "postedDate": "2026-06-01",
      "experienceLevel": "Mid-Senior level",
      "jobType": "Full-time",
      "salaryRange": "60000-80000 EUR"
    }
  ]
}
```

Tambien intenta leer arrays en `data.jobs`, `data.items`, `data.results`, `items`, `results` o `elements`.

## Paso 9: Normalizar ofertas

Nodo: `Code - Normalizar Ofertas`

Que hace:

- Convierte campos variables del proveedor a un formato unico:
  - `id`
  - `title`
  - `company`
  - `location`
  - `url`
  - `posted_date`
  - `experience_level`
  - `job_type`
  - `salary`
  - `description`
- Limpia HTML de las descripciones.
- Genera un ID estable si el proveedor no entrega uno.
- Descarta resultados sin titulo o empresa.

## Paso 10: Filtrar, puntuar y deduplicar

Nodo: `Code - Filtrar Puntuar Deduplicar`

Que hace:

- Lee el almacenamiento estatico global de n8n (`$getWorkflowStaticData('global')`).
- Omite ofertas ya vistas por `job.id`.
- Excluye empresas que coincidan con `exclude_companies`.
- Excluye ofertas cuyo titulo, empresa o descripcion contengan `negative_keywords`.
- Busca coincidencias de `user_skills` en el texto de la oferta.
- Calcula:
  - `matched_skills`
  - `skill_match_count`
  - `skill_score`
- Solo deja pasar ofertas que cumplan `min_skill_matches`.
- Marca IDs procesados para evitar duplicados en ejecuciones posteriores.

Limitacion importante:

- La deduplicacion con static data es sencilla y funciona bien para un primer MVP.
- Si necesitas auditoria completa, multiples usuarios o estados robustos, cambia este paso por PostgreSQL, SQLite o una lectura previa desde Google Sheets.

## Paso 11: Comprobar si hay ofertas nuevas

Nodo: `IF - Hay Ofertas Nuevas`

Que hace:

- Verifica que cada item tenga `id`.
- Si no hay items tras el filtro, no se exporta ni se notifica nada.
- Si hay ofertas nuevas, continua al bloque de exportacion.

## Paso 12: Preparar filas para exportacion

Nodo: `Code - Preparar Filas Exportacion`

Que hace:

- Renombra campos a nombres legibles en espanol.
- Recorta `descripcion_resumen` a 500 caracteres.
- Convierte `matched_skills` a texto separado por comas.
- Agrega `estado = New`.

## Paso 13: Exportar a Google Sheets

Nodo: `Google Sheets - Append Ofertas`

Que hace:

- Inserta una fila por cada oferta filtrada.
- Usa la pestana `Ofertas`.
- Usa `GOOGLE_SHEET_ID` desde variables de entorno.

Como usar estados:

- `New`: recien encontrada.
- `Interesado`: quieres revisarla.
- `Aplicada`: ya aplicaste.
- `Descartada`: no es relevante.

## Paso 14: Crear resumen de notificacion

Nodo: `Code - Crear Resumen Email`

Que hace:

- Agrupa las ofertas exportadas.
- Crea asunto, HTML y texto plano.
- Incluye titulo, empresa, ubicacion, skills coincidentes y link.

## Paso 15: Enviar email

Nodo: `Email - Notificar Nuevas Ofertas`

Que hace:

- Envia un correo a `USER_EMAIL`.
- Usa las credenciales SMTP configuradas en n8n.
- Solo se ejecuta cuando hubo ofertas nuevas.

## Paso 16: Programar ejecucion automatica

Nodo: `Schedule Trigger - Diario 08:00`

Que hace:

- Ejecuta el workflow todos los dias a las 08:00 en la zona horaria del workflow.
- Puedes cambiar la expresion cron. Ejemplos:
  - Diario 08:00: `0 8 * * *`
  - Lunes a viernes 09:00: `0 9 * * 1-5`
  - Cada lunes 08:00: `0 8 * * 1`

## Paso 17: Prueba manual

1. Desactiva temporalmente el nodo de email si no quieres recibir correos durante pruebas.
2. Ejecuta `Manual Trigger`.
3. Revisa la salida de cada nodo:
   - HTTP debe devolver JSON.
   - Normalizacion debe devolver ofertas uniformes.
   - Filtrado debe devolver solo ofertas relevantes.
   - Google Sheets debe recibir filas.
4. Ajusta filtros en `Set - Parametros de Busqueda`.

Que se hace en este paso:

- Se valida que proveedor, credenciales, filtros y exportacion funcionen antes de activar la programacion.

## Como escalar el agente

### Agregar nuevas fuentes

Para Indeed, Glassdoor u otra fuente:

1. Duplica el bloque HTTP.
2. Cambia URL, headers y query params.
3. Conecta la salida al nodo `Code - Normalizar Ofertas`.
4. Asegurate de mapear campos equivalentes.

El punto clave es mantener la normalizacion como contrato comun.

### Mejorar NLP

El filtrado actual usa coincidencia de texto y regex. Para NLP:

1. Inserta un nodo HTTP hacia OpenAI, Hugging Face u otro proveedor.
2. Envia titulo + descripcion + skills del usuario.
3. Devuelve una puntuacion semantica.
4. Combina esa puntuacion con `skill_score`.

### Cambiar almacenamiento

Para mayor robustez:

- PostgreSQL: tabla `job_offers` con `job_id` unico.
- SQLite: suficiente para un n8n self-hosted pequeno.
- Google Sheets: practico para MVP y revision manual.

## Riesgos y consideraciones

- LinkedIn puede restringir automatizaciones no autorizadas.
- APIs de terceros pueden cambiar el esquema de respuesta.
- La deduplicacion por static data depende del workflow y de la instancia n8n.
- La coincidencia de habilidades por palabra clave puede generar falsos positivos o negativos.
- Si activas muchas paginas o ejecuciones frecuentes, puedes alcanzar limites del proveedor.

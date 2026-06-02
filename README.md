# JobHunterAI

Agente de busqueda y filtrado de ofertas laborales para n8n.

## Contenido

- `workflows/JobHunterAI.n8n.json`: workflow importable en n8n.
- `docs/jobhunterai-paso-a-paso.md`: guia paso a paso en espanol.
- `.env.example`: variables de entorno necesarias para API, Google Sheets y SMTP.

## Uso rapido

1. Configura las variables de entorno tomando como base `.env.example`.
2. Importa `workflows/JobHunterAI.n8n.json` en n8n.
3. Configura credenciales de Google Sheets y SMTP.
4. Ajusta filtros en el nodo `Set - Parametros de Busqueda`.
5. Ejecuta el `Manual Trigger` para probar.
6. Activa el workflow para que corra con el `Schedule Trigger`.

Consulta la guia completa en `docs/jobhunterai-paso-a-paso.md`.
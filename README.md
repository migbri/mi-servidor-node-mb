# Agente de consulta RUES

Este proyecto contiene un script en Python que automatiza consultas publicas en
https://www.rues.org.co/ y guarda los resultados en un archivo Excel.

El agente:

- Entra a RUES.
- Cierra el popup inicial si aparece.
- Busca cada cedula/NIT del archivo de entrada.
- Extrae:
  - `Cámara de Comercio`
  - `Estado de la matrícula`
  - `Fecha de renovación`
  - `Identificación`
  - `Propietario / Establecimiento`
  - `Actividad económica`
- Guarda los datos en `resultado.xlsx`.
- Si falta un dato o boton, deja el campo vacio y continua.
- Por defecto procesa maximo 100 registros por ejecucion y espera 36 segundos
  entre consultas para aproximarse a 100 registros por hora.

## Requisitos

- Python 3.10 o superior.
- Acceso a internet.
- No se requiere usuario ni contraseña para RUES.

## Instalacion

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium
```

En Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
playwright install chromium
```

## Archivo de entrada

Prepare un archivo con los clientes a consultar. Puede ser `.xlsx`, `.csv` o
`.txt`.

Ejemplo CSV:

```csv
cedula
123456789
987654321
```

Tambien se incluye una plantilla en:

```text
ejemplos/clientes.csv
```

El script detecta columnas llamadas `cedula`, `cédula`, `identificación`,
`identificacion`, `documento`, `nit`, `numero` o `número`.

## Archivo de salida

Por defecto se crea o actualiza:

```text
resultado.xlsx
```

La hoja se llama `Resultado` y contiene estas columnas:

```text
Cámara de Comercio
Estado de la matrícula
Fecha de renovación
Identificación
Propietario / Establecimiento
Actividad económica
```

Si ya tiene un Excel `resultado.xlsx` con encabezados creados, el agente lo
respeta y agrega solamente los encabezados faltantes.

Si quiere guardar tambien el numero usado en cada busqueda, puede agregar una
columna de trazabilidad con:

```bash
python scripts/rues_scraper.py --input clientes.xlsx --include-query-column
```

## Ejecucion

Ejemplo usando el CSV incluido:

```bash
python scripts/rues_scraper.py --input ejemplos/clientes.csv --output resultado.xlsx
```

Ejemplo usando un Excel propio:

```bash
python scripts/rues_scraper.py --input "/ruta/a/clientes.xlsx" --output "/ruta/a/resultado.xlsx"
```

En Windows, si el archivo esta en Documentos:

```powershell
python scripts\rues_scraper.py --input "$env:USERPROFILE\Documents\clientes.xlsx" --output "$env:USERPROFILE\Documents\resultado.xlsx"
```

## Opciones utiles

Procesar menos registros:

```bash
python scripts/rues_scraper.py --input clientes.xlsx --limit 20
```

Ver el navegador mientras trabaja, util para validar selectores:

```bash
python scripts/rues_scraper.py --input clientes.xlsx --headed --slow-mo 300
```

Procesar sin espera entre consultas, solo para pruebas cortas:

```bash
python scripts/rues_scraper.py --input clientes.xlsx --delay 0 --limit 2
```

Volver a consultar numeros que ya aparecen en el Excel de resultado:

```bash
python scripts/rues_scraper.py --input clientes.xlsx --no-skip-existing
```

## Programarlo 3 veces por semana

En Linux/macOS puede usar `cron`. Ejemplo: lunes, miercoles y viernes a las
8:00 a. m.

```cron
0 8 * * 1,3,5 cd /ruta/al/proyecto && /ruta/al/proyecto/.venv/bin/python scripts/rues_scraper.py --input /ruta/clientes.xlsx --output /ruta/resultado.xlsx
```

En Windows puede usar el "Programador de tareas" y configurar una accion que
ejecute:

```text
Programa: C:\ruta\al\proyecto\.venv\Scripts\python.exe
Argumentos: C:\ruta\al\proyecto\scripts\rues_scraper.py --input C:\ruta\clientes.xlsx --output C:\ruta\resultado.xlsx
Iniciar en: C:\ruta\al\proyecto
```

## Notas

- La automatizacion depende de la estructura visual de RUES. Si la pagina cambia
  textos o botones, puede requerir un ajuste de selectores.
- El agente escribe directamente en Excel; no usa copiar/pegar manual porque es
  mas estable.
- Si RUES empieza a mostrar captcha, bloqueos o limitaciones, el script debe
  detenerse y revisarse para cumplir las condiciones del sitio.
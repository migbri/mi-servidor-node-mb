#!/usr/bin/env python3
"""
Agente de consulta para RUES.

Lee numeros de cedula/NIT desde CSV, TXT o Excel, consulta https://www.rues.org.co/
con Playwright y escribe los campos encontrados en un archivo resultado.xlsx.
"""

from __future__ import annotations

import argparse
import asyncio
import csv
import logging
import re
import sys
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

from openpyxl import Workbook, load_workbook
from playwright.async_api import (
    Browser,
    Error as PlaywrightError,
    Page,
    TimeoutError as PlaywrightTimeoutError,
    async_playwright,
)


RUES_URL = "https://www.rues.org.co/"
DEFAULT_DELAY_SECONDS = 36.0
DEFAULT_LIMIT = 100
DEFAULT_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/120.0.0.0 Safari/537.36"
)

QUERY_COLUMN = "Numero consultado"

OUTPUT_COLUMNS = [
    "Cámara de Comercio",
    "Estado de la matrícula",
    "Fecha de renovación",
    "Identificación",
    "Propietario / Establecimiento",
    "Actividad económica",
]

INPUT_HEADER_ALIASES = {
    "cedula",
    "cédula",
    "numero",
    "número",
    "numero consultado",
    "número consultado",
    "identificacion",
    "identificación",
    "documento",
    "nit",
}


@dataclass
class RuesRecord:
    numero_consultado: str
    camara_comercio: str = ""
    estado_matricula: str = ""
    fecha_renovacion: str = ""
    identificacion: str = ""
    propietario_establecimiento: str = ""
    actividad_economica: str = ""
    error: str = ""

    def to_values(self, include_query_column: bool = False) -> dict[str, str]:
        values = {
            "Cámara de Comercio": self.camara_comercio,
            "Estado de la matrícula": self.estado_matricula,
            "Fecha de renovación": self.fecha_renovacion,
            "Identificación": self.identificacion,
            "Propietario / Establecimiento": self.propietario_establecimiento,
            "Actividad económica": self.actividad_economica,
        }
        if include_query_column:
            return {QUERY_COLUMN: self.numero_consultado, **values}
        return values


def normalize(value: object) -> str:
    text = "" if value is None else str(value)
    text = unicodedata.normalize("NFKD", text)
    text = "".join(char for char in text if not unicodedata.combining(char))
    return re.sub(r"\s+", " ", text).strip().lower()


def clean_cell(value: object) -> str:
    if value is None:
        return ""
    text = str(value).strip()
    if text.endswith(".0") and text[:-2].isdigit():
        return text[:-2]
    return text


def unique_preserving_order(values: Iterable[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for value in values:
        value = clean_cell(value)
        if not value:
            continue
        key = normalize(value)
        if key in seen:
            continue
        seen.add(key)
        result.append(value)
    return result


def read_input_numbers(path: Path, sheet_name: str | None = None) -> list[str]:
    if not path.exists():
        raise FileNotFoundError(f"No existe el archivo de entrada: {path}")

    suffix = path.suffix.lower()
    if suffix in {".txt", ".list"}:
        return unique_preserving_order(path.read_text(encoding="utf-8").splitlines())

    if suffix == ".csv":
        with path.open(newline="", encoding="utf-8-sig") as csv_file:
            rows = list(csv.reader(csv_file))
        return unique_preserving_order(_numbers_from_table(rows))

    if suffix in {".xlsx", ".xlsm"}:
        workbook = load_workbook(path, read_only=True, data_only=True)
        try:
            worksheet = workbook[sheet_name] if sheet_name else workbook.active
            rows = [[clean_cell(cell) for cell in row] for row in worksheet.iter_rows(values_only=True)]
            return unique_preserving_order(_numbers_from_table(rows))
        finally:
            workbook.close()

    raise ValueError("El archivo de entrada debe ser .xlsx, .xlsm, .csv o .txt")


def _numbers_from_table(rows: list[list[object]]) -> list[str]:
    rows = [row for row in rows if any(clean_cell(cell) for cell in row)]
    if not rows:
        return []

    header = [normalize(cell) for cell in rows[0]]
    header_index = next(
        (index for index, title in enumerate(header) if title in {normalize(item) for item in INPUT_HEADER_ALIASES}),
        None,
    )

    if header_index is None:
        return [clean_cell(row[0]) for row in rows if row]

    return [clean_cell(row[header_index]) for row in rows[1:] if len(row) > header_index]


def output_columns(include_query_column: bool = False) -> list[str]:
    if include_query_column:
        return [QUERY_COLUMN, *OUTPUT_COLUMNS]
    return OUTPUT_COLUMNS


def ensure_output_workbook(
    path: Path,
    sheet_name: str,
    include_query_column: bool = False,
) -> tuple[Workbook, dict[str, int]]:
    required_columns = output_columns(include_query_column)
    if path.exists():
        workbook = load_workbook(path)
        worksheet = workbook[sheet_name] if sheet_name in workbook.sheetnames else workbook.active
    else:
        workbook = Workbook()
        worksheet = workbook.active
        worksheet.title = sheet_name

    header_values = [clean_cell(cell.value) for cell in worksheet[1]]
    if not any(header_values):
        for column_index, title in enumerate(required_columns, start=1):
            worksheet.cell(row=1, column=column_index, value=title)
    else:
        normalized_headers = {normalize(value): index for index, value in enumerate(header_values, start=1)}
        next_column = len(header_values) + 1
        for title in required_columns:
            if normalize(title) not in normalized_headers:
                worksheet.cell(row=1, column=next_column, value=title)
                normalized_headers[normalize(title)] = next_column
                next_column += 1

    raw_headers = {
        normalize(cell.value): index
        for index, cell in enumerate(worksheet[1], start=1)
        if clean_cell(cell.value)
    }
    headers = {title: raw_headers[normalize(title)] for title in required_columns}
    workbook.save(path)
    return workbook, headers


def existing_queries(path: Path, sheet_name: str) -> set[str]:
    if not path.exists():
        return set()
    workbook = load_workbook(path, read_only=True, data_only=True)
    try:
        worksheet = workbook[sheet_name] if sheet_name in workbook.sheetnames else workbook.active
        header = [normalize(cell) for cell in next(worksheet.iter_rows(min_row=1, max_row=1, values_only=True))]
        query_index = None
        for candidate in ("numero consultado", "número consultado", "identificacion", "identificación"):
            if normalize(candidate) in header:
                query_index = header.index(normalize(candidate))
                break
        if query_index is None:
            return set()
        return {
            normalize(row[query_index])
            for row in worksheet.iter_rows(min_row=2, values_only=True)
            if len(row) > query_index and clean_cell(row[query_index])
        }
    finally:
        workbook.close()


def append_record(path: Path, sheet_name: str, record: RuesRecord, include_query_column: bool = False) -> None:
    workbook, headers = ensure_output_workbook(path, sheet_name, include_query_column)
    worksheet = workbook[sheet_name] if sheet_name in workbook.sheetnames else workbook.active
    next_row = worksheet.max_row + 1
    values_by_column = record.to_values(include_query_column)

    for column_title, value in values_by_column.items():
        column_index = headers[column_title]
        worksheet.cell(row=next_row, column=column_index, value=value)

    workbook.save(path)
    workbook.close()


async def close_initial_popup(page: Page) -> None:
    popup_selectors = [
        ".swal2-close",
        "[aria-label='Close']",
        "[aria-label='Cerrar']",
        "button.close",
        ".modal button:has-text('×')",
        ".modal button:has-text('x')",
        ".modal .close",
        "text=×",
    ]
    for selector in popup_selectors:
        try:
            locator = page.locator(selector).first
            if await locator.count() and await locator.is_visible(timeout=1000):
                await locator.click(timeout=3000)
                await page.wait_for_timeout(500)
                return
        except PlaywrightError:
            continue


async def fill_search(page: Page, number: str) -> None:
    input_candidates = [
        page.locator("input#search").first,
        page.locator("input[name='search']").first,
        page.get_by_placeholder(re.compile(r"Digite su b[uú]squeda", re.IGNORECASE)),
        page.locator("input[type='search']").first,
        page.locator("input[type='text']").first,
        page.locator("input:not([type]), input[type='number']").first,
    ]

    for locator in input_candidates:
        try:
            if await locator.count() and await locator.is_visible(timeout=3000):
                await locator.fill(number, timeout=5000)
                return
        except PlaywrightError:
            continue

    raise RuntimeError("No se encontro el campo 'Digite su busqueda'.")


async def click_by_text(page: Page, *texts: str, timeout: int = 5000) -> bool:
    for text in texts:
        locators = [
            page.get_by_role("button", name=re.compile(re.escape(text), re.IGNORECASE)).first,
            page.get_by_role("link", name=re.compile(re.escape(text), re.IGNORECASE)).first,
            page.locator(f"text={text}").first,
        ]
        for locator in locators:
            try:
                if await locator.count() and await locator.is_visible(timeout=1000):
                    await locator.click(timeout=timeout)
                    await page.wait_for_timeout(800)
                    return True
            except PlaywrightError:
                continue
    return False


async def run_search(page: Page) -> None:
    clicked = await click_by_text(page, "Buscar", timeout=7000)
    if not clicked:
        try:
            await page.keyboard.press("Enter")
        except PlaywrightError:
            pass

    try:
        await page.wait_for_load_state("networkidle", timeout=15000)
    except PlaywrightTimeoutError:
        await page.wait_for_timeout(3000)


async def visible_text(page: Page) -> str:
    try:
        return await page.locator("body").inner_text(timeout=10000)
    except PlaywrightError:
        return ""


def extract_value(text: str, labels: list[str]) -> str:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    normalized_lines = [normalize(line) for line in lines]
    normalized_labels = [normalize(label) for label in labels]

    for index, normalized_line in enumerate(normalized_lines):
        for normalized_label in normalized_labels:
            if normalized_label not in normalized_line:
                continue
            original_line = lines[index]
            value = value_from_same_line(original_line, labels)
            if value:
                return value
            for next_line in lines[index + 1 : index + 5]:
                if is_probable_value(next_line):
                    return next_line.strip()
    return ""


def value_from_same_line(line: str, labels: list[str]) -> str:
    for label in labels:
        pattern = re.compile(re.escape(label), re.IGNORECASE)
        match = pattern.search(line)
        if not match:
            continue
        value = line[match.end() :].strip(" :-–—\t")
        if is_probable_value(value):
            return value
    return ""


def is_probable_value(value: str) -> bool:
    if not value:
        return False
    normalized_value = normalize(value)
    excluded = {
        "ver informacion",
        "ver información",
        "buscar",
        "estado de la matricula",
        "estado de la matrícula",
        "fecha de renovacion",
        "fecha de renovación",
        "identificacion",
        "identificación",
        "actividad economica",
        "actividad económica",
        "propietario / establecimiento",
    }
    return normalized_value not in {normalize(item) for item in excluded}


def extract_activity_code(text: str) -> str:
    activity_section = section_after(text, ["Actividad económica", "Actividad economica"])
    match = re.search(r"\b(\d{4})\b", activity_section or text)
    return match.group(1) if match else ""


def extract_owner_or_establishment(text: str) -> str:
    section = section_after(text, ["Propietario / Establecimiento", "Propietario", "Establecimiento"])
    lines = [line.strip() for line in section.splitlines() if line.strip()]
    ignored_fragments = {
        "propietario / establecimiento",
        "actividad economica",
        "actividad económica",
        "informacion general",
        "información general",
        "matricula",
        "matrícula",
        "ver informacion",
        "ver información",
    }
    for line in lines:
        normalized_line = normalize(line)
        if any(normalize(fragment) in normalized_line for fragment in ignored_fragments):
            continue
        if re.search(r"[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]", line):
            return line
    return ""


def section_after(text: str, labels: list[str], max_lines: int = 40) -> str:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    normalized_labels = [normalize(label) for label in labels]
    for index, line in enumerate(lines):
        normalized_line = normalize(line)
        if any(label in normalized_line for label in normalized_labels):
            return "\n".join(lines[index + 1 : index + 1 + max_lines])
    return ""


async def query_rues(browser: Browser, number: str, url: str, headed_pause_ms: int = 0) -> RuesRecord:
    page = await browser.new_page(
        user_agent=DEFAULT_USER_AGENT,
        locale="es-CO",
        viewport={"width": 1366, "height": 768},
    )
    record = RuesRecord(numero_consultado=number)
    try:
        await page.goto(url, wait_until="load", timeout=45000)
        try:
            await page.locator("body").wait_for(state="visible", timeout=15000)
            await page.locator("input#search, input[name='search'], input[placeholder*='Digite']").first.wait_for(
                state="attached",
                timeout=15000,
            )
        except PlaywrightTimeoutError:
            logging.warning("La pagina cargo, pero el campo de busqueda no aparecio dentro del tiempo esperado.")
        await close_initial_popup(page)
        await fill_search(page, number)
        await run_search(page)

        result_text = await visible_text(page)
        record.camara_comercio = extract_value(result_text, ["Cámara de Comercio", "Camara de Comercio"])

        await click_by_text(page, "Ver información", "Ver informacion", timeout=10000)
        details_text = await visible_text(page)
        record.estado_matricula = extract_value(
            details_text,
            ["Estado de la matrícula", "Estado de la matricula"],
        )
        record.fecha_renovacion = extract_value(
            details_text,
            ["Fecha de renovación", "Fecha de renovacion"],
        )
        record.identificacion = extract_value(details_text, ["Identificación", "Identificacion"])

        if await click_by_text(page, "Propietario / Establecimiento", "Propietario", timeout=7000):
            owner_text = await visible_text(page)
            record.propietario_establecimiento = extract_owner_or_establishment(owner_text)

        if await click_by_text(page, "Actividad económica", "Actividad economica", timeout=7000):
            activity_text = await visible_text(page)
            record.actividad_economica = extract_activity_code(activity_text)

        if headed_pause_ms:
            await page.wait_for_timeout(headed_pause_ms)
    except Exception as exc:  # noqa: BLE001 - el agente debe continuar con el siguiente registro.
        record.error = str(exc)
        logging.exception("Error consultando %s", number)
    finally:
        await page.close()
    return record


async def process_numbers(args: argparse.Namespace) -> int:
    input_path = Path(args.input).expanduser().resolve()
    output_path = Path(args.output).expanduser().resolve()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    numbers = read_input_numbers(input_path, args.input_sheet)
    if args.limit:
        numbers = numbers[: args.limit]

    already_done = existing_queries(output_path, args.output_sheet) if args.skip_existing else set()
    pending = [number for number in numbers if normalize(number) not in already_done]

    ensure_output_workbook(output_path, args.output_sheet, args.include_query_column)
    logging.info("Registros de entrada: %s; pendientes: %s", len(numbers), len(pending))

    if not pending:
        logging.info("No hay registros pendientes.")
        return 0

    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=not args.headed, slow_mo=args.slow_mo)
        try:
            for index, number in enumerate(pending, start=1):
                logging.info("Consultando %s (%s/%s)", number, index, len(pending))
                record = await query_rues(browser, number, args.url, args.headed_pause_ms)
                append_record(output_path, args.output_sheet, record, args.include_query_column)
                if record.error:
                    logging.warning("Registro guardado con campos vacios por error: %s", record.error)
                if index < len(pending) and args.delay > 0:
                    await asyncio.sleep(args.delay)
        finally:
            await browser.close()

    logging.info("Proceso terminado. Resultado: %s", output_path)
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Consulta RUES y guarda Cámara, matrícula, renovación, identificación, propietario y actividad en Excel.",
    )
    parser.add_argument("--input", required=True, help="Archivo .xlsx, .csv o .txt con cedulas/NIT a consultar.")
    parser.add_argument("--output", default="resultado.xlsx", help="Archivo Excel de salida. Default: resultado.xlsx")
    parser.add_argument("--url", default=RUES_URL, help=f"URL de RUES. Default: {RUES_URL}")
    parser.add_argument("--input-sheet", default=None, help="Hoja del Excel de entrada. Default: primera hoja.")
    parser.add_argument("--output-sheet", default="Resultado", help="Hoja del Excel de salida. Default: Resultado")
    parser.add_argument("--limit", type=int, default=DEFAULT_LIMIT, help="Maximo de registros por ejecucion. Default: 100")
    parser.add_argument(
        "--delay",
        type=float,
        default=DEFAULT_DELAY_SECONDS,
        help="Segundos de espera entre consultas. Default: 36 para no superar 100 registros por hora.",
    )
    parser.add_argument("--headed", action="store_true", help="Muestra el navegador para depuracion.")
    parser.add_argument("--slow-mo", type=int, default=0, help="Milisegundos de pausa entre acciones de Playwright.")
    parser.add_argument(
        "--headed-pause-ms",
        type=int,
        default=0,
        help="Pausa adicional al final de cada consulta cuando se depura en modo visible.",
    )
    parser.add_argument(
        "--no-skip-existing",
        dest="skip_existing",
        action="store_false",
        help="No omite numeros que ya aparecen en el resultado.",
    )
    parser.add_argument(
        "--include-query-column",
        action="store_true",
        help="Agrega la columna 'Numero consultado' al resultado para trazabilidad.",
    )
    parser.set_defaults(skip_existing=True)
    return parser


def main() -> int:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
    )
    parser = build_parser()
    args = parser.parse_args()
    try:
        return asyncio.run(process_numbers(args))
    except KeyboardInterrupt:
        logging.warning("Proceso interrumpido por el usuario.")
        return 130


if __name__ == "__main__":
    sys.exit(main())

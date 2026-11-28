"""KE-SOUND1 read-only Sonniss catalogue generator.

Reads the supplied XLSX filelist and WAV RIFF headers, then writes a searchable
CSV inventory into docs/reports/. It never copies or modifies source audio.
"""

from __future__ import annotations

import csv
import struct
import sys
from collections import Counter
from pathlib import Path

from openpyxl import load_workbook

SOURCE_ROOT = Path(r"C:\Users\TIMIRE\Downloads\Sonniss.com-GDC2026-GameAudioBundle")
FILELIST = SOURCE_ROOT / "Game Audio GDC Bundle 2026 (Part 9) Filelist.xlsx"
OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "reports" / "KE-SOUND1_AUDIO_INVENTORY.csv"
LICENSE_REFERENCE = "Sonniss GDC 2026 License PDF p.1-2; Readme.txt:25"

PRIORITY_FOLDERS = {
    "Car Interior Driving Ambience",
    "Car Foley Vol. 1",
    "Cars - Mad Mustang Mercury",
    "Pass-By - Trains, Trucks & Cars 2",
    "Public Spaces - Basic Transportation Sounds",
    "Public Spaces - Crowds Walla and Everyday Ambiences",
    "Public Spaces - Urban Life Exteriors",
    "Urban Life",
    "City Rain",
    "Interior Wind Rain and Storms",
    "Back Garden Storm",
    "Nigerian Walla",
    "South African Walla",
    "Bars & Restaurants Ambience",
    "System & UI Feedback Elements",
}

PREFIX_CATEGORY = [
    (("RAIN", "STORM", "WIND", "THUN"), "weather"),
    (("AMBTRAF", "TRAFFIC", "PASSBY", "PASS-BY", "AMBTraf"), "traffic"),
    (("VEH", "CAR", "ENGINE", "MOTOR", "TRUCK", "BUS"), "vehicle"),
    (("VOX", "WALLA", "CROWD", "PEOPLE"), "voice_or_walla"),
    (("FOOT", "STEP", "DOOR", "CLICK", "Foley", "FOLEY"), "foley"),
    (("INTERFACE", "UI"), "ui"),
]


def read_fmt_and_data(path: Path) -> dict[str, object]:
    with path.open("rb") as handle:
        header = handle.read(12)
        if len(header) < 12 or header[:4] != b"RIFF" or header[8:12] != b"WAVE":
            raise ValueError("not RIFF/WAVE")
        result: dict[str, object] = {}
        while True:
            chunk_head = handle.read(8)
            if len(chunk_head) < 8:
                break
            chunk_id, chunk_size = struct.unpack("<4sI", chunk_head)
            payload = handle.read(chunk_size)
            if chunk_size % 2:
                handle.read(1)
            if chunk_id == b"fmt ":
                fmt_tag, channels, sample_rate, byte_rate, block_align, bits = struct.unpack(
                    "<HHIIHH", payload[:16]
                )
                valid_bits = bits
                if fmt_tag == 0xFFFE and len(payload) >= 40:
                    valid_bits = struct.unpack("<H", payload[18:20])[0]
                    fmt_tag = struct.unpack("<H", payload[24:26])[0]
                result.update(
                    format_tag=fmt_tag,
                    channels=channels,
                    sample_rate=sample_rate,
                    bits=valid_bits,
                    block_align=block_align,
                )
            elif chunk_id == b"data":
                result["data_bytes"] = chunk_size
        if not result or "data_bytes" not in result:
            raise ValueError("missing fmt/data chunk")
        block_align = int(result["block_align"]) or 1
        sample_rate = int(result["sample_rate"]) or 1
        duration = int(result["data_bytes"]) / block_align / sample_rate
        result["duration_seconds"] = round(duration, 3)
        return result


def classify(filename: str, library: str) -> tuple[str, str]:
    haystack = f"{filename} {library}".upper()
    category = "ambience"
    for needles, mapped in PREFIX_CATEGORY:
        if any(needle.upper() in haystack for needle in needles):
            category = mapped
            break
    if category == "voice_or_walla":
        return "voice_or_walla", "Human walla candidate — cultural-fit review required; never present as authentic Harare dialogue"
    if category == "vehicle":
        return "vehicle", "Vehicle/engine/Foley candidate — verify actual engine identity before claiming accuracy"
    if category == "traffic":
        return "traffic", "Traffic bed or pass-by candidate"
    if category == "weather":
        return "weather", "Rain/wind/weather candidate"
    if category == "foley":
        return "foley", "Interaction/mechanical Foley candidate"
    if category == "ui":
        return "ui", "UI/system cue candidate"
    return "ambience", "General ambience candidate"


def loop_suitability(category: str, duration: float) -> str:
    if category in {"voice_or_walla", "foley", "ui"}:
        return "No (one-shot / event-driven)"
    if duration >= 20:
        return "Needs editing (trim + crossfade for seamless loop)"
    if duration >= 5:
        return "Needs editing (short bed)"
    return "No (one-shot)"


def main() -> int:
    workbook = load_workbook(FILELIST, read_only=True, data_only=True)
    sheet = workbook.active
    rows = list(sheet.iter_rows(min_row=2, values_only=True))
    wav_index = {path.name: path for path in SOURCE_ROOT.rglob("*.wav")}
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    counts: Counter[str] = Counter()
    with OUTPUT.open("w", newline="", encoding="utf-8-sig") as out:
        writer = csv.writer(out)
        writer.writerow(
            [
                "Asset ID",
                "Source contributor",
                "Source library",
                "Source directory",
                "Original filename",
                "Category",
                "Duration seconds",
                "Sample rate Hz",
                "Bit depth",
                "Channels",
                "Loop suitability",
                "Intended use",
                "Quality status",
                "License reference",
                "Production filename",
                "Shortlist reason",
                "Source URL",
            ]
        )
        for index, row in enumerate(rows, start=1):
            filename, library, supplier, url = (str(value or "") for value in row[:4])
            path = wav_index.get(filename) or (SOURCE_ROOT / supplier / filename)
            try:
                metadata = read_fmt_and_data(path)
                duration = float(metadata["duration_seconds"])
                rate = int(metadata["sample_rate"])
                bits = int(metadata["bits"])
                channels = int(metadata["channels"])
                status = "Unreviewed"
            except Exception as exc:  # noqa: BLE001 - catalogue must report, never abort
                duration = rate = bits = channels = 0
                status = f"BLOCKED: {exc}"
            category, intended = classify(filename, library)
            if library in PRIORITY_FOLDERS:
                status = "Shortlisted (technical review only; human audition pending)"
            counts[status] += 1
            writer.writerow(
                [
                    f"SON-{index:04d}",
                    supplier,
                    library,
                    str(path.parent.relative_to(SOURCE_ROOT)),
                    filename,
                    category,
                    duration,
                    rate,
                    bits,
                    channels,
                    loop_suitability(category, duration),
                    intended,
                    status,
                    LICENSE_REFERENCE,
                    "",
                    "Priority folder" if library in PRIORITY_FOLDERS else "",
                    url,
                ]
            )
    print(f"WROTE {OUTPUT}")
    print(f"ROWS {len(rows)}")
    print("STATUS " + " ".join(f"{key}={value}" for key, value in counts.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())

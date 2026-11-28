"""KE-SOUND1 curated WAV processing pipeline (stdlib-only, reproducible).

Reads selected rows from the read-only Sonniss CSV inventory, trims/downsamples
96 kHz 24-bit PCM to 48 kHz 16-bit WAV, applies short edge fades, and writes
only the selected production assets into public/audio/. The source bundle is
never copied wholesale or modified. No audio is decoded for content auditing;
a human listening pass remains explicitly PENDING.
"""

from __future__ import annotations

import csv
import hashlib
import math
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INVENTORY = ROOT / "docs" / "reports" / "KE-SOUND1_AUDIO_INVENTORY.csv"
SOURCE_ROOT = Path(r"C:\Users\TIMIRE\Downloads\Sonniss.com-GDC2026-GameAudioBundle")
OUTPUT_ROOT = ROOT / "public" / "audio"
PROVENANCE = ROOT / "docs" / "reports" / "KE-SOUND1_PROCESSED_ASSET_PROVENANCE.csv"
TARGET_RATE = 48000
TARGET_WIDTH = 2
FADE_SECONDS = 0.25
LICENSE_REFERENCE = "Sonniss GDC 2026 License PDF p.1-2; Readme.txt:25"
AUDITION_STATUS = "PENDING — technical candidate only; no human audition performed"

# asset_id: (inventory SON id, output path, trim start sec, trim duration sec, loop, intended use)
SELECTION: dict[str, tuple[str, str, float, float, bool, str]] = {
    "bed/cabin_city_drive": (
        "SON-0218", "beds/cabin_city_drive_loop.wav", 4.0, 12.0, True,
        "Generic in-cabin city driving bed; NOT an H100/H200/Quantum engine recording",
    ),
    "bed/urban_courtyard": (
        "SON-0189", "beds/urban_courtyard_loop.wav", 10.0, 14.0, True,
        "Distant traffic/activity bed for rank, CBD and residential zones (non-dialogue)",
    ),
    "bed/industrial_street": (
        "SON-0188", "beds/industrial_street_loop.wav", 8.0, 12.0, True,
        "Southerton industrial-street machinery/traffic bed",
    ),
    "bed/rain_exterior": (
        "SON-0326", "beds/rain_exterior_loop.wav", 12.0, 16.0, True,
        "Exterior seasonal rain bed with distant city traffic",
    ),
    "bed/rain_interior": (
        "SON-0272", "beds/rain_interior_loop.wav", 5.0, 12.0, True,
        "Interior rain-on-window bed for cockpit perspective",
    ),
    "bed/wind_rattle": (
        "SON-0328", "beds/wind_rattle_loop.wav", 6.0, 10.0, True,
        "Wind/metal-rattle bed for storm and industrial zones",
    ),
    "cue/traffic_passby": (
        "SON-0314", "cues/traffic_passby.wav", 4.0, 7.0, False,
        "Civilian multi-car pass-by one-shot",
    ),
    "cue/truck_passby": (
        "SON-0317", "cues/truck_passby.wav", 0.5, 4.0, False,
        "Heavy goods vehicle pass-by one-shot",
    ),
    "cue/car_door": (
        "SON-0303", "cues/car_door.wav", 0.0, 2.8, False,
        "Kombi door open/close Foley for boarding and alighting",
    ),
    "cue/pedal_brake": (
        "SON-0304", "cues/pedal_brake.wav", 0.0, 2.1, False,
        "Generic pedal/brake mechanical Foley (not vehicle-specific)",
    ),
    "cue/thunder": (
        "SON-0273", "cues/thunder.wav", 1.0, 6.0, False,
        "Interior thunder rumble one-shot for storms",
    ),
    "cue/dial_click": (
        "SON-0044", "cues/dial_click.wav", 0.0, 1.5, False,
        "Cabin dial/climate Foley for settings and interaction accents",
    ),
    "cue/switch_click": (
        "SON-0046", "cues/switch_click.wav", 0.0, 0.5, False,
        "Lighting/headlight switch Foley",
    ),
}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def decode_frames(raw: bytes, width: int, channels: int) -> list[tuple[int, ...]]:
    frame_bytes = width * channels
    frames: list[tuple[int, ...]] = []
    for offset in range(0, len(raw) - frame_bytes + 1, frame_bytes):
        chunk = raw[offset:offset + frame_bytes]
        if width == 2:
            values = struct.unpack("<" + "h" * channels, chunk)
        elif width == 3:
            values = tuple(
                int.from_bytes(chunk[c * 3:c * 3 + 3], "little", signed=True) >> 8
                for c in range(channels)
            )
        else:
            raise ValueError(f"Unsupported source sample width: {width}")
        frames.append(tuple(max(-32768, min(32767, v)) for v in values))
    return frames


def process_one(source: Path, output: Path, start: float, duration: float, source_rate: int) -> int:
    with wave.open(str(source), "rb") as reader:
        channels = reader.getnchannels()
        if channels not in (1, 2):
            raise ValueError(f"Unsupported channel count: {channels}")
        width = reader.getsampwidth()
        if width not in (2, 3):
            raise ValueError(f"Unsupported sample width: {width}")
        total_frames = reader.getnframes()
        start_frame = min(total_frames, max(0, int(start * source_rate)))
        wanted = min(total_frames - start_frame, int(duration * source_rate))
        reader.setpos(start_frame)
        raw = reader.readframes(wanted)

    frames = decode_frames(raw, width, channels)
    if source_rate != TARGET_RATE:
        if source_rate % TARGET_RATE != 0:
            raise ValueError(f"Non-integer downsample ratio {source_rate}/{TARGET_RATE}")
        step = source_rate // TARGET_RATE
        frames = frames[::step]

    fade = min(len(frames) // 4, int(FADE_SECONDS * TARGET_RATE))
    output_frames = bytearray()
    for index, frame in enumerate(frames):
        if fade > 0 and index < fade:
            gain = 0.5 - 0.5 * math.cos(math.pi * index / fade)
        elif fade > 0 and index >= len(frames) - fade:
            gain = 0.5 - 0.5 * math.cos(math.pi * (len(frames) - 1 - index) / fade)
        else:
            gain = 1.0
        output_frames.extend(
            struct.pack("<" + "h" * channels, *(int(sample * gain) for sample in frame))
        )

    output.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(output), "wb") as writer:
        writer.setnchannels(channels)
        writer.setsampwidth(TARGET_WIDTH)
        writer.setframerate(TARGET_RATE)
        writer.writeframes(bytes(output_frames))
    return len(frames)


def main() -> int:
    inventory_rows = list(csv.DictReader(INVENTORY.open(encoding="utf-8-sig")))
    by_id = {row["Asset ID"]: row for row in inventory_rows}
    wav_index = {path.name: path for path in SOURCE_ROOT.rglob("*.wav")}

    provenance_rows: list[list[str]] = []
    for asset_id, (son_id, relative_output, start, duration, loop, intended) in SELECTION.items():
        row = by_id[son_id]
        source = wav_index.get(row["Original filename"])
        if source is None:
            raise FileNotFoundError(f"Missing source for {son_id}: {row['Original filename']}")
        output = OUTPUT_ROOT / relative_output
        source_rate = int(row["Sample rate Hz"])
        produced_frames = process_one(source, output, start, duration, source_rate)
        with wave.open(str(output), "rb") as check:
            output_channels = check.getnchannels()
            output_rate = check.getframerate()
            output_width = check.getsampwidth()
            output_seconds = check.getnframes() / check.getframerate()
        if produced_frames <= 0:
            raise ValueError(f"Empty output: {asset_id}")
        provenance_rows.append([
            asset_id,
            f"public/audio/{relative_output}",
            son_id,
            row["Source contributor"],
            row["Source library"],
            row["Original filename"],
            row["Source URL"],
            sha256(source),
            sha256(output),
            row["Sample rate Hz"],
            row["Bit depth"],
            row["Channels"],
            row["Duration seconds"],
            f"{start:g}",
            f"{duration:g}",
            output_rate,
            output_width * 8,
            output_channels,
            f"{output_seconds:.3f}",
            "yes" if loop else "no",
            "edge fade 0.25 s; not auditioned for seamless loop" if loop else "edge fade 0.25 s",
            intended,
            AUDITION_STATUS,
            LICENSE_REFERENCE,
        ])
        print(
            f"{asset_id}: {source.name} -> public/audio/{relative_output} "
            f"({output_seconds:.2f}s, {output.stat().st_size} bytes)"
        )

    PROVENANCE.parent.mkdir(parents=True, exist_ok=True)
    with PROVENANCE.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.writer(handle)
        writer.writerow([
            "Production asset ID", "Production file", "Inventory ID", "Contributor", "Library",
            "Source filename", "Source URL", "Source SHA-256", "Output SHA-256",
            "Source rate Hz", "Source bits", "Source channels", "Source duration s",
            "Trim start s", "Trim duration s", "Output rate Hz", "Output bits", "Output channels",
            "Output duration s", "Loop", "Edge processing", "Intended use", "Audition status",
            "License reference",
        ])
        writer.writerows(provenance_rows)
    print(f"PROCESSED {len(provenance_rows)} assets")
    print(f"PROVENANCE {PROVENANCE}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

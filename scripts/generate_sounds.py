#!/usr/bin/env python3
"""Generate warm, resonant wooden chessboard sound effects for move, capture, invalid, and finish."""

from __future__ import annotations

import math
import random
import struct
import subprocess
from pathlib import Path

SAMPLE_RATE = 44100
OUT_DIR = Path(__file__).resolve().parent.parent / "src" / "assets" / "sounds"


def soft_clip(samples: list[float], drive: float = 1.4, target_peak: float = 0.92) -> list[float]:
    shaped = [math.tanh(drive * s) for s in samples]
    peak = max((abs(s) for s in shaped), default=1.0) or 1.0
    scale = target_peak / peak
    return [s * scale for s in shaped]


def render_wood_duang(
    duration: float,
    *,
    f1_end: float,
    f1_drop: float,
    f1_tau: float,
    f1_decay: float,
    f1_weight: float,
    f2_end: float,
    f2_drop: float,
    f2_tau: float,
    f2_decay: float,
    f2_weight: float,
    tap_freqs: tuple[float, ...],
    tap_decay: float,
    tap_weight: float,
    noise_weight: float,
    seed: int,
) -> list[float]:
    n = int(SAMPLE_RATE * duration)
    rng = random.Random(seed)
    out = [0.0] * n
    p1 = 0.0
    p2 = 0.0
    prev_noise = 0.0
    lp_noise = 0.0

    for i in range(n):
        t = i / SAMPLE_RATE
        f1 = f1_end + f1_drop * math.exp(-t / f1_tau)
        f2 = f2_end + f2_drop * math.exp(-t / f2_tau)
        p1 += 2.0 * math.pi * f1 / SAMPLE_RATE
        p2 += 2.0 * math.pi * f2 / SAMPLE_RATE

        attack = 1.0 - math.exp(-t / 0.0012)
        body1 = math.sin(p1) * attack * math.exp(-t / f1_decay) * f1_weight
        body2 = math.sin(p2 + 0.15) * attack * math.exp(-t / f2_decay) * f2_weight

        tap = 0.0
        for idx, freq in enumerate(tap_freqs):
            decay = tap_decay * (0.85 ** idx)
            tap += math.sin(2.0 * math.pi * freq * t) * math.exp(-t / decay) * (0.65 ** idx)
        tap *= attack * tap_weight / max(1, len(tap_freqs))

        raw = rng.uniform(-1.0, 1.0)
        hp = raw - 0.88 * prev_noise
        prev_noise = raw
        lp_noise = 0.45 * hp + 0.55 * lp_noise
        transient = lp_noise * math.exp(-t / 0.0032) * noise_weight

        fade_out = 1.0
        if t > duration - 0.015:
            fade_out = max(0.0, (duration - t) / 0.015)

        out[i] = (body1 + body2 + tap + transient) * fade_out

    return out


def make_move() -> list[float]:
    samples = render_wood_duang(
        0.26,
        f1_end=96.0,
        f1_drop=82.0,
        f1_tau=0.024,
        f1_decay=0.078,
        f1_weight=0.68,
        f2_end=196.0,
        f2_drop=115.0,
        f2_tau=0.018,
        f2_decay=0.052,
        f2_weight=0.38,
        tap_freqs=(480.0, 760.0, 1220.0),
        tap_decay=0.016,
        tap_weight=0.46,
        noise_weight=0.52,
        seed=101,
    )
    return soft_clip(samples, drive=1.4, target_peak=0.92)


def make_capture() -> list[float]:
    duration = 0.32
    n = int(SAMPLE_RATE * duration)
    out = [0.0] * n

    # 0ms: crisp wooden piece-on-piece clack
    clack = render_wood_duang(
        0.09,
        f1_end=340.0,
        f1_drop=240.0,
        f1_tau=0.008,
        f1_decay=0.020,
        f1_weight=0.45,
        f2_end=620.0,
        f2_drop=320.0,
        f2_tau=0.006,
        f2_decay=0.014,
        f2_weight=0.35,
        tap_freqs=(620.0, 1040.0, 1580.0),
        tap_decay=0.010,
        tap_weight=0.65,
        noise_weight=0.72,
        seed=202,
    )
    for i, s in enumerate(clack):
        out[i] += s * 0.62

    # 20ms: heavier board resonance slam ("DUANG!")
    slam_offset = int(SAMPLE_RATE * 0.020)
    slam = render_wood_duang(
        duration - 0.020,
        f1_end=85.0,
        f1_drop=120.0,
        f1_tau=0.028,
        f1_decay=0.095,
        f1_weight=0.78,
        f2_end=180.0,
        f2_drop=160.0,
        f2_tau=0.022,
        f2_decay=0.064,
        f2_weight=0.44,
        tap_freqs=(420.0, 710.0, 1180.0),
        tap_decay=0.016,
        tap_weight=0.48,
        noise_weight=0.48,
        seed=203,
    )
    for i, s in enumerate(slam):
        if slam_offset + i < n:
            out[slam_offset + i] += s

    return soft_clip(out, drive=1.55, target_peak=0.95)


def make_finish() -> list[float]:
    duration = 0.60
    n = int(SAMPLE_RATE * duration)
    out = [0.0] * n

    # 0ms: preserve solid woody "duang" move impact
    base = make_move()
    for i, s in enumerate(base):
        out[i] += s * 0.85

    # 45ms+: warm marimba C-major triad chime
    notes = ((0.045, 523.25), (0.105, 659.25), (0.165, 783.99))
    for offset_s, freq in notes:
        start = int(SAMPLE_RATE * offset_s)
        for i in range(start, n):
            t = (i - start) / SAMPLE_RATE
            env = (1.0 - math.exp(-t / 0.0035)) * math.exp(-t / 0.16)
            tone = (
                math.sin(2.0 * math.pi * freq * t) * 0.65
                + math.sin(2.0 * math.pi * (freq * 2.0) * t) * 0.16 * math.exp(-t / 0.05)
            )
            fade = max(0.0, (duration - i / SAMPLE_RATE) / 0.025) if i / SAMPLE_RATE > duration - 0.025 else 1.0
            out[i] += tone * env * 0.36 * fade

    return soft_clip(out, drive=1.3, target_peak=0.92)


def make_invalid() -> list[float]:
    duration = 0.20
    n = int(SAMPLE_RATE * duration)
    out = [0.0] * n

    taps = (
        (0.0, 150.0, 55.0, 0.045, 301),
        (0.075, 120.0, 40.0, 0.050, 302),
    )
    for offset_s, f_end, f_drop, decay, seed in taps:
        start = int(SAMPLE_RATE * offset_s)
        tap = render_wood_duang(
            duration - offset_s,
            f1_end=f_end,
            f1_drop=f_drop,
            f1_tau=0.015,
            f1_decay=decay,
            f1_weight=0.72,
            f2_end=f_end * 1.9,
            f2_drop=f_drop * 1.2,
            f2_tau=0.012,
            f2_decay=decay * 0.7,
            f2_weight=0.28,
            tap_freqs=(360.0, 540.0),
            tap_decay=0.010,
            tap_weight=0.30,
            noise_weight=0.28,
            seed=seed,
        )
        for i, s in enumerate(tap):
            if start + i < n:
                out[start + i] += s

    return soft_clip(out, drive=1.25, target_peak=0.72)


def write_mp3(name: str, samples: list[float]) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    target = OUT_DIR / f"{name}.mp3"
    pcm = struct.pack(f"<{len(samples)}h", *(max(-32767, min(32767, int(round(s * 32767)))) for s in samples))
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-f",
            "s16le",
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "1",
            "-i",
            "-",
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "96k",
            str(target),
        ],
        input=pcm,
        check=True,
    )


def main() -> None:
    write_mp3("move", make_move())
    write_mp3("capture", make_capture())
    write_mp3("finish", make_finish())
    write_mp3("invalid", make_invalid())


if __name__ == "__main__":
    main()

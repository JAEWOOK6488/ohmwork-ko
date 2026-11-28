"""Build Korean narration and synchronized timing for lesson films.

Requires `pip install edge-tts numpy` and ffmpeg. The Edge voice is requested
once per narration line and cached in .cache/films-ko for repeatable rebuilds.

    python scripts/films/build_korean.py src/films/basics/ohms-law
    python scripts/films/build_korean.py --all
"""

import argparse
import asyncio
import hashlib
import json
import os
import subprocess
import sys
import wave
from pathlib import Path

import edge_tts
import numpy as np

from build import SR, decode, fx, trim


ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache" / "films-ko"
VOICE = "ko-KR-SunHiNeural"


def key_for(text, voice):
    return hashlib.sha256(json.dumps([text, voice], ensure_ascii=False).encode()).hexdigest()[:20]


async def synthesize(text, voice, path, semaphore):
    if path.exists():
        return
    async with semaphore:
        for attempt in range(5):
            temp = path.with_suffix(".part.mp3")
            try:
                await edge_tts.Communicate(text, voice).save(str(temp))
                if temp.stat().st_size < 1000:
                    raise ValueError("TTS returned an empty audio file")
                temp.replace(path)
                return
            except Exception as exc:
                temp.unlink(missing_ok=True)
                if attempt == 4:
                    raise RuntimeError(f"Korean TTS failed for {text!r}") from exc
                await asyncio.sleep(2 ** attempt)


async def synthesize_all(films, voice, jobs):
    CACHE.mkdir(parents=True, exist_ok=True)
    unique = {}
    for _, film, _ in films:
        for line in film["lines"]:
            text = line["text"]
            unique[key_for(text, voice)] = text
    semaphore = asyncio.Semaphore(jobs)
    tasks = [synthesize(text, voice, CACHE / (key + ".mp3"), semaphore)
             for key, text in unique.items()]
    print(f"Synthesizing {len(tasks)} unique Korean narration lines", flush=True)
    for index, task in enumerate(asyncio.as_completed(tasks), 1):
        await task
        if index % 50 == 0 or index == len(tasks):
            print(f"  {index}/{len(tasks)} lines ready", flush=True)


def place(target, sound, at):
    start = round(at * SR)
    if start >= len(target):
        return
    end = min(len(target), start + len(sound))
    target[start:end] += sound[:end - start]


def rebuild(directory, film, old, voice):
    old_lines = {line["id"]: line for line in old["lines"]}
    old_beats = old["beats"]
    t = film.get("lead", 0.8)
    gap = film.get("gap", 0.45)
    lines, beats, captions, speech = [], {}, [], []
    for line in film["lines"]:
        old_line = old_lines[line["id"]]
        audio = trim(decode(CACHE / (key_for(line["text"], voice) + ".mp3")))
        duration = len(audio) / SR
        start, end = t, t + duration
        lines.append({"id": line["id"], "text": line["text"], "start": round(start, 3), "end": round(end, 3)})
        speech.append((start, audio))
        beats[line["id"]] = round(start, 3)

        old_duration = max(0.001, old_line["end"] - old_line["start"])
        def retime(old_at):
            fraction = min(1.0, max(0.0, (old_at - old_line["start"]) / old_duration))
            return round(start + fraction * duration, 3)

        for name in line.get("beats", {}):
            beats[name] = retime(old_beats[name])

        old_captions = [c for c in old["captions"]
                        if c["start"] >= old_line["start"] - 0.05 and c["end"] <= old_line["end"] + 0.05]
        if old_captions:
            for caption in old_captions:
                captions.append({"start": retime(caption["start"]),
                                 "end": retime(caption["end"]), "text": caption["text"]})
        else:
            captions.append({"start": round(start, 3), "end": round(end, 3),
                             "text": line.get("caption", line["text"])})
        t = end + line.get("gapAfter", gap)

    total = end + film.get("tail", 1.5)
    n = round(total * SR)
    voice_track = np.zeros(n)
    for start, audio in speech:
        place(voice_track, audio, start)

    dry, send = np.zeros(n), np.zeros(n)
    for effect in film.get("sfx", []):
        when = beats[effect["at"]] + effect.get("offset", 0)
        params = {k: v for k, v in effect.items()
                  if k not in ("at", "offset", "kind", "gain", "send")}
        sound = fx.KINDS[effect["kind"]](**params) * effect.get("gain", 0.2)
        place(dry, sound, when)
        place(send, sound * effect.get("send", 0.4), when)
    effects = dry + fx.room(send)[:n] * 0.8
    mix = voice_track * 0.9 + effects
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)

    temp_wav = CACHE / (directory.name + "-" + hashlib.sha1(str(directory).encode()).hexdigest()[:8] + ".wav")
    temp_mp3 = directory / "audio-ko.part.mp3"
    with wave.open(str(temp_wav), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(SR)
        wav.writeframes((np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes())
    try:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(temp_wav),
                        "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "44100",
                        "-ac", "1", "-b:a", "64k", str(temp_mp3)], check=True)
        timing = {"duration": round(total, 3), "lines": lines, "beats": beats, "captions": captions}
        temp_timing = directory / "timing-ko.part.json"
        temp_timing.write_text(json.dumps(timing, ensure_ascii=False, indent=2) + "\n")
        temp_mp3.replace(directory / "audio.mp3")
        temp_timing.replace(directory / "timing.json")
        film["voice"] = voice
        (directory / "film.json").write_text(json.dumps(film, ensure_ascii=False, indent=2) + "\n")
    finally:
        temp_wav.unlink(missing_ok=True)
        temp_mp3.unlink(missing_ok=True)
    print(f"{directory.relative_to(ROOT)}: {total:.1f}s, {len(lines)} lines", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directories", nargs="*", type=Path)
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--voice", default=VOICE)
    parser.add_argument("--jobs", type=int, default=6)
    args = parser.parse_args()
    if args.all == bool(args.directories):
        parser.error("Pass --all or one or more film directories")
    paths = sorted((ROOT / "src/films").glob("*/*/film.json")) if args.all else [p / "film.json" for p in args.directories]
    films = [(path.parent.resolve(), json.loads(path.read_text()), json.loads((path.parent / "timing.json").read_text())) for path in paths]
    asyncio.run(synthesize_all(films, args.voice, args.jobs))
    for directory, film, timing in films:
        rebuild(directory, film, timing, args.voice)


if __name__ == "__main__":
    main()

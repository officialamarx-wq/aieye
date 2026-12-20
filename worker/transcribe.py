"""Transcribes one audio file to English with faster-whisper (runs on the
GitHub Actions CPU). Prints JSON: {"duration": seconds, "segments": [...]}."""
import json
import os
import sys

from faster_whisper import WhisperModel

model = WhisperModel(os.environ.get("WHISPER_MODEL", "small"), device="cpu", compute_type="int8")
# task="translate" turns Hindi and other languages into an English transcript.
segments, info = model.transcribe(sys.argv[1], task="translate", vad_filter=True, beam_size=1)
out = {"duration": info.duration, "segments": [{"start": s.start, "text": s.text} for s in segments]}
print(json.dumps(out))

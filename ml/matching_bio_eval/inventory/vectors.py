"""Compute fixture similarities with the same local E5 encoder used in QA."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from embedding_service import Encoder

payload = json.loads(sys.stdin.buffer.read())
encoder = Encoder(Path(sys.argv[1]))
scores = {viewer: encoder.score(text, payload["candidates"])
          for viewer, text in payload["viewers"].items()}
print(json.dumps(scores, allow_nan=False))

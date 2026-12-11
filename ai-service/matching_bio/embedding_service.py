"""Loopback-only CPU embedding endpoint for the local matching fixture."""

import argparse
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer


class Encoder:
    def __init__(self, model_file):
        self.tokenizer = Tokenizer.from_file(str(model_file.with_name("tokenizer.json")))
        self.tokenizer.enable_truncation(max_length=256)
        self.tokenizer.enable_padding(pad_id=1, pad_token="<pad>")
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.inter_op_num_threads = 1
        self.session = ort.InferenceSession(
            str(model_file), options, providers=["CPUExecutionProvider"]
        )
        self.inputs = {item.name for item in self.session.get_inputs()}
        self.cached = lru_cache(maxsize=512)(self.encode_one)

    def encode_one(self, text):
        token = self.tokenizer.encode("query: " + text)
        mask = np.asarray([token.attention_mask], dtype=np.int64)
        inputs = {
            "input_ids": np.asarray([token.ids], dtype=np.int64),
            "attention_mask": mask,
            "token_type_ids": np.asarray([token.type_ids], dtype=np.int64),
        }
        hidden, *_ = self.session.run(None, {key: inputs[key] for key in self.inputs})
        pooled = (hidden * mask[..., None]).sum(axis=1)[0] / mask.sum()
        return pooled / np.linalg.norm(pooled)

    def score(self, viewer, candidates):
        source = self.cached(viewer)
        return [float(np.clip(np.dot(source, self.cached(bio)), -1, 1)) for bio in candidates]


def handler(encoder):
    class EmbeddingHandler(BaseHTTPRequestHandler):
        def reply(self, status, payload):
            data = json.dumps(payload, allow_nan=False).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.path == "/health":
                self.reply(200, {"status": "ok"})
            else:
                self.reply(404, {"error": "not_found"})

        def do_POST(self):
            if self.path != "/score":
                self.reply(404, {"error": "not_found"})
                return
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 100_000:
                    raise ValueError("Invalid body size")
                payload = json.loads(self.rfile.read(size))
                viewer, candidates = payload["viewer"], payload["candidates"]
                if not isinstance(candidates, list) or not 1 <= len(candidates) <= 20:
                    raise ValueError("Invalid candidate count")
                if not all(isinstance(text, str) and 0 < len(text.strip()) <= 1200
                           for text in [viewer, *candidates]):
                    raise ValueError("Invalid text")
            except (ValueError, KeyError, TypeError):
                self.reply(400, {"error": "invalid_input"})
                return
            self.reply(200, {"scores": encoder.score(viewer, candidates)})

        def log_message(self, *_):
            pass

    return EmbeddingHandler


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-file", type=Path, required=True)
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    encoder = Encoder(args.model_file)
    with HTTPServer(("127.0.0.1", args.port), handler(encoder)) as server:
        print(f"Embedding service ready on 127.0.0.1:{args.port}", flush=True)
        server.serve_forever()

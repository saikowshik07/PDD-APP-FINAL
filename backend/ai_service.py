# ==============================================================================
# SignVision AI — Deep Learning & Landmark Gesture Inference Service
# Supports both legacy SignVisionInference and production FastAPI + MediaPipe
# HandLandmarker + scikit-learn (.joblib) inference server (--serve).
# ==============================================================================

import base64
import io
import json
import os
import sys
import time
from pathlib import Path
from threading import Lock

import numpy as np

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

try:
    import cv2
except ImportError:
    cv2 = None

try:
    import mediapipe as mp
except ImportError:
    mp = None


class SignVisionInference:
    """Preserved standalone OpenCV/Holistic blueprint class."""

    def __init__(self, model_path="models/signvision_lstm.h5"):
        self.model_path = model_path
        try:
            import tensorflow as tf  # Lazy import so --serve mode never loads TensorFlow into RAM
        except ImportError:
            tf = None
        try:
            self.mp_holistic = mp.solutions.holistic
            self.mp_drawing = mp.solutions.drawing_utils
            self.holistic = self.mp_holistic.Holistic(
                min_detection_confidence=0.5,
                min_tracking_confidence=0.5,
            )
        except Exception:
            self.holistic = None

        self.actions = np.array(
            ["Hello", "Thank You", "Help", "Yes", "No", "Emergency", "Food", "Water"]
        )
        try:
            self.model = tf.keras.models.load_model(model_path)
        except Exception:
            self.model = None

    def extract_keypoints(self, results):
        lh = (
            np.array([[r.x, r.y, r.z] for r in results.left_hand_landmarks.landmark]).flatten()
            if results.left_hand_landmarks
            else np.zeros(21 * 3)
        )
        rh = (
            np.array([[r.x, r.y, r.z] for r in results.right_hand_landmarks.landmark]).flatten()
            if results.right_hand_landmarks
            else np.zeros(21 * 3)
        )
        pose = (
            np.array([[r.x, r.y, r.z, r.visibility] for r in results.pose_landmarks.landmark]).flatten()
            if results.pose_landmarks
            else np.zeros(33 * 4)
        )
        face = (
            np.array([[r.x, r.y, r.z] for r in results.face_landmarks.landmark]).flatten()
            if results.face_landmarks
            else np.zeros(468 * 3)
        )
        return np.concatenate([pose, face, lh, rh])


class JoblibSignRecognizer:
    """Thread-safe recognizer using ml.features.HandFeatures and trained .joblib bundles."""

    def __init__(self, model_dir=None, task_path=None):
        self.lock = Lock()
        self.model_dir = Path(
            model_dir or os.environ.get("SIGNVISION_MODEL_DIR", BACKEND_DIR / "ml" / "saved_models")
        )
        self.task_path = Path(
            task_path or os.environ.get("HAND_LANDMARKER_TASK", BACKEND_DIR / "ml" / "assets" / "hand_landmarker.task")
        )
        self.bundles = {}
        self.extractor = None
        self.load_errors = {}
        self._loaded = False

    def load(self):
        with self.lock:
            if self._loaded:
                return
            import joblib
            from ml.features import FEATURE_VERSION, HandFeatures

            for lang in ("isl", "asl"):
                path = self.model_dir / f"{lang}.joblib"
                if not path.is_file():
                    self.load_errors[lang] = f"Model file missing: {path}"
                    continue
                try:
                    bundle = joblib.load(path)
                    if bundle.get("schema") != FEATURE_VERSION or bundle.get("language") != lang:
                        self.load_errors[lang] = f"Schema/language mismatch in {path.name}"
                        continue
                    self.bundles[lang] = bundle
                except Exception as exc:
                    self.load_errors[lang] = str(exc)

            if self.bundles:
                self.extractor = HandFeatures(model_path=self.task_path)
            self._loaded = True

    def status_for(self, lang: str):
        self.load()
        lang_l = lang.lower()
        bundle = self.bundles.get(lang_l)
        if not bundle:
            return {
                "ready": False,
                "status": "unavailable",
                "format": None,
                "supported_labels": [],
                "unsupported_labels": ["J", "Z"] if lang_l == "asl" else ["A-Z"],
                "reason": self.load_errors.get(lang_l, "Model not loaded"),
            }
        classes = [str(c) for c in bundle["model"].classes_.tolist()]
        unsupported = ["J", "Z"] if lang_l == "asl" else []
        return {
            "ready": True,
            "status": "ready",
            "format": f"joblib:{bundle.get('algorithm', 'sklearn')}",
            "algorithm": bundle.get("algorithm"),
            "supported_labels": classes,
            "unsupported_labels": [c for c in unsupported if c not in classes],
            "reason": None,
        }

    def status_all(self):
        isl_info = self.status_for("isl")
        asl_info = self.status_for("asl")
        supported_languages = []
        if isl_info["ready"]:
            supported_languages.append("ISL")
        if asl_info["ready"]:
            supported_languages.append("ASL")
        return {
            "status": "ready" if supported_languages else "unavailable",
            "ready": bool(supported_languages),
            "supported_languages": supported_languages,
            "models": {
                "isl": isl_info,
                "asl": asl_info,
            },
            "message": (
                "ISL and ASL joblib models loaded with MediaPipe HandFeatures."
                if len(supported_languages) == 2
                else "Partial or unavailable model state."
            ),
        }

    def predict_image_bytes(self, lang: str, raw_bytes: bytes, threshold: float = 0.65, mirrored: bool = False, rotation_degrees: int = 0):
        from PIL import Image, ImageOps

        self.load()
        lang_l = lang.lower()
        bundle = self.bundles.get(lang_l)
        if not bundle or not self.extractor:
            return {"status": "model_unavailable", "prediction": None, "confidence": 0.0, "supported": False}

        try:
            with Image.open(io.BytesIO(raw_bytes), formats=["JPEG", "PNG", "WEBP"]) as source:
                if source.width * source.height > 12_000_000:
                    raise ValueError("Images must be 12 megapixels or smaller.")
                img = ImageOps.exif_transpose(source).convert("RGB")
                rot = int(rotation_degrees or 0) % 360
                if rot:
                    img = img.rotate(-rot, expand=True)
                if mirrored:
                    img = ImageOps.mirror(img)
                if float(np.std(np.asarray(img))) < 1.5:
                    return {
                        "status": "no_hand",
                        "prediction": None,
                        "confidence": 0.0,
                        "supported": False,
                        "message": "Blank or uniform frame.",
                    }
                with self.lock:
                    vector = self.extractor(img)
        except (OSError, Image.DecompressionBombError) as exc:
            raise ValueError("Provide a valid JPEG, PNG, or WebP image.") from exc

        if vector is None:
            return {
                "status": "no_hand",
                "prediction": None,
                "confidence": 0.0,
                "supported": False,
                "message": "No hand detected in frame.",
            }

        model = bundle["model"]
        probabilities = model.predict_proba([vector])[0]
        best = int(probabilities.argmax())
        score = float(probabilities[best])
        label = str(model.classes_[best])
        hands_count = int(vector[-1])

        if score < threshold:
            return {
                "status": "low_confidence",
                "prediction": None,
                "confidence": round(score, 4),
                "supported": False,
                "hands": hands_count,
                "algorithm": bundle.get("algorithm"),
                "language": lang.upper(),
                "message": "Low confidence — hold sign steady inside frame.",
            }

        return {
            "status": "predicted",
            "prediction": label,
            "confidence": round(score, 4),
            "supported": True,
            "hands": hands_count,
            "algorithm": bundle.get("algorithm"),
            "language": lang.upper(),
        }


def create_app():
    from fastapi import FastAPI, HTTPException, Request
    from pydantic import BaseModel

    recognizer = JoblibSignRecognizer()
    recognizer.load()
    default_threshold = float(os.environ.get("PREDICTION_CONFIDENCE_THRESHOLD", "0.65"))

    app = FastAPI(title="SignVision AI Inference Service", version="1.0.0")

    class PredictBody(BaseModel):
        language: str
        image_base64: str | None = None
        landmarks: list[list[float]] | None = None
        source: str = "camera"
        mirrored: bool = False
        rotation_degrees: int = 0

    @app.get("/api/v1/health")
    @app.get("/health")
    def health():
        return {"status": "ok"}

    @app.get("/status")
    def status_all():
        return recognizer.status_all()

    @app.get("/api/v1/models/{language}/status")
    def status_lang(language: str):
        lang_l = language.lower().strip()
        if lang_l not in ("isl", "asl"):
            raise HTTPException(400, "Unsupported language. Expected isl or asl.")
        return recognizer.status_for(lang_l)

    @app.post("/predict")
    def predict_json(body: PredictBody):
        started = time.time()
        lang = body.language.strip().upper()
        if lang not in ("ISL", "ASL"):
            raise HTTPException(400, "Unsupported language. Expected ISL or ASL.")
        if not body.image_base64:
            raise HTTPException(
                400,
                "Provide image_base64 so server runs matching MediaPipe HandFeatures preprocessing.",
            )
        cleaned = body.image_base64.split(",", 1)[-1].strip()
        try:
            raw = base64.b64decode(cleaned, validate=True)
        except Exception as exc:
            raise HTTPException(400, f"Invalid base64 image: {exc}") from exc

        try:
            result = recognizer.predict_image_bytes(
                lang=lang,
                raw_bytes=raw,
                threshold=default_threshold,
                mirrored=body.mirrored,
                rotation_degrees=body.rotation_degrees,
            )
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

        result["latency_ms"] = int((time.time() - started) * 1000)
        if result["status"] == "model_unavailable":
            raise HTTPException(503, f"{lang} model is unavailable.")
        return result

    @app.post("/api/v1/predict/{language}")
    async def predict_binary(language: str, request: Request, threshold: float = default_threshold):
        started = time.time()
        lang = language.strip().upper()
        if lang not in ("ISL", "ASL"):
            raise HTTPException(400, "Unsupported language. Expected isl or asl.")
        raw = await request.body()
        if not raw:
            raise HTTPException(422, "Image is empty.")
        try:
            result = recognizer.predict_image_bytes(lang=lang, raw_bytes=raw, threshold=threshold)
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        if result["status"] == "model_unavailable":
            raise HTTPException(503, "Recognition model is unavailable.")
        return {
            "status": "recognized" if result["status"] == "predicted" else result["status"],
            "label": result.get("prediction"),
            "confidence": result.get("confidence", 0.0),
            "hands": result.get("hands", 0),
            "algorithm": result.get("algorithm"),
            "latency_ms": int((time.time() - started) * 1000),
        }

    return app


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="SignVision AI Inference Service")
    parser.add_argument("--serve", action="store_true", help="Run FastAPI HTTP inference server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=int(os.environ.get("INFERENCE_PORT", 8000)))
    args = parser.parse_args()

    if args.serve:
        import uvicorn

        uvicorn.run(create_app(), host=args.host, port=args.port)
    else:
        detector = SignVisionInference()
        print("[INFO] Initialized SignVision Inference Module.")

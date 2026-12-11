"""Shared landmark feature transform for offline training and online inference."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
FEATURE_VERSION = 1


class HandFeatures:
    def __init__(self, model_path=ROOT / "assets" / "hand_landmarker.task"):
        import mediapipe as mp

        self.mp = mp
        options = mp.tasks.vision.HandLandmarkerOptions(
            base_options=mp.tasks.BaseOptions(model_asset_path=str(model_path)),
            num_hands=2,
        )
        self.detector = mp.tasks.vision.HandLandmarker.create_from_options(options)

    def close(self):
        self.detector.close()

    def __call__(self, image: Image.Image, *, motion=False):
        image = ImageOps.exif_transpose(image).convert("RGB")
        image.thumbnail((640, 640))
        result = self.detector.detect(
            self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=np.array(image))
        )
        if not result.hand_landmarks:
            return None
        hands = sorted(
            [np.array([(p.x, p.y, p.z) for p in hand], dtype=np.float32)
             for hand in result.hand_landmarks],
            key=lambda hand: hand[0, 0],
        )
        # Use image-width units so rotation/scaling behave consistently across aspect ratios.
        for hand in hands:
            hand[:, 1] *= image.height / image.width
        vectors = []
        scales = []
        for hand in hands:
            centered = hand - hand[0]
            scale = max(float(np.linalg.norm(centered, axis=1).max()), 1e-5)
            vectors.append(centered.ravel() / scale)
            scales.append(scale)
        if len(hands) == 2:
            relative_position = (hands[1][0] - hands[0][0])[:2] / max(scales)
        else:
            vectors.append(np.zeros(63, dtype=np.float32))
            relative_position = np.zeros(2, dtype=np.float32)
        feature = np.concatenate([*vectors, relative_position, [len(hands)]]).astype(np.float32)
        if not motion:
            return feature
        positions = np.zeros(8, dtype=np.float32)
        for i, hand in enumerate(hands):
            positions[i*4:i*4+4] = np.concatenate([hand[0, :2], hand[8, :2]])
        return np.concatenate([feature, positions])

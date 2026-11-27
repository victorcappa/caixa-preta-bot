"""Prepare the generated eight-view sheet and a silhouette seed for local 3DGS.

This is dataset extraction/calibration, not a mesh-to-splat conversion. The
camera ring is an approximation of the requested generated turntable views.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, binary_erosion

parser = argparse.ArgumentParser()
parser.add_argument("directory", type=Path)
parser.add_argument("--direction", type=int, choices=(-1, 1), default=1)
args = parser.parse_args()
root = args.directory
sheet = Image.open(root / "turntable.png").convert("RGBA")
width, height = sheet.size
resolution, occupied, distance = 512, .88, 4.
focal = occupied * resolution * distance / 2.
fov = 2 * math.atan(resolution / (2 * focal))
frames, masks, pixels, matrices = [], [], [], []
(root / "views").mkdir(exist_ok=True)
for i in range(8):
    col, row = i % 4, i // 4
    crop = sheet.crop((col * width // 4, row * height // 2,
                       (col + 1) * width // 4, (row + 1) * height // 2))
    alpha = np.asarray(crop)[..., 3]
    ys, xs = np.where(alpha > 100)
    if not len(xs):
        raise RuntimeError(f"View {i} has no foreground")
    bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    subject = crop.crop(bbox)
    factor = resolution * occupied / subject.height
    size = (round(subject.width * factor), round(subject.height * factor))
    subject = subject.resize(size, Image.Resampling.LANCZOS)
    view = Image.new("RGBA", (resolution, resolution))
    view.paste(subject, ((resolution - size[0]) // 2, (resolution - size[1]) // 2))
    view.save(root / "views" / f"{i:02d}.png")
    a = np.asarray(view)
    masks.append(binary_dilation(a[..., 3] > 100, iterations=5))
    pixels.append(a[..., :3] / 255.)
    angle = args.direction * i * math.pi / 4
    eye = np.array([math.sin(angle) * distance, 0., math.cos(angle) * distance])
    back = eye / np.linalg.norm(eye)
    right = np.cross([0., 1., 0.], back)
    c2w = np.eye(4)
    c2w[:3, :3] = np.stack([right, [0., 1., 0.], back], axis=1)
    c2w[:3, 3] = eye
    matrices.append(np.linalg.inv(c2w))
    frames.append({"file_path": f"views/{i:02d}", "rotation": math.pi / 4,
                   "transform_matrix": c2w.tolist()})
meta = {"camera_angle_x": fov, "frames": frames}
(root / "transforms_train.json").write_text(json.dumps(meta, indent=2))
# These are calibration previews, not independent held-out photographic views.
(root / "transforms_test.json").write_text(json.dumps(meta, indent=2))

# Approximate visual hull, constrained by every generated silhouette. It seeds
# positions only; the local differentiable trainer fits covariance, rotation,
# opacity, position and spherical-harmonic colour against all eight images.
axes = [np.linspace(-.68, .68, 100), np.linspace(-1.02, 1.02, 150), np.linspace(-.68, .68, 100)]
grid = np.stack(np.meshgrid(*axes, indexing="ij"), axis=-1)
points = grid.reshape(-1, 3)
inside = np.ones(len(points), dtype=bool)
projections = []
for matrix, mask in zip(matrices, masks):
    camera = points @ matrix[:3, :3].T + matrix[:3, 3]
    u = np.rint(focal * camera[:, 0] / -camera[:, 2] + resolution / 2).astype(int)
    v = np.rint(-focal * camera[:, 1] / -camera[:, 2] + resolution / 2).astype(int)
    valid = (u >= 0) & (u < resolution) & (v >= 0) & (v < resolution)
    inside &= valid & mask[v.clip(0, resolution-1), u.clip(0, resolution-1)]
    projections.append((u, v))
volume = inside.reshape(grid.shape[:-1])
surface = volume & ~binary_erosion(volume, iterations=2)
selected = np.flatnonzero(surface.ravel())
if len(selected) < 500:
    raise RuntimeError(f"Inconsistent view silhouettes: only {len(selected)} seed points")
rng = np.random.default_rng(17)
selected = rng.choice(selected, min(30000, len(selected)), replace=False)
seed = points[selected].astype(np.float32)
colors = np.zeros((len(seed), 3), dtype=np.float32)
weights = np.zeros(len(seed), dtype=np.float32)
for i, ((u, v), rgb) in enumerate(zip(projections, pixels)):
    angle = args.direction * i * math.pi / 4
    facing = np.maximum(.01, seed[:, 0]*math.sin(angle) + seed[:, 2]*math.cos(angle)) ** 3
    colors += rgb[v[selected], u[selected]] * facing[:, None]
    weights += facing
colors /= weights[:, None]
np.savez_compressed(root / "seed.npz", points=seed, colors=colors)
report = {"source": "AI-generated views based on supplied photographs",
          "reconstruction": "local Metal 3D Gaussian Splatting; approximate prescribed cameras",
          "sheet_sha256": hashlib.sha256((root / "turntable.png").read_bytes()).hexdigest(),
          "views": 8, "resolution": resolution, "seed_points": len(seed),
          "cameras_are_estimated": True, "independent_validation_views": False}
(root / "dataset-report.json").write_text(json.dumps(report, indent=2))
print(json.dumps(report), flush=True)

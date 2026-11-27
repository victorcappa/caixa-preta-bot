"""Pack a trained INRIA 3DGS PLY into the browser's standard 32-byte .splat.

Keeps full trained covariance and opacity; browser uses SH degree zero. The
original full-SH PLY remains in artifacts for other viewers and future edits.
"""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
from plyfile import PlyData
from PIL import Image
from scipy.ndimage import binary_dilation

ap = argparse.ArgumentParser()
ap.add_argument("source", type=Path)
ap.add_argument("destination", type=Path)
ap.add_argument("--dataset", type=Path, required=True)
args = ap.parse_args()
v = PlyData.read(args.source)["vertex"]
get = lambda names: np.stack([np.asarray(v[name]) for name in names], axis=1)
points = get(["x", "y", "z"])
scales = np.exp(get([f"scale_{i}" for i in range(3)]))
quats = get([f"rot_{i}" for i in range(4)])
quats /= np.maximum(1e-12, np.linalg.norm(quats, axis=1, keepdims=True))
rgb = np.clip(.5 + .28209479177387814 * get([f"f_dc_{i}" for i in range(3)]), 0, 1)
opacity = 1 / (1 + np.exp(-np.clip(np.asarray(v["opacity"]), -40, 40)))
valid = (np.isfinite(points).all(1) & np.isfinite(scales).all(1) &
         (opacity > .018) & (np.max(scales, axis=1) < .065) &
         (np.abs(points[:, 1]) < 1.16) & (np.abs(points[:, 0]) < .8) &
         (np.abs(points[:, 2]) < .8))
# White training backgrounds can be memorised as large, bright floaters.
# Keep Gaussians supported by at least six of the eight actual alpha masks.
meta = json.loads((args.dataset / "transforms_train.json").read_text())
support = np.zeros(len(points), dtype=int)
for frame in meta["frames"]:
    image = np.asarray(Image.open(args.dataset / (frame["file_path"] + ".png")))
    h, w = image.shape[:2]
    mask = binary_dilation(image[..., 3] > 100, iterations=2)
    matrix = np.linalg.inv(np.asarray(frame["transform_matrix"]))
    camera = points @ matrix[:3, :3].T + matrix[:3, 3]
    focal = .5 * w / np.tan(meta["camera_angle_x"] / 2)
    u = np.rint(focal * camera[:, 0] / -camera[:, 2] + w/2).astype(int)
    y = np.rint(-focal * camera[:, 1] / -camera[:, 2] + h/2).astype(int)
    inside = (u>=0)&(u<w)&(y>=0)&(y<h)
    support += inside & mask[y.clip(0,h-1),u.clip(0,w-1)]
valid &= support >= 6
idx = np.flatnonzero(valid)
packed = np.zeros((len(idx), 32), dtype=np.uint8)
packed[:, :12] = points[idx].astype("<f4").view(np.uint8).reshape(-1, 12)
packed[:, 12:24] = scales[idx].astype("<f4").view(np.uint8).reshape(-1, 12)
packed[:, 24:27] = np.rint(rgb[idx] * 255).astype(np.uint8)
packed[:, 27] = np.rint(opacity[idx] * 255).astype(np.uint8)
packed[:, 28:] = np.clip(quats[idx] * 128 + 128, 0, 255).astype(np.uint8)
args.destination.parent.mkdir(parents=True, exist_ok=True)
args.destination.write_bytes(packed.tobytes())
# Also preserve the cleaned, full-SH Gaussians in an interoperable PLY.
from plyfile import PlyElement
PlyData([PlyElement.describe(v.data[idx].copy(), "vertex")]).write(args.destination.with_suffix(".ply"))
report = {"source": str(args.source), "source_gaussians": len(points),
          "gaussians": len(idx), "bytes": packed.nbytes,
          "sha256": hashlib.sha256(packed.tobytes()).hexdigest(),
          "representation": "trained anisotropic 3D Gaussian Splatting",
          "browser_sh_degree": 0, "original_ply_sh_degree": 3,
          "cleanup": "six-view alpha support, maximum sigma .065, opacity > .018"}
args.destination.with_suffix(".json").write_text(json.dumps(report, indent=2))
print(json.dumps(report), flush=True)

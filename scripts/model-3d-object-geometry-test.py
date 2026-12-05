"""Geometry/format checks, independent of the learned object generator."""
import importlib.util
from pathlib import Path
import tempfile
import sys

import numpy as np
from plyfile import PlyData
import trimesh

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("geometry", Path(__file__).with_name("model-3d-object-geometry.py"))
geometry = importlib.util.module_from_spec(spec)
spec.loader.exec_module(geometry)
mesh = trimesh.creation.icosphere(subdivisions=3, radius=.5)
samples, positions, scales, rotation = geometry.surface_samples(mesh, count=20_000)
assert np.isfinite(positions).all() and np.isfinite(rotation).all()
assert np.allclose(np.linalg.norm(rotation, axis=1), 1)
assert np.min(np.ptp(positions, axis=0)) > .99, "all three dimensions must retain volume"
assert np.allclose(positions[:, 0], samples[:, 1])
assert np.allclose(positions[:, 1], -samples[:, 2])
assert np.allclose(positions[:, 2], 2.5 - samples[:, 0])
for angle in np.arange(0, np.pi * 2, np.pi / 4):
    horizontal = positions[:, 0] * np.cos(angle) + (positions[:, 2] - 2.5) * np.sin(angle)
    assert np.ptp(horizontal) > .98, "profiles and back must retain a complete surface"
try:
    geometry.surface_samples(trimesh.Trimesh(vertices=[[0, 0, 0], [1, 0, 0], [0, 1, 0]], faces=[[0, 1, 2]]))
    raise AssertionError("open surfaces must be rejected")
except ValueError as error:
    assert str(error) == "LOCAL_OBJECT_SURFACE_INVALID"
with tempfile.TemporaryDirectory() as output:
    geometry.export_splats(output, positions, scales, rotation, np.full((len(samples), 3), .4))
    assert (Path(output) / "model.splat").stat().st_size == len(samples) * 32
    ply = PlyData.read(Path(output) / "model.ply")["vertex"]
    assert len(ply) == len(samples)
    assert np.allclose(np.exp(ply["scale_0"]), scales[:, 0])
    assert np.all(ply["opacity"] > 4)
print("Closed surface, 360-degree geometry, coordinates, covariance and PLY/SPLAT formats: OK")

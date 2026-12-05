"""Convert a complete inferred surface to standard anisotropic Gaussian splats."""
from pathlib import Path

import numpy as np
from plyfile import PlyData, PlyElement
from scipy.spatial.transform import Rotation
import trimesh


def surface_samples(mesh, count=180_000):
    if not mesh.is_watertight or not np.isfinite(mesh.vertices).all() or mesh.area <= 0:
        raise ValueError("LOCAL_OBJECT_SURFACE_INVALID")
    rng = np.random.default_rng(42)
    faces = rng.choice(len(mesh.faces), count, p=mesh.area_faces / mesh.area)
    triangle = mesh.triangles[faces]
    u, v = rng.random((2, count))
    root = np.sqrt(u)
    weights = np.stack((1 - root, root * (1 - v), root * v), axis=-1)
    points = np.einsum("ni,nij->nj", weights, triangle)
    normals = mesh.face_normals[faces]
    # Overlapping tangential footprints cover the closed surface in all views.
    # Normal thickness is small but nonzero, so profiles retain a stable footprint.
    spacing = np.sqrt(mesh.area / count)
    scales = np.tile([spacing, spacing, spacing * .20], (count, 1))
    helper = np.tile([0., 0., 1.], (count, 1))
    helper[np.abs(normals[:, 2]) > .9] = [0., 1., 0.]
    tangent = np.cross(helper, normals)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    bitangent = np.cross(normals, tangent)
    # TripoSR: X towards the reference camera, Y right, Z up.
    # Viewer / downloaded SPLAT: OpenCV X right, Y down, Z forward.
    transform = np.array([[0., 1., 0.], [0., 0., -1.], [-1., 0., 0.]])
    bases = np.stack((tangent, bitangent, normals), axis=-1)
    bases = np.einsum("ij,njk->nik", transform, bases)
    quaternion = Rotation.from_matrix(bases).as_quat()[:, [3, 0, 1, 2]]
    positions = np.stack((points[:, 1], -points[:, 2], 2.5 - points[:, 0]), axis=-1)
    return points.astype(np.float32), positions, scales, quaternion


def export_splats(output, positions, scales, quaternion, colors):
    output = Path(output)
    count = len(positions)
    if not (np.isfinite(colors).all() and np.isfinite(scales).all() and np.isfinite(positions).all() and np.isfinite(quaternion).all()):
        raise ValueError("LOCAL_OBJECT_SURFACE_INVALID")
    colors = np.clip(colors, 0, 1)
    records = np.zeros(count, dtype=[("position", "<f4", 3), ("scale", "<f4", 3),
                                     ("rgba", "u1", 4), ("rotation", "u1", 4)])
    records["position"], records["scale"] = positions, scales
    records["rgba"][:, :3] = np.round(colors * 255).astype(np.uint8)
    records["rgba"][:, 3] = 253
    records["rotation"] = np.clip(np.round(quaternion * 128 + 128), 0, 255).astype(np.uint8)
    records.tofile(output / "model.partial.splat")
    # Conventional 3DGS PLY: SH DC colour, log scales, opacity logit, WXYZ rotation.
    names = ["x", "y", "z", "nx", "ny", "nz", "f_dc_0", "f_dc_1", "f_dc_2", "opacity",
             "scale_0", "scale_1", "scale_2", "rot_0", "rot_1", "rot_2", "rot_3"]
    vertices = np.zeros(count, dtype=[(name, "<f4") for name in names])
    for axis, name in enumerate(("x", "y", "z")):
        vertices[name] = positions[:, axis]
        vertices[f"f_dc_{axis}"] = (colors[:, axis] - .5) / .28209479177387814
        vertices[f"scale_{axis}"] = np.log(scales[:, axis])
    vertices["opacity"] = np.log((253 / 255) / (1 - 253 / 255))
    for axis in range(4):
        vertices[f"rot_{axis}"] = quaternion[:, axis]
    PlyData([PlyElement.describe(vertices, "vertex")]).write(str(output / "model.partial.ply"))
    for extension in ("splat", "ply"):
        (output / f"model.partial.{extension}").replace(output / f"model.{extension}")


def geometry_report(mesh):
    return {"watertight": bool(mesh.is_watertight), "vertices": len(mesh.vertices), "faces": len(mesh.faces),
            "extents": mesh.extents.tolist(), "volume": float(abs(mesh.volume)), "area": float(mesh.area)}

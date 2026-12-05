"""Offline single-photo object completion. Hidden surfaces are generated estimates."""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import socket
import sys
import time


def emit(**data):
    print("CP3D_LOCAL:" + json.dumps(data), flush=True)


def offline(*_args, **_kwargs):
    raise RuntimeError("LOCAL_NETWORK_DISABLED")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    parser.add_argument("--diagnose", action="store_true")
    parser.add_argument("--debug", action="store_true")
    parser.add_argument("--input")
    parser.add_argument("--output")
    args = parser.parse_args()
    root = Path(args.root)
    socket.socket.connect = offline
    socket.create_connection = offline
    import numpy as np
    import torch
    import trimesh
    from PIL import Image, ImageOps
    from omegaconf import OmegaConf
    from skimage.measure import marching_cubes

    torch.set_num_threads(4)
    manifest = json.loads((root / "installation.json").read_text())
    sys.path.insert(0, str(root / manifest["source"]))
    from tsr.system import TSR
    from tsr.utils import resize_foreground
    import tsr.models.tokenizers.image as tokenizer
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    required = [root / "weights/model.ckpt", root / "weights/config.yaml", root / "dino/config.json", root / "rembg/u2net.onnx"]
    if not all(file.is_file() and file.stat().st_size for file in required):
        raise ValueError("LOCAL_OBJECT_UNAVAILABLE")
    if args.diagnose:
        print(json.dumps({"ready": True, "device": device, "model": "TripoSR", "geometryMode": "estimated-object"}))
        return
    start = time.monotonic()
    emit(stage="PREPROCESSING", device=device)
    with Image.open(args.input) as original:
        if original.width * original.height > 40_000_000:
            raise ValueError("IMAGE_DIMENSIONS_TOO_LARGE")
        image = ImageOps.exif_transpose(original).convert("RGBA")
    image.thumbnail((2048, 2048))
    if image.getextrema()[3][0] == 255:
        import rembg
        session = rembg.new_session("u2net", providers=["CPUExecutionProvider"])
        image = rembg.remove(image, session=session)
    if image.getchannel("A").getbbox() is None:
        raise ValueError("LOCAL_OBJECT_BACKGROUND_FAILED")
    image = resize_foreground(image, .85)
    rgba = np.asarray(image, dtype=np.float32) / 255
    prepared = rgba[:, :, :3] * rgba[:, :, 3:4] + (1 - rgba[:, :, 3:4]) * .5
    image = Image.fromarray(np.round(prepared * 255).astype(np.uint8))
    emit(stage="LOADING OBJECT MODEL")
    # The checkpoint already includes DINO parameters; only its local JSON is needed.
    def dino_config(**request):
        if request.get("repo_id") != "facebook/dino-vitb16" or request.get("filename") != "config.json":
            raise RuntimeError("LOCAL_NETWORK_DISABLED")
        return str(root / "dino/config.json")
    tokenizer.hf_hub_download = dino_config
    config = OmegaConf.load(root / "weights/config.yaml")
    OmegaConf.resolve(config)
    model = TSR(config)
    model.load_state_dict(torch.load(root / "weights/model.ckpt", map_location="cpu", weights_only=True))
    model.eval().to(device)
    model.renderer.set_chunk_size(8192)
    emit(stage="GENERATING OBJECT VOLUME")
    with torch.inference_mode():
        code = model([image], device=device)[0]
        emit(stage="EXTRACTING OBJECT SURFACE")
        resolution, threshold, radius = 192, 25., model.renderer.cfg.radius
        axis = torch.linspace(-radius, radius, resolution, dtype=torch.float32)
        # Query slabs: keep grid evaluation and temporary features bounded on 24 GB Macs.
        density = np.empty((resolution, resolution, resolution), dtype=np.float32)
        yy, zz = torch.meshgrid(axis, axis, indexing="ij")
        for first in range(0, resolution, 4):
            xx = axis[first:first + 4, None, None].expand(-1, resolution, resolution)
            points = torch.stack((xx, yy.expand_as(xx), zz.expand_as(xx)), dim=-1).reshape(-1, 3).to(device)
            values = model.renderer.query_triplane(model.decoder, points, code)["density_act"]
            density[first:first + len(xx)] = values.reshape(len(xx), resolution, resolution).cpu().numpy()
        if not np.isfinite(density).all() or density.max() <= threshold:
            raise ValueError("LOCAL_OBJECT_SURFACE_INVALID")
        # Close isosurfaces that touch the sampled cube instead of exporting open rims.
        density[[0, -1], :, :] = 0
        density[:, [0, -1], :] = 0
        density[:, :, [0, -1]] = 0
        vertices, faces, _, _ = marching_cubes(density, threshold, allow_degenerate=False)
        vertices = vertices / (resolution - 1) * (2 * radius) - radius
        mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=True)
        mesh.fix_normals(multibody=True)
        spec = importlib.util.spec_from_file_location("object_geometry", Path(__file__).with_name("model-3d-object-geometry.py"))
        geometry = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(geometry)
        samples, positions, scales, quaternion = geometry.surface_samples(mesh)
        colors = model.renderer.query_triplane(model.decoder, torch.from_numpy(samples).to(device), code)["color"].cpu().numpy()
        vertex_colors = model.renderer.query_triplane(model.decoder, torch.from_numpy(mesh.vertices.astype(np.float32)).to(device), code)["color"].cpu().numpy()
    emit(stage="EXPORTING LOCAL SPLAT")
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    geometry.export_splats(output, positions, scales, quaternion, colors)
    # GLB is a companion generated surface, not a relabelled Gaussian file.
    glb = trimesh.Trimesh(vertices=mesh.vertices[:, [1, 2, 0]], faces=mesh.faces, vertex_colors=vertex_colors, process=False)
    (output / "model.partial.glb").write_bytes(glb.export(file_type="glb"))
    (output / "model.partial.glb").replace(output / "model.glb")
    info = {"count": len(samples), "fovY": 40, "aspect": 1, "depth": 2.5, "device": device,
            "geometryMode": "estimated-object", "model": "TripoSR", "profile": "object-surface-v1",
            "hiddenSurfaces": "generated-estimate", "geometry": geometry.geometry_report(mesh),
            "inferenceSeconds": round(time.monotonic() - start, 3)}
    (output / "splat-info.json").write_text(json.dumps(info))
    emit(stage="DONE", **info)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        if "--debug" in sys.argv:
            import traceback
            traceback.print_exc()
        known = {"LOCAL_OBJECT_UNAVAILABLE", "LOCAL_OBJECT_BACKGROUND_FAILED", "LOCAL_OBJECT_SURFACE_INVALID", "IMAGE_DIMENSIONS_TOO_LARGE"}
        code = str(error) if str(error) in known else "LOCAL_SPLAT_OUT_OF_MEMORY" if "out of memory" in str(error).lower() else "LOCAL_SPLAT_FAILED"
        emit(error=code)
        sys.exit(1)

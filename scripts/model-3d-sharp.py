"""Offline single-image Gaussian inference using the official Apple predictor."""
import argparse
import json
from pathlib import Path
import socket
import sys
import time


def emit(**data):
    print("CP3D_SHARP:" + json.dumps(data), flush=True)


def offline(*_args, **_kwargs):
    raise RuntimeError("LOCAL_NETWORK_DISABLED")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--diagnose", action="store_true")
    parser.add_argument("--debug", action="store_true")
    parser.add_argument("--input")
    parser.add_argument("--output")
    parser.add_argument("--checkpoint")
    args = parser.parse_args()
    # The installation downloads weights separately. Inference cannot connect
    # to a network, including through optional third-party model helpers.
    socket.socket.connect = offline
    socket.create_connection = offline
    import numpy as np
    import torch
    import torch.nn.functional as functional
    from PIL import Image
    from sharp.models import PredictorParams, create_predictor
    from sharp.utils import io
    from sharp.utils.gaussians import save_ply, unproject_gaussians
    from sharp.utils.color_space import linearRGB2sRGB

    torch.set_num_threads(4)
    device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
    if args.diagnose:
        print(json.dumps({"ready": True, "device": str(device)}))
        return
    start = time.monotonic()
    with Image.open(args.input) as source:
        if source.width * source.height > 40_000_000:
            raise ValueError("IMAGE_DIMENSIONS_TOO_LARGE")
    emit(stage="LOADING LOCAL MODEL", device=str(device))
    predictor = create_predictor(PredictorParams())
    predictor.load_state_dict(torch.load(args.checkpoint, map_location="cpu", weights_only=True))
    predictor.eval().to(device)
    emit(stage="PREPROCESSING")
    # io.load_rgb respects EXIF orientation and estimates focal length if absent.
    image, _, focal = io.load_rgb(Path(args.input))
    height, width = image.shape[:2]
    if height * width > 40_000_000:
        raise ValueError("IMAGE_DIMENSIONS_TOO_LARGE")
    with torch.inference_mode():
        pixels = torch.from_numpy(image.copy()).float().to(device).permute(2, 0, 1) / 255
        resized = functional.interpolate(pixels[None], size=(1536, 1536), mode="bilinear", align_corners=True)
        emit(stage="GENERATING LOCAL SPLAT")
        gaussians_ndc = predictor(resized, torch.tensor([float(focal / width)], device=device, dtype=torch.float32))
        intrinsics = torch.tensor([[focal * 1536 / width, 0, 768, 0], [0, focal * 1536 / height, 768, 0],
                                   [0, 0, 1, 0], [0, 0, 0, 1]], device=device, dtype=torch.float32)
        gaussians = unproject_gaussians(gaussians_ndc, torch.eye(4, device=device), intrinsics, (1536, 1536))
        emit(stage="EXPORTING LOCAL SPLAT")
        output = Path(args.output)
        output.mkdir(parents=True, exist_ok=True)
        save_ply(gaussians, focal, (height, width), output / "model.partial.ply")
        # Standard .splat: xyz, physical scales, RGBA, quaternion wxyz.
        positions = gaussians.mean_vectors.flatten(0, 1).cpu().numpy()
        scales = gaussians.singular_values.flatten(0, 1).cpu().numpy()
        rotations = gaussians.quaternions.flatten(0, 1).cpu().numpy()
        colors = linearRGB2sRGB(gaussians.colors.flatten(0, 1)).cpu().numpy()
        opacity = gaussians.opacities.flatten().cpu().numpy()
        count = len(positions)
        records = np.zeros(count, dtype=[("position", "<f4", 3), ("scale", "<f4", 3), ("rgba", "u1", 4), ("rotation", "u1", 4)])
        records["position"] = positions
        records["scale"] = scales
        records["rgba"][:, :3] = np.clip(colors * 255, 0, 255).astype(np.uint8)
        records["rgba"][:, 3] = np.clip(opacity * 255, 0, 255).astype(np.uint8)
        records["rotation"] = np.clip(rotations * 128 + 128, 0, 255).astype(np.uint8)
        records.tofile(output / "model.partial.splat")
        info = {"count": count, "fovY": float(2 * np.arctan(height / (2 * focal)) * 180 / np.pi),
                "aspect": width / height, "depth": float(np.median(positions[:, 2])), "device": str(device),
                "inferenceSeconds": round(time.monotonic() - start, 3)}
        (output / "splat-info.json").write_text(json.dumps(info))
        (output / "model.partial.ply").replace(output / "model.ply")
        (output / "model.partial.splat").replace(output / "model.splat")
        emit(stage="DONE", **info)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        if "--debug" in sys.argv:
            import traceback
            traceback.print_exc()
        # Never forward raw exception messages, paths or user image contents.
        name = str(error).lower()
        code = "LOCAL_SPLAT_OUT_OF_MEMORY" if "out of memory" in name else "LOCAL_SPLAT_FAILED"
        if "image_dimensions_too_large" in name:
            code = "IMAGE_DIMENSIONS_TOO_LARGE"
        emit(error=code)
        sys.exit(1)

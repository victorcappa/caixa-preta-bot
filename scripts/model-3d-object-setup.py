"""Install the pinned, free TripoSR object generator in a private local environment."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import urllib.request
import venv

REVISION = "107cefdc244c39106fa830359024f6a2f1c78871"
MODEL_REVISION = "5b521936b01fbe1890f6f9baed0254ab6351c04a"
DINO_REVISION = "f205d5d8e640a89a2b8ef0369670dfc37cc07fc2"
ROOT = Path(__file__).resolve().parents[1]
DEST = Path(os.environ.get("CAIXA_PRETA_OBJECT_DIR", ROOT / ".runtime/model-3d-local/object")).resolve()


def download(url, target):
    if target.is_file() and target.stat().st_size:
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    partial = target.with_suffix(target.suffix + ".partial")
    print(f"Baixando {target.name}…", flush=True)
    urllib.request.urlretrieve(url, partial)
    partial.replace(target)


def main():
    if sys.version_info < (3, 11):
        raise SystemExit("Use Python 3.11 ou superior.")
    DEST.mkdir(parents=True, exist_ok=True)
    archive = DEST / f"triposr-{REVISION}.tar.gz"
    download(f"https://codeload.github.com/VAST-AI-Research/TripoSR/tar.gz/{REVISION}", archive)
    source = DEST / f"TripoSR-{REVISION}"
    if not source.exists():
        with tarfile.open(archive) as bundle:
            bundle.extractall(DEST, filter="data")
    environment = DEST / "venv"
    if not (environment / "bin/python").exists():
        venv.create(environment, with_pip=True)
    python = str(environment / "bin/python")
    packages = ["torch==2.10.0", "torchvision==0.25.0", "numpy==2.2.6", "scipy==1.16.3",
                "transformers==4.44.2", "huggingface-hub==0.36.0", "omegaconf==2.3.0",
                "einops==0.8.2", "trimesh==4.6.8", "rembg==2.0.69", "onnxruntime==1.23.2",
                "scikit-image==0.25.2", "Pillow==11.3.0", "plyfile==1.1.3", "imageio==2.37.0"]
    subprocess.run([python, "-m", "pip", "install", "--disable-pip-version-check", *packages], check=True)
    # Our predictor uses skimage marching cubes on CPU, not CUDA/torchmcubes.
    # A tiny import adapter preserves the upstream interface without native compilation.
    adapter = source / "tsr/models/isosurface.py"
    original = adapter.read_text()
    if "from torchmcubes import marching_cubes" in original:
        adapter.write_text(original.replace("from torchmcubes import marching_cubes", '''from skimage.measure import marching_cubes as cpu_marching_cubes

def marching_cubes(level, threshold):
    vertices, faces, _, _ = cpu_marching_cubes(level.detach().cpu().numpy(), threshold)
    # torchmcubes returns reversed coordinates; upstream reverses these again.
    return torch.from_numpy(vertices[:, [2, 1, 0]].copy()), torch.from_numpy(faces.copy())
'''))
    for name in ("config.yaml", "model.ckpt"):
        download(f"https://huggingface.co/stabilityai/TripoSR/resolve/{MODEL_REVISION}/{name}", DEST / "weights" / name)
    download(f"https://huggingface.co/facebook/dino-vitb16/resolve/{DINO_REVISION}/config.json", DEST / "dino/config.json")
    download("https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx", DEST / "rembg/u2net.onnx")
    (DEST / "installation.json").write_text(json.dumps({"revision": REVISION, "modelRevision": MODEL_REVISION,
        "dinoRevision": DINO_REVISION, "source": source.name, "model": "TripoSR", "license": "MIT",
        "marchingCubes": "scikit-image CPU adapter; no CUDA dependency"}, indent=2))
    print("Objeto 360° local instalado. Use Verificar novamente na aba modelo-3D.", flush=True)


if __name__ == "__main__":
    main()

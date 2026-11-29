"""Install Apple's SHARP in a private environment; no RunPod or image upload."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import urllib.request
import venv

REVISION = "aed6527499ef91cba3b54c18d49a870f25947190"
MODEL_URL = "https://ml-site.cdn-apple.com/models/sharp/sharp_2572gikvuh.pt"
ROOT = Path(__file__).resolve().parents[1]
DEST = Path(os.environ.get("CAIXA_PRETA_SHARP_DIR", ROOT / ".runtime/model-3d-local/sharp")).resolve()


def download(url, target):
    if target.exists():
        return
    partial = target.with_suffix(target.suffix + ".partial")
    print(f"Baixando {target.name}…", flush=True)
    urllib.request.urlretrieve(url, partial)
    partial.replace(target)


def main():
    if sys.version_info < (3, 11):
        raise SystemExit("Use Python 3.11 ou superior (recomendado: python3.13).")
    DEST.mkdir(parents=True, exist_ok=True)
    archive = DEST / f"sharp-{REVISION}.tar.gz"
    download(f"https://codeload.github.com/apple-aiml-research/ml-sharp/tar.gz/{REVISION}", archive)
    source = DEST / f"ml-sharp-{REVISION}"
    if not source.exists():
        with tarfile.open(archive) as bundle:
            bundle.extractall(DEST, filter="data")
    environment = DEST / "venv"
    if not (environment / "bin/python").exists():
        venv.create(environment, with_pip=True)
    python = str(environment / "bin/python")
    # Inference imports the predictor directly. gsplat is a CUDA-only video
    # renderer and is deliberately not installed on this Mac-only path.
    packages = ["torch==2.10.0", "torchvision==0.25.0", "timm==1.0.25",
                "numpy", "scipy", "plyfile", "pillow-heif", "imageio", "matplotlib", "click"]
    subprocess.run([python, "-m", "pip", "install", "--disable-pip-version-check", *packages], check=True)
    subprocess.run([python, "-m", "pip", "install", "--disable-pip-version-check", "--no-deps", str(source)], check=True)
    download(MODEL_URL, DEST / "sharp_2572gikvuh.pt")
    (DEST / "installation.json").write_text(json.dumps({"revision": REVISION, "modelUrl": MODEL_URL}, indent=2))
    print("SHARP local instalado. Use Verificar novamente na aba modelo-3D.", flush=True)


if __name__ == "__main__":
    main()

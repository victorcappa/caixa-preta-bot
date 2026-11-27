"""Run the installed free metal-gauss trainer using the silhouette seed."""
import sys
from pathlib import Path

import numpy as np
import torch
from PIL import Image
import metal_gauss.blender as blender
import metal_gauss.train as trainer

original = blender.load_blender

def seeded_scene(root, *args, **kwargs):
    scene = original(root, *args, **kwargs)
    seed = np.load(Path(root) / "seed.npz")
    scene.points = seed["points"]
    scene.colors = seed["colors"]
    # The intro has a black background. Train with the actual alpha over black
    # so the optimiser does not create white background Gaussians at the edges.
    for view in scene.train:
        height, width = view.image.shape[:2]
        image = Image.open(Path(root) / "views" / view.name).convert("RGBA").resize((width,height),Image.Resampling.LANCZOS)
        rgba = np.asarray(image, dtype=np.float32)
        rgb = rgba[..., :3] * rgba[..., 3:4] / 255.
        view.image = torch.from_numpy(rgb.astype(np.uint8))
    scene.heldout = scene.train  # calibration only; not independent validation
    return scene

blender.load_blender = seeded_scene
original_render = trainer.render
def render_on_black(*args,**kwargs):
    kwargs["background"] = (0.,0.,0.)
    return original_render(*args,**kwargs)
trainer.render = render_on_black
if __name__ == "__main__":
    trainer.main()

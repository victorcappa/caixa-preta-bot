"""Render actual trained Gaussians from training and intermediate cameras."""
import argparse
import math
from pathlib import Path
import numpy as np
import torch
from PIL import Image, ImageDraw
from metal_gauss import render
from metal_gauss.io import load_ply

ap = argparse.ArgumentParser()
ap.add_argument("source", type=Path)
ap.add_argument("destination", type=Path)
args = ap.parse_args()
s = load_ply(args.source, device="mps")
W = H = 448
f = .88 * W * 4 / 2
K = torch.tensor([[f,0,W/2],[0,f,H/2],[0,0,1]],dtype=torch.float32)
sheet = Image.new("RGB", (W*5,H+30))
for i, degree in enumerate([0,22.5,90,180,270]):
    angle = math.radians(degree)
    eye = np.array([math.sin(angle)*4,0,math.cos(angle)*4])
    back = eye / np.linalg.norm(eye)
    right = np.cross([0.,1.,0.],back)
    c2w = np.eye(4)
    c2w[:3,:3] = np.stack([right,[0,1,0],back],axis=1)
    c2w[:3,3] = eye
    vm = torch.tensor(np.linalg.inv(c2w @ np.diag([1,-1,-1,1])),dtype=torch.float32)
    with torch.no_grad():
        rgb,_,_ = render(s.means,s.quats,s.scales,s.opacities,s.sh,K,vm,W,H,
                         sh_degree=0,backend="metal",background=(0,0,0))
    image = Image.fromarray((rgb.cpu().numpy().clip(0,1)*255).astype(np.uint8))
    sheet.paste(image,(i*W,0))
    ImageDraw.Draw(sheet).text((i*W+12,H+8),str(degree)+" deg",fill="white")
args.destination.parent.mkdir(parents=True,exist_ok=True)
sheet.save(args.destination)
print(args.destination,flush=True)

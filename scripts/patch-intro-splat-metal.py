"""Fix metal-gauss 0.2.1's queue/encoder handoff in this isolated venv.

PyTorch owns the Metal stream: finish its active encoder and obtain the command
buffer inside its dispatch queue before beginning the custom encoder.
"""
from pathlib import Path
import metal_gauss

source = Path(metal_gauss.__file__).parent / "csrc" / "rasterize.mm"
text = source.read_text()
old = """id<MTLCommandBuffer> cb = torch::mps::get_command_buffer();
        dispatch_sync(torch::mps::get_dispatch_queue(), ^{"""
new = """dispatch_sync(torch::mps::get_dispatch_queue(), ^{
            at::mps::getCurrentMPSStream()->endKernelCoalescing();
            id<MTLCommandBuffer> cb = torch::mps::get_command_buffer();"""
count = text.count(old)
if not count:
    if new in text:
        print("Metal queue patch already applied")
    else:
        raise RuntimeError("Unexpected rasterizer version; refusing to patch")
else:
    text = "#include <ATen/mps/MPSStream.h>\n" + text.replace(old, new)
    source.write_text(text)
    print(f"Patched {count} Metal queue/encoder handoffs in isolated environment")

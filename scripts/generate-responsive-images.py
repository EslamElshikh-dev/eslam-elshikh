"""Regenerate committed screenshot variants with Pillow; not needed during deployment."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
sources = [
    'assets/case-results/tawod-current-20261010.webp',
    'assets/products/kermez-overview-20261007.webp',
    'assets/projects/alya-catalog-20261007.webp',
    'assets/projects/bowdy-labs.webp',
    'assets/case-results/sama-current-20261010.webp',
    'assets/products/sama-overview.webp',
]
destination = root / 'assets/responsive/20261211'
destination.mkdir(parents=True, exist_ok=True)
for source in sources:
    original = root / source
    with Image.open(original) as image:
        for width in (480, 800):
            height = round(image.height * width / image.width)
            resized = image.resize((width, height), Image.Resampling.LANCZOS)
            target = destination / f'{original.stem}-{width}.webp'
            resized.save(target, 'WEBP', quality=88, method=6)
            print(f'{target.relative_to(root)}: {width}x{height}, {target.stat().st_size} bytes')

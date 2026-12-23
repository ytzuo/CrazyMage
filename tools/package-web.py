"""Package Vite's multi-page build at the ZIP root, plus the gallery preview."""
import argparse
import hashlib
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
PAGES = ("index.html", "bestiary.html", "upgrades.html", "relics.html")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "unstable-mage-web.zip")
    out = parser.parse_args().out
    dist = ROOT / "dist"
    files = {page: dist / page for page in PAGES}
    files["cover.webp"] = ROOT / "assets/readme/arenas.webp"
    for path in sorted((dist / "assets").rglob("*")):
        if path.is_file() and not path.name.startswith("."):
            files[path.relative_to(dist).as_posix()] = path
    if not any(name.endswith(".js") for name in files):
        raise SystemExit("Missing Vite assets. Run npm run build first.")
    for name, path in files.items():
        if path.is_symlink() or not path.is_file() or not path.stat().st_size:
            raise SystemExit(f"Missing or invalid file: {name}")
    with ZipFile(out, "w", compression=ZIP_DEFLATED) as archive:
        for name, path in files.items():
            archive.write(path, name)
    print(f"{hashlib.sha256(out.read_bytes()).hexdigest()}  {out}")


if __name__ == "__main__":
    main()

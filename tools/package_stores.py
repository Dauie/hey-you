"""Package the same source for Chrome, Firefox and Opera. Run with Python 3."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"


def package(store):
    manifest = json.loads((SRC / "manifest.json").read_text(encoding="utf-8"))
    if store == "firefox":
        del manifest["minimum_chrome_version"]
        manifest["background"] = {"scripts": [manifest["background"]["service_worker"]], "type": "module"}
        manifest["browser_specific_settings"] = {"gecko": {
            "id": "hey-you@marchingbearlabs",
            "strict_min_version": "142.0",
            "data_collection_permissions": {"required": ["none"]},
        }}

    files = {"LICENSE": (ROOT / "LICENSE").read_bytes()}
    for path in sorted(SRC.rglob("*")):
        if path.is_file() and not any(part.startswith(".") for part in path.relative_to(SRC).parts):
            files[path.relative_to(SRC).as_posix()] = path.read_bytes()
    if store == "firefox":
        files["manifest.json"] = (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode()

    target = ROOT / "dist" / f"hey-you-{manifest['version']}-{store}.zip"
    target.parent.mkdir(exist_ok=True)
    with ZipFile(target, "w") as archive:
        for name, data in sorted(files.items()):
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            if name == "LICENSE" or Path(name).suffix in {".js", ".json", ".html", ".css", ".svg"}:
                data = data.replace(b"\r\n", b"\n")
            archive.writestr(info, data, compress_type=ZIP_DEFLATED)
    print(target)


if __name__ == "__main__":
    for store in ("chrome", "firefox", "opera"):
        package(store)

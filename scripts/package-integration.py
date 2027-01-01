"""Build the same flat, allowlisted Marketplace ZIP on every machine."""
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED

root = Path("custom_components/dashy")
out = Path("dist/integration")
manifest = json.loads((root / "manifest.json").read_text())
hacs = json.loads(Path("hacs.json").read_text())
assert manifest["domain"] == root.name and manifest["config_flow"]
assert hacs["zip_release"] and hacs["filename"] == "dashy.zip"
files = [
    "__init__.py", "config_flow.py", "dashboard.py", "manifest.json",
    "translations/en.json", "brand/icon.png", "panel.js", "kiosk.html", "LICENSE",
]
module = (out / "panel.js").read_bytes()
assert b"dashy-marketplace-panel" in module
(root / "panel.js").write_bytes(module)
(root / "kiosk.html").write_bytes((out / "kiosk.html").read_bytes())
with ZipFile(out / "dashy.zip", "w", ZIP_STORED) as archive:
    for name in files:
        src = Path(name) if name == "LICENSE" else root / name
        assert not src.is_symlink() and (src == Path("LICENSE") or root.resolve() in src.resolve().parents)
        data = src.read_bytes()
        assert b"PRIVATE_BUILD_CANARY" not in data
        info = ZipInfo(name)
        info.external_attr = 0o100644 << 16
        archive.writestr(info, data)
with ZipFile(out / "dashy.zip") as archive:
    assert archive.namelist() == files and archive.testzip() is None
print("Dashy", manifest["version"], "→", out / "dashy.zip")

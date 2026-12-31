"""Stamp the website with its Git version and create the static server package."""

import json
import shutil
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parent
SITE = ROOT / "navit-mapserver"
FILES = (
    ".htaccess", "index.html", "app.js", "style.css", "navit.png",
    "favicon.ico", "dm-sans.ttf", "OFL.txt", "countries.json", "release.json",
)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def build():
    version = git("describe", "--tags", "--always")
    # Generated copies and archives must not make a clean source tree look dirty.
    if git("status", "--porcelain", "--", *FILES, "build.py", "docs"):
        version += "-dirty"
    script = f"document.getElementById('git-version').textContent = {json.dumps('Git ' + version)};\n"
    (ROOT / "version.js").write_text(script, encoding="utf-8")

    SITE.mkdir(exist_ok=True)
    for name in (*FILES, "version.js"):
        shutil.copyfile(ROOT / name, SITE / name)
    shutil.copytree(ROOT / "user-guide", SITE / "user-guide", dirs_exist_ok=True)
    with ZipFile(ROOT / "navit-mapserver.zip", "w", ZIP_DEFLATED) as archive:
        for path in sorted(SITE.rglob("*")):
            if path.is_file() and path.name != ".DS_Store":
                archive.write(path, path.relative_to(SITE))
    print(f"Built navit-mapserver.zip from Git {version}")


if __name__ == "__main__":
    build()

"""Stamp the website with its Git version and create the static server package."""

import argparse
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


def prepare_pages():
    # Pages does not process Apache headers. A meta policy cannot set frame-ancestors.
    config = (SITE / ".htaccess").read_text(encoding="utf-8")
    header = next(line for line in config.splitlines()
                  if line.startswith("Header always set Content-Security-Policy "))
    policy = header.split('"')[1].replace("frame-ancestors 'none'; ", "")
    meta = f'<meta http-equiv="Content-Security-Policy" content="{policy}">'
    for page in [SITE / "index.html", *(SITE / "user-guide").glob("*.html")]:
        html = page.read_text(encoding="utf-8")
        page.write_text(html.replace("<head>", f"<head>\n  {meta}", 1), encoding="utf-8")
    (SITE / ".htaccess").unlink()


def build(pages=False):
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
    if pages:
        prepare_pages()
        return
    with ZipFile(ROOT / "navit-mapserver.zip", "w", ZIP_DEFLATED) as archive:
        for path in sorted(SITE.rglob("*")):
            if path.is_file() and path.name != ".DS_Store":
                archive.write(path, path.relative_to(SITE))
    print(f"Built navit-mapserver.zip from Git {version}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pages", action="store_true", help="Prepare GitHub Pages instead of an Apache ZIP")
    build(pages=parser.parse_args().pages)

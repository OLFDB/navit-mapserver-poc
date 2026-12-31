import re
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph

project = "Navit Map Server"
language = "en"
html_theme = "sphinx_rtd_theme"
html_title = "Navit Map Server User Guide"
html_theme_options = {"navigation_depth": 2}
html_static_path = ["_static"]
html_favicon = "_static/favicon.ico"
html_js_files = ["guide-search.js"]


def clean_theme(output):
    """Remove obsolete browser workarounds and repair the theme fonts for Firefox."""
    css_path = output / "_static/css/theme.css"
    css = css_path.read_text(encoding="utf-8")
    css = re.sub(r"(?<=[{;])\*[a-z-]+:[^;}]*;?", "", css)
    for declaration in (
        "-webkit-text-size-adjust:100%;",
        "outline-none:false;",
        "filter:progid:DXImageTransform.Microsoft.gradient(enabled = false);",
        "filter:alpha(opacity=40);",
    ):
        css = css.replace(declaration, "")
    css = re.sub(r"[^{}]+::-moz-focus-inner\{[^}]*\}", "", css)
    css = re.sub(r"[^{}]+\{orphans:3;widows:3\}", "", css)
    for name in ("fontawesome-webfont", "Roboto-Slab-Bold"):
        path = css_path.parent / "fonts" / f"{name}.woff2"
        with TTFont(path) as font:
            outlines = font["glyf"]
            if name == "Roboto-Slab-Bold":
                # The nonbreaking space references an empty space glyph.
                # Keep its advance width in hmtx and use an empty outline.
                outlines["nonbreakingspace"] = Glyph()
            for glyph_name in font.getGlyphOrder():
                glyph = outlines[glyph_name]
                if glyph.numberOfContours:
                    glyph.recalcBounds(outlines)
            font.save(path)
        css = re.sub(rf"({name}\.woff2)\?\w+", r"\1?v=2", css)
    css_path.write_text(css, encoding="utf-8")


def prepare_html(app, exception):
    """Prepare the guide for the map server's script-src policy."""
    if exception or app.builder.name != "html":
        return
    output = Path(app.outdir)
    clean_theme(output)
    for page in output.glob("*.html"):
        html = page.read_text(encoding="utf-8")
        html = re.sub(r"theme\.css\?v=\w+", "theme.css?v=3", html)
        for number, script in enumerate(re.findall(r"<script>(.*?)</script>", html, re.S)):
            path = f"_static/{page.stem}-init-{number}.js"
            (output / path).write_text(script.strip() + "\n", encoding="utf-8")
            html = html.replace(f"<script>{script}</script>", f'<script src="{path}"></script>')
        page.write_text(html, encoding="utf-8")


def setup(app):
    app.connect("build-finished", prepare_html)

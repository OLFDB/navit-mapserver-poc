# Navit Map Server developer guide

The app displays an interactive world map and offers Navit maps from the
[gh-actions-mapserver releases on GitHub](https://github.com/navit-gps/gh-actions-mapserver/releases).
The interface is in English.

The web server serves static files. The browser requests release metadata
from the GitHub API. When the user selects a map, the browser downloads the
`.bin` file directly from GitHub. The web server needs neither map storage
nor a GitHub access token.

## Run locally

Start an HTTP server with Python 3 from the project directory.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [http://127.0.0.1:8080/](http://127.0.0.1:8080/). If port 8080 is
busy, change the port in both the command and the URL. Press Ctrl+C to
stop the server.

Use HTTP or HTTPS to load the JavaScript module and make `fetch` requests.
Opening `index.html` directly from disk can trigger browser restrictions
on local files. Use a current browser with Canvas 2D, the Popover API,
`AbortSignal.any()` and `AbortSignal.timeout()`. The app runs without a
build step or package installation.

## Files and deployment

| File | Purpose |
| --- | --- |
| [index.html](index.html) | Header, calendar, map canvas, search and controls |
| [.htaccess](.htaccess) | Apache directory index and Content Security Policy (CSP) |
| [style.css](style.css) | Layout, calendar, responsive styles and typography |
| [app.js](app.js) | GitHub requests, file matching, search, map rendering and downloads |
| [version.js](version.js) | Generated Git version displayed in the footer |
| [countries.json](countries.json) | English names, file prefixes, label positions and country boundaries |
| [release.json](release.json) | Local fallback list if the initial GitHub request fails |
| [navit.png](navit.png) | [Navit desktop icon](https://github.com/navit-gps/navit/blob/trunk/navit/icons/desktop_icons/128x128/navit.png) |
| [favicon.ico](favicon.ico) | Browser tab icon derived from the Navit logo |
| [dm-sans.ttf](dm-sans.ttf), [OFL.txt](OFL.txt) | Local DM Sans font and license |

### Publish with GitHub Pages

The [GitHub Pages site](https://olfdb.github.io/navit-mapserver-poc/) hosts
the map server and its [user guide](https://olfdb.github.io/navit-mapserver-poc/user-guide/index.html).
The [Pages workflow](.github/workflows/pages.yml) publishes the site on every
push to `master`. A push publishes the committed files from GitHub, so you
can skip the local ZIP build.

#### One-time setup

1. Open [Settings → Pages](https://github.com/OLFDB/navit-mapserver-poc/settings/pages)
   with repository admin or maintainer access. For a fork, open the Pages
   settings of your own repository.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
   See [GitHub's publishing source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
3. Check that `.github/workflows/pages.yml` and `build.py` are on the
   default branch. The workflow listens for pushes to `master`. If your
   fork uses a different branch, update `on.push.branches` in the workflow.
4. If you have local changes to the workflow or build script, commit and
   push them from the repository root.

   ```sh
   git add .github/workflows/pages.yml build.py
   git commit -m "Publish Navit Map Server to GitHub Pages"
   git push origin master
   ```

   If the files are already on GitHub, start the first deployment manually
   as described below.

#### Run and verify a deployment

Open [Actions](https://github.com/OLFDB/navit-mapserver-poc/actions), select
**Publish Navit Map Server**, then choose **Run workflow**, select
`master` and confirm with **Run workflow**. This also lets you republish
an existing commit. [GitHub's manual workflow guide](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)

The **build** job installs the documentation dependencies, builds the
Sphinx guide and runs `python build.py --pages`. It uploads only the
`navit-mapserver/` directory. The **deploy** job publishes that artifact
to the `github-pages` environment. It uses the workflow's `pages: write`
and `id-token: write` permissions.

After both jobs succeed, open the URL shown in the deployment. Check the
Git version in the footer against the deployed commit, select a country
and open **User guide**. For a fork, use the URL shown by GitHub instead
of the example above.

If a job fails, open its log under **Actions**. For a build failure, check
the Sphinx and Python output. For a deployment failure, check the Pages
source, the workflow permissions and any approval required by the
`github-pages` environment.

GitHub Pages serves `index.html` at the project URL. The Pages build
removes `.htaccess` from the output and adds the Content Security Policy
to the HTML pages as a meta tag. This form of CSP cannot enforce
`frame-ancestors`. The browser still downloads the maps directly from GitHub.

### Deploy to Apache

The archive `navit-mapserver.zip` contains these files and the HTML user guide
in `user-guide/`. The **User guide** link opens `user-guide/index.html`. Extract them
together into a public web directory. Relative paths allow deployment at
the domain root or in a subdirectory such as `/navit/`. The entry point
is `index.html`.

Serve JavaScript with a suitable MIME type such as `text/javascript`.
Keep the hidden `.htaccess` file next to `index.html` when uploading the app.
Apache needs `mod_dir`, `mod_headers` and `mod_rewrite`. In the server's directory
configuration, use `AllowOverrideList DirectoryIndex Header RewriteEngine RewriteRule`
or `AllowOverride Indexes FileInfo`, and enable `FollowSymLinks` or
`SymLinksIfOwnerMatch`. The app serves `index.html` at `/navit/`
and the guide at `/navit/user-guide/`. The rewrite rule maps these two
directory paths internally to their index files.
If a front-end server handles directory requests before Apache, configure
its directory index or forward the requests to Apache. The policy
allows local assets and requests to this repository's GitHub release endpoints.
Check the response headers for `index.html` and confirm that
`Content-Security-Policy` appears once. If the server already sets a policy,
merge the rules in the server configuration. Clients also need access to GitHub
and the destinations of its download redirects.

Run `python3 build.py` from the Git checkout before deployment. It updates
`version.js`, the `navit-mapserver/` directory and the ZIP. The footer shows
the Git tag or abbreviated commit from `git describe --tags --always`.
The suffix `-dirty` indicates uncommitted changes to the site or documentation
sources. The server serves the generated version without access to Git.
Rebuild the guide first if its sources changed.

```sh
python3 -m pip install -r docs/requirements.txt
sphinx-build -W -b html -d /tmp/navit-guide-doctrees docs user-guide
python3 build.py
python3 -m zipfile -t navit-mapserver.zip
```

## Browser workflow

1. At startup, `app.js` loads geometry from `countries.json` and creates a
   `Path2D` object for each territory. `paths` holds the map territories.
   `countries` groups them by file prefix for the list.
2. `loadRelease()` requests the latest release. `applyRelease()` clears the
   old file lists, matches the new maps to territories and updates the map
   and list. The selected country's region list stays open if it still has files.
3. `render()` filters by continent or search term. Search matches country
   names, region names and file prefixes. It ignores case and diacritics.
   A search for a region such as `Bavaria` displays the matching download directly.
4. `hit()` converts pointer positions to map coordinates. For a country with
   one file, `canvas.onpointerup` opens the download URL using `location.assign()`.
   For multiple files, `openCountry()` displays the region list. `row()` creates
   a download link using the original `browser_download_url`.

## Release selection and calendar

The `repo` constant in `app.js` identifies the GitHub repository. The paths
below are relative to `https://api.github.com/repos/navit-gps/gh-actions-mapserver`.

| Request | Purpose |
| --- | --- |
| `GET /releases/latest` | Default selection on each page load |
| `GET /releases/tags/YYYY-MM-DD` | Maps for a selected date |
| `GET /releases?per_page=15&page=N` | Available dates for the calendar |

`latest` holds the newest release date found at startup. `current` holds
the active date. `releases` caches previously loaded releases in page memory.
**Latest** returns to the release found at startup. Reload the page to
check GitHub for a newer release.

`loadHistory()` fetches pages of releases when the calendar opens and as
the user navigates to earlier months. The `available` set contains only
dates in `YYYY-MM-DD` format whose releases include at least one `.bin` file.
`renderCalendar()` enables those dates. Availability applies to the whole
release. A particular country may have no files on an enabled date.

The calendar assumes releases arrive in reverse chronological order.
`oldest` tracks the earliest date checked so far. If a request fails,
the calendar offers **Retry loading dates**.

The app disables downloads during a release change. A new request cancels
any pending release request. If the change fails, the previous selection
stays active. If the first request fails, the app uses `release.json`.
This file contains metadata and links only. Downloads still require a
connection to GitHub.

## Matching maps to territories

Each entry in `countries.json` contains four values. This abbreviated example
shows Germany's entry with the polygon data omitted.

```json
{
  "DE": ["Germany", "europe-germany", [9.678348, 50.961733], []]
}
```

- The object key identifies the territory, usually with a two-letter
  country code. The list uses it to generate the flag.
- The first value is the English display name. The second is the file
  prefix. A value of `null` means the territory has no associated map.
- The third value is the label position in degrees, in `[longitude, latitude]` order.
- The fourth value is a list of polygons. Each polygon contains rings
  of coordinate pairs. The first ring defines the outer boundary and
  subsequent rings define holes. An empty list draws a point at the
  label position, as for the Azores.

The geometry comes from [Natural Earth, Admin 0 Countries, 1:50m](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson).
`mercator()` projects latitude values. `draw()` fills the shapes using
the `evenodd` rule. `hit()` uses the same rule to identify clicked areas.

### Adding a new map file

For `europe-germany-bayern-2026-11-12.bin`, `applyRelease()` strips the date
and extension, then finds the longest matching prefix, `europe-germany`.
The `translations` table turns the remaining `bayern` into **Bavaria**.
The filename determines the match regardless of the label position.

New regions under a known prefix appear automatically. Add an entry to
`translations` if a region needs a more readable English name. A file with
an unknown prefix still appears in the list and search. To make it
selectable on the world map, add a territory to `countries.json` or
update an existing territory's prefix.

Several territories can share a prefix. For example, Ireland and Northern
Ireland share a map. When adding a group, check which territory represents
it in the list during `countries` initialization. The world map displays
national boundaries, with individual states available in the region list.

## Update the local fallback list

The bundled `release.json` contains 330 file entries from 12 November 2026.
The fallback list requires manual updates. The script below fetches the
latest release and replaces the file after validating the response.
Rebuild the deployment archive afterward.

```sh
python3 - <<'PY'
import json
from pathlib import Path
from urllib.request import urlopen

url = "https://api.github.com/repos/navit-gps/gh-actions-mapserver/releases/latest"
with urlopen(url, timeout=30) as response:
    release = json.load(response)

fields = ("name", "size", "browser_download_url")
assets = [
    {field: asset[field] for field in fields}
    for asset in release["assets"] if asset["name"].endswith(".bin")
]
if not assets:
    raise SystemExit("No map files found.")
data = {"tag_name": release["tag_name"], "assets": assets}
target = Path("release.json")
temporary = target.with_suffix(".tmp")
temporary.write_text(json.dumps(data, indent=1), encoding="utf-8")
temporary.replace(target)
print(data["tag_name"], len(assets))
PY
```

## Pre-deployment checks

| Test | Expected result |
| --- | --- |
| Reload the page | **Map date** shows the latest release date. The map opens on Europe. |
| Click Germany | The region list opens. The 12 November 2026 release contains 16 entries. |
| Search for `Bavaria` | **Germany · Bavaria** links to a file ending in `-bayern-YYYY-MM-DD.bin`. |
| Open the calendar and check November 2026 | The 4th is disabled. The 11th and 12th are selectable. |
| Select 11 November 2026 | Links contain `/download/2026-11-11/`. **Latest** restores the latest release. |
| Click Switzerland | The browser starts a direct download. The network log shows the GitHub URL. |
| Drag or zoom the map | The view changes without starting a download. |
| Set the viewport to 390 pixels wide | The list collapses. The calendar and zoom controls remain accessible. |
| Block `api.github.com` in developer tools and reload | The app displays **GitHub is unavailable. Showing saved maps.** and uses the fallback list. |

To check every link, block the GitHub API as described above, reload the
page and run the following code in the browser console. It switches to
**All continents**, opens each group and compares the links with the local
file. It reads the URLs without downloading the maps. Remove the block
and reload the page after the test.

```js
const saved = await fetch('release.json').then(response => response.json());
const filter = document.querySelector('select');
filter.value = '';
filter.dispatchEvent(new Event('change'));
const links = [];
for (const row of document.querySelectorAll('#list .row')) {
  if (row.href) {
    links.push(row.href);
  } else {
    row.click();
    links.push(...Array.from(document.querySelectorAll('#list a'), a => a.href));
    document.querySelector('#back').click();
  }
}
const expected = new Set(saved.assets.map(asset => asset.browser_download_url));
console.log({
  links: links.length,
  missing: [...expected].filter(url => !links.includes(url)),
  extra: links.filter(url => !expected.has(url)),
  duplicates: links.length - new Set(links).size
});
```

The bundled list should produce 330 links, empty `missing` and `extra`
arrays and zero duplicates. This test checks URL matching. To verify
an actual download, open a link in the browser.

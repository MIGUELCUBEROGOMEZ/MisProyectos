"""Comprueba enlaces, recursos locales y destinos de la búsqueda sin usar la red."""

import json
import posixpath
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids = set()
        self.references = set()
        self.errors = []
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        anchor = attrs.get("id")
        if anchor:
            if anchor in self.ids:
                self.errors.append(f"Identificador duplicado: {anchor}")
            self.ids.add(anchor)
        if tag in {"a", "link", "img", "script", "source", "iframe"}:
            for key in ("href", "src"):
                if attrs.get(key):
                    self.references.add(attrs[key])


def check(origin, reference, pages):
    url = urlsplit(reference)
    if url.scheme == "file" or url.path.startswith("/") and not url.netloc:
        return "La ruta debe funcionar también bajo /MisProyectos/."
    if url.scheme or url.netloc:
        return
    path = unquote(url.path)
    if path:
        if path.endswith("/") or path in {".", ".."}:
            path = posixpath.join(path, "index.html")
        path = posixpath.normpath(posixpath.join(posixpath.dirname(origin), path))
    else:
        path = origin
    target = ROOT
    for part in path.split("/"):
        # Windows admite diferencias de mayúsculas que rompen GitHub Pages.
        if part == ".." or not target.is_dir() or part not in {p.name for p in target.iterdir()}:
            return "Fichero ausente o nombre con mayúsculas diferentes."
        target = target / part
    if not target.is_file():
        return "El destino no es un fichero."
    if url.fragment and path in pages and unquote(url.fragment) not in pages[path].ids:
        return "El fragmento no existe en la página de destino."


def main():
    pages = {p.name: Page(p) for p in sorted(ROOT.glob("*.html"))}
    search = json.loads((ROOT / "search.json").read_text(encoding="utf-8"))
    errors = [f"{name}: {issue}" for name, page in pages.items() for issue in page.errors]
    refs = [(name, ref) for name, page in pages.items() for ref in sorted(page.references)]
    refs.extend(("search.json", entry["href"]) for entry in search)
    for origin, ref in refs:
        problem = check(origin, ref, pages)
        if problem:
            errors.append(f"{origin} → {ref}: {problem}")
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Enlaces y anclas correctos en {len(pages)} páginas y {len(search)} entradas de búsqueda.")


if __name__ == "__main__":
    main()

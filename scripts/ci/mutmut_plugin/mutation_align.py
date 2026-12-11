"""Make existing unit tests execute mutmut's trampolines.

mutmut names a mutant from the source path (``scripts.sitemap_lastmod``).
These helpers are loaded by a short name (``import sitemap_lastmod``) or by
``importlib.util.spec_from_file_location``, so function ``__module__`` would
not match and every mutant would survive without running. This plugin aligns
``__name__`` before the module body executes. The nightly workflow loads it
with ``pytest -p mutation_align``.
"""
import importlib.abc
import importlib.util
import sys
import types
from pathlib import Path

# Short import name -> dotted path mutmut derives from the source file.
# Only these helpers are renamed. Pytest imports the test modules themselves
# with spec_from_file_location and looks them up under the original name.
_SHORT_TO_MUTMUT = {
    "sitemap_lastmod": "scripts.sitemap_lastmod",
    "affected_tests": "scripts.qa.affected_tests",
    "dispatch_duplicate_gate": "scripts.ci.dispatch_duplicate_gate",
}
_MUTMUT_PATHS = {Path(dotted.replace(".", "/") + ".py") for dotted in _SHORT_TO_MUTMUT.values()}

_INSTALLED = False


class _AlignLoader(importlib.abc.Loader):
    def __init__(self, origin: Path, mutmut_name: str):
        self.origin = origin
        self.mutmut_name = mutmut_name

    def create_module(self, spec):
        module = types.ModuleType(self.mutmut_name)
        module.__file__ = str(self.origin)
        module.__package__ = self.mutmut_name.rpartition(".")[0]
        return module

    def exec_module(self, module):
        code = compile(self.origin.read_text(encoding="utf-8"), str(self.origin), "exec")
        exec(code, module.__dict__)
        sys.modules.setdefault(self.mutmut_name, module)


class _AlignFinder(importlib.abc.MetaPathFinder):
    def find_spec(self, fullname, path, target=None):
        mutmut_name = _SHORT_TO_MUTMUT.get(fullname)
        if mutmut_name is None:
            return None
        origin = Path.cwd() / (mutmut_name.replace(".", "/") + ".py")
        if not origin.is_file():
            return None
        return importlib.util.spec_from_loader(
            fullname, _AlignLoader(origin, mutmut_name), origin=str(origin)
        )


def _install():
    global _INSTALLED
    if _INSTALLED:
        return
    _INSTALLED = True
    sys.meta_path.insert(0, _AlignFinder())

    original = importlib.util.spec_from_file_location

    def aligned(name, location, *args, **kwargs):
        if location:
            try:
                relative = Path(location).resolve().relative_to(Path.cwd().resolve())
            except ValueError:
                relative = None
            if relative in _MUTMUT_PATHS:
                name = ".".join(relative.with_suffix("").parts)
        return original(name, location, *args, **kwargs)

    importlib.util.spec_from_file_location = aligned


def pytest_configure(config):
    _install()

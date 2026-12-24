"""Loads this directory as the importable package ``automation_engine`` (the folder name has a hyphen)."""

import importlib.util
import sys
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parent


def load_engine(path: Path | str = ENGINE_DIR):
    if "automation_engine" in sys.modules:
        return sys.modules["automation_engine"]
    path = Path(path)
    spec = importlib.util.spec_from_file_location("automation_engine", path / "__init__.py", submodule_search_locations=[str(path)])
    module = importlib.util.module_from_spec(spec)
    sys.modules["automation_engine"] = module
    spec.loader.exec_module(module)
    return module

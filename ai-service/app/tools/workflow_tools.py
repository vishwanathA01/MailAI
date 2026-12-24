"""Loads the sibling automation-engine package (directory name contains a hyphen)."""

import importlib.util
import sys
from functools import lru_cache
from pathlib import Path

from ..config.settings import get_settings


@lru_cache
def engine():
    if "automation_engine" in sys.modules:
        return sys.modules["automation_engine"]
    path = Path(get_settings().automation_engine_path).resolve()
    init = path / "__init__.py"
    if not init.exists():
        raise RuntimeError(f"Automation engine not found at {path}. Set AUTOMATION_ENGINE_PATH.")
    spec = importlib.util.spec_from_file_location("automation_engine", init, submodule_search_locations=[str(path)])
    module = importlib.util.module_from_spec(spec)
    sys.modules["automation_engine"] = module
    spec.loader.exec_module(module)
    return module


def plan(workflow: dict, event: dict, settings: dict) -> dict:
    return engine().plan_workflow(workflow, event, settings)


def validate(workflow: dict) -> list[str]:
    return engine().validate_workflow(workflow)


def catalog() -> dict:
    return engine().catalog()

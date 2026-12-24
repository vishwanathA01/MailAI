import importlib.util
import sys
from pathlib import Path

_loader_path = Path(__file__).resolve().parents[1] / "loader.py"
_spec = importlib.util.spec_from_file_location("_mailpilot_engine_loader", _loader_path)
_loader = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_loader)
_loader.load_engine()

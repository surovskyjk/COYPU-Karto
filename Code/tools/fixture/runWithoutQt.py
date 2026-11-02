# Runs a COYPU based fixture tool without Qt: the GUI modules COYPU imports are replaced by inert stand-ins, the simulation itself runs unchanged
import runpy
import sys
import types
from unittest.mock import MagicMock



# Base of every stand-in Qt class, it accepts and ignores any arguments
class _Dummy:
    def __init__(self, *args, **kwargs):
        pass


# Qt module whose classes are inert stand-ins and whose other names are mocks
class _QtStub(types.ModuleType):
    def __getattr__(self, name):
        if name.startswith("__"):
            raise AttributeError(name)
        value = type(name, (_Dummy,), {}) if name.startswith("Q") else MagicMock()
        setattr(self, name, value)
        return value



for moduleName in ("PySide6", "PySide6.QtCore", "PySide6.QtGui", "PySide6.QtWidgets", "PySide6.QtSvg", "PySide6.QtCharts",
                   "PySide6.QtPrintSupport", "PySide6.QtWebEngineWidgets", "PySide6.QtWebEngineCore", "PySide6.QtWebChannel"):
    sys.modules[moduleName] = _QtStub(moduleName)
for moduleName in ("pyqtgraph", "folium", "branca", "keyring"):
    sys.modules[moduleName] = MagicMock()

script = sys.argv[1]
sys.argv = sys.argv[1:]
runpy.run_path(script, run_name="__main__")

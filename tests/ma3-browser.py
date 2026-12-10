"""Compatibility entry point for the current MA3 browser regression.
Run: python tests/ma3-browser.py <rc18 baseline> <current root> <output-directory>
"""
import runpy
from pathlib import Path
runpy.run_path(str(Path(__file__).with_name('ma3-palette-browser.py')),run_name='__main__')

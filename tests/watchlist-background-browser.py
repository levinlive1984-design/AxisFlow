"""Compatibility alias for the extended semantic-background regression."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).with_name('watchlist-semantic-background-browser.py')),run_name='__main__')

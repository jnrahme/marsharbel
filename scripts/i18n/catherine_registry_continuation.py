"""Finite private Catherine EN-only registry addition, not a publication waiver."""
import json
from pathlib import Path
FAMILY={'master':'catherine-story.html','english':'/catherine-story','routes':{},'renderLocales':[]}
def remove_catherine_family(root,mirrors):
    from qa.english_first_saint_books import load
    if 'catherine-story.html' not in load(Path(root)):
        raise ValueError('Catherine registry requires the fixed English-first scope')
    if mirrors.get('catherine-story-master')!=FAMILY:
        raise ValueError('Catherine registry family differs from exact English-only addition')
    del mirrors['catherine-story-master']

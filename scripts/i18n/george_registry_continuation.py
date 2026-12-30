"""Finite private George EN-only registry addition, not a publication waiver."""
import json
from pathlib import Path
FAMILY={'master':'george-story.html','english':'/george-story','routes':{},'renderLocales':[]}
def remove_george_family(root,mirrors):
    from qa.english_first_saint_books import load
    if 'george-story.html' not in load(Path(root)):
        raise ValueError('George registry requires the fixed English-first scope')
    if mirrors.get('george-story-master')!=FAMILY:
        raise ValueError('George registry family differs from exact English-only addition')
    del mirrors['george-story-master']

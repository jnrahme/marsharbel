"""Finite private Nicholas EN-only registry addition, not a publication waiver."""
import json
from pathlib import Path
FAMILY={'master':'nicholas-story.html','english':'/nicholas-story','routes':{},'renderLocales':[]}
def remove_nicholas_family(root,mirrors):
    from qa.english_first_saint_books import load
    if 'nicholas-story.html' not in load(Path(root)):
        raise ValueError('Nicholas registry requires the fixed English-first scope')
    if mirrors.get('nicholas-story-master')!=FAMILY:
        raise ValueError('Nicholas registry family differs from exact English-only addition')
    del mirrors['nicholas-story-master']

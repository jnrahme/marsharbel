"""Finite private Lucy EN-only registry addition, not a publication waiver."""
import json
from pathlib import Path
FAMILY={'master':'lucy-story.html','english':'/lucy-story','routes':{},'renderLocales':[]}
def remove_lucy_family(root,mirrors):
    from qa.english_first_saint_books import load
    if 'lucy-story.html' not in load(Path(root)):
        raise ValueError('Lucy registry requires the fixed English-first scope')
    if mirrors.get('lucy-story-master')!=FAMILY:
        raise ValueError('Lucy registry family differs from exact English-only addition')
    del mirrors['lucy-story-master']

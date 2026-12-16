"""Weekly production credit and the paused daily output's replay compatibility."""

PRODUCTION_CREDIT = 'Produced by Marsharbel.com.'
DAILY_ARCHIVE_LINE = 'AI disclosure: This video uses AI-generated narration (Achird).'
ART_HEADING = 'ARTWORK SOURCES AND RIGHTS'
CHAPTER_HEADING = 'Chapters:'


def historical_daily_template(source):
    """Recover the paused daily template bytes for flag-off QA, never for upload.

    Historic, external and test packs that predate the credit keep their bytes.
    For the four updated packs inverse only the one known metadata delta.
    """
    if PRODUCTION_CREDIT not in source:
        return source
    credited_art = PRODUCTION_CREDIT + '\n\n' + ART_HEADING + '\n'
    chapter_anchor = '\n\n' + CHAPTER_HEADING + '\n'
    if (source.count(PRODUCTION_CREDIT) != 1 or source.count(credited_art) != 1
            or source.count(chapter_anchor) != 1 or DAILY_ARCHIVE_LINE in source):
        raise ValueError('daily archive replay requires the single exact credit and chapter anchors')
    return source.replace(credited_art, ART_HEADING + '\n', 1).replace(
        chapter_anchor, '\n\n' + DAILY_ARCHIVE_LINE + chapter_anchor, 1)

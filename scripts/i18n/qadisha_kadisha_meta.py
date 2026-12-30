"""Finite Kadisha title/meta/H1/dek delta for three generated Qadisha pages.

Literal reviewed replacements only (CEO decision D-KADISHA-EN-20261205, Joey ruling
2026-12-06 09:31 "sidecar pin update, narrow"). The EN, ES and FR Qadisha pages render
from locales/<code>/mirrors/qadisha.json. Every existing pin (travel-equivalence.json,
the authored-heads fixture, keyed bindings) stays byte-for-byte unchanged: preimage()
puts the old strings back before any pin is read, so each old hash must still verify
on the original bytes. No general HTML stripping, no replacement of historical hashes.
"""
import html
import json
from pathlib import Path

MODULE = 'scripts/i18n/qadisha_kadisha_meta.py'
RECORD = 'locales/qadisha-kadisha-meta.json'
EDITS = {
    'qadisha-valley.html': (
        # MB-20261216-04 EN metadata only. Undo this before the earlier Kadisha edit.
        ('Kadisha Valley, Lebanon: Holy Valley Monasteries and Visit',
         'Visiting Kadisha Valley, Lebanon: Hikes & Monasteries'),
        ("Planning to see Kadisha Valley (Qadisha) in North Lebanon? The Holy Valley's Maronite monasteries, its UNESCO status with the Cedars of God, and how to visit.",
         "Plan a Kadisha Valley visit from Beirut: hike to Qannoubine, visit Qozhaya Monastery, and trace Saint Charbel's story from Bekaa Kafra to Annaya."),
        ('Qadisha Valley: The Holy Valley Where Maronite Monks Hid for Centuries',
         'Kadisha Valley, Lebanon: Holy Valley Monasteries and Visit'),
        ('The Qadisha Valley sheltered Maronite monks and hermits for a thousand years. Its monasteries, hermitages, UNESCO status, and how to visit.',
         "Planning to see Kadisha Valley (Qadisha) in North Lebanon? The Holy Valley's Maronite monasteries, its UNESCO status with the Cedars of God, and how to visit."),
        ("The Qadisha Valley, Lebanon's Holy Valley",
         "Kadisha Valley (Qadisha), Lebanon's Holy Valley"),
        ('The Qadisha Valley - the Holy Valley - is the deep gorge in North Lebanon where Maronite monasticism took root: a thousand years of hermit caves and cliff-built monasteries, today a UNESCO World Heritage site together with the Cedars of God above its source.',
         'Kadisha Valley, also spelled Qadisha and called the Holy Valley, is a deep gorge in North Lebanon where Maronite monastic life took root. For more than a thousand years, hermit caves and cliff-built monasteries here sheltered monks, hermits, and patriarchs. UNESCO inscribed the valley in 1998, together with the Cedars of God above its source, as a World Heritage site. Saint Charbel was born in Bekaa Kafra, the village at the head of the valley.'),
    ),
    'es/valle-qadisha.html': (
        ('Valle de Qadisha: los monasterios del Valle Santo del Líbano',
         'Valle de Qadisha (Kadisha): los monasterios del Valle Santo del Líbano'),
        ('Conoce los monasterios y ermitas del valle de Qadisha, su patrimonio de la UNESCO, el vínculo con san Chárbel y cómo visitarlo.',
         'Conoce los monasterios y ermitas del valle de Qadisha (Kadisha), su patrimonio de la UNESCO, el vínculo con san Chárbel y cómo visitarlo.'),
        ('El valle de Qadisha, el Valle Santo del Líbano',
         'El valle de Qadisha (Kadisha), el Valle Santo del Líbano'),
        ('El Valle de Qadisha - el Valle Santo - es la profunda garganta del norte del Líbano donde echó raíces el monacato maronita: mil años de cuevas de ermitaños y monasterios colgados de la roca, hoy Patrimonio de la Humanidad de la UNESCO junto con los Cedros de Dios sobre su nacimiento.',
         'El Valle de Qadisha (Kadisha) - el Valle Santo - es la profunda garganta del norte del Líbano donde echó raíces el monacato maronita: mil años de cuevas de ermitaños y monasterios colgados de la roca, hoy Patrimonio de la Humanidad de la UNESCO junto con los Cedros de Dios sobre su nacimiento.'),
    ),
    'fr/vallee-qadisha.html': (
        ('Vallée de la Qadisha : la vallée sainte et ses monastères maronites au Liban',
         'Vallée de la Qadisha (Kadisha) : la vallée sainte et ses monastères maronites au Liban'),
        ('Découvrez la vallée de la Qadisha, ses monastères et la forêt des Cèdres de Dieu, son lien avec saint Charbel et des conseils pour la visiter.',
         'Découvrez la vallée de la Qadisha (Kadisha), ses monastères et la forêt des Cèdres de Dieu, son lien avec saint Charbel et des conseils pour la visiter.'),
        ('La vallée de la Qadisha, vallée sainte du Liban',
         'La vallée de la Qadisha (Kadisha), vallée sainte du Liban'),
        ("La vallée de Qadisha - la Vallée Sainte - est la gorge profonde du Nord-Liban où le monachisme maronite a pris racine : mille ans de grottes d'ermites et de monastères accrochés à la falaise, aujourd'hui site du patrimoine mondial de l'UNESCO avec les Cèdres de Dieu à sa source.",
         "La vallée de Qadisha (Kadisha) - la Vallée Sainte - est la gorge profonde du Nord-Liban où le monachisme maronite a pris racine : mille ans de grottes d'ermites et de monastères accrochés à la falaise, aujourd'hui site du patrimoine mondial de l'UNESCO avec les Cèdres de Dieu à sa source."),
    ),
}


def _forms(text):
    """Every encoding of a string the renderer emits: raw, HTML text, HTML attribute, JSON."""
    out = []
    for f in (lambda s: s,
              lambda s: html.escape(s, quote=False),
              lambda s: html.escape(s, quote=True),
              lambda s: json.dumps(s, ensure_ascii=False)[1:-1]
              .replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')):
        out.append(f(text))
    return out


def strip_edits(path, text):
    """Undo the reviewed replacements; pass through any text that never took them."""
    edits = EDITS.get(path)
    if not edits:
        return text
    for old, new in edits:
        for o, n in zip(_forms(old), _forms(new)):
            if n in text:
                text = text.replace(n, o)
    return text


def took(path, text):
    edits = EDITS.get(path, ())
    return any(n in text for _, new in edits for n in _forms(new))


def preimage_text(root, path, text):
    """Pin-facing view of a Qadisha page: the original bytes, never the edited ones."""
    if path not in EDITS or not took(path, text):
        return text
    root = Path(root)
    record = root / RECORD
    if not record.exists():
        # Synthetic fixture roots copy pages and catalogs but not this record; the
        # record shipped beside this module is the same base-pinned scope check.
        record = Path(__file__).resolve().parents[2] / RECORD
        if not record.exists():
            return text
    data = json.loads(record.read_text(encoding='utf-8'))
    if set(data) != {'base', 'paths'} or set(data['paths']) != set(EDITS):
        raise ValueError('Kadisha meta: record scope drift')
    return strip_edits(path, text)

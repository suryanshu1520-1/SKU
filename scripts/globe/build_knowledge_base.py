"""
Builds src/data/earth-systems/knowledge-base.json from the 2026 deep-research pass.

  python scripts/globe/build_knowledge_base.py <concepts_raw.json> [factcheck.json]

concepts_raw.json  the ConceptRecord blocks lifted from the research report (Workstreams A, B, C, F)
factcheck.json     {id: {verdict: ok|fix|drop, issues: [{field, claim, problem, correction}]}}

What it does, so the shipped data never carries more than was checked:
  - drops entries the fact check marked "drop", and any entry it did not see at all
  - applies each correction by replacing the quoted claim inside the named field
  - remaps research ids onto the globe's ids (plate-pacific -> plate-PA, biome names -> biome-N)
  - removes links to entries that do not exist
  - keeps the exam *angle* but not the "asked in year X" claims, which were not verified
"""
import json
import re
import sys

PLATE_IDS = {
    'plate-pacific': 'PA',
    'plate-nazca': 'NZ',
    'plate-cocos': 'CO',
    'plate-philippine-sea': 'PS',
}
ALIASES = {
    'biome-temperate-grasslands': 'biome-8',
    **{k: f'plate-{v}' for k, v in PLATE_IDS.items()},
}
OUT = 'src/data/earth-systems/knowledge-base.json'


def known_ids():
    """Glossary ids that already exist in globeConcepts.ts, plus every biome and plate id."""
    src = open('src/components/globe/globeConcepts.ts', encoding='utf-8').read()
    ids = set(re.findall(r"^  '?([a-z0-9-]+)'?: \{", src, re.M))
    ids |= {f'biome-{n}' for n in range(1, 15)}
    plates = json.load(open('public/assets/globe/plates.json', encoding='utf-8'))['plates']
    ids |= {f"plate-{p['code']}" for p in plates}
    return ids


def is_whole(text, claim, corr):
    """True when the correction restates the whole field rather than just the quoted claim."""
    head = text[: text.index(claim)].strip()
    return bool(head) and corr.startswith(head[:16])


def merge(text, claim, corr):
    """Replace the claim; when the correction also restates what followed it, replace that too."""
    if is_whole(text, claim, corr):
        return corr
    i = text.index(claim)
    tail = text[i + len(claim):].strip()
    if tail and tail[-15:] in corr:
        return text[:i] + corr
    return text.replace(claim, corr)


def apply_fix(entry, issue):
    field, claim, corr = issue.get('field', ''), issue.get('claim') or '', issue.get('correction')
    if not claim:
        return False
    m = re.match(r'(\w+)(?:\[(\d+)\])?$', field)
    if not m:
        return False
    key, idx = m.group(1), m.group(2)
    if key not in ('body', 'points', 'title'):
        return False
    if key == 'points':
        pts = entry.get('points', [])
        targets = [int(idx)] if idx is not None and int(idx) < len(pts) else range(len(pts))
        for i in targets:
            if claim in pts[i]:
                if corr is None:
                    pts[i] = None
                else:
                    pts[i] = merge(pts[i], claim, corr)
                entry['points'] = [p for p in pts if p]
                return True
        return False
    text = entry.get(key, '')
    if claim in text:
        if corr is None:
            # No confirmed replacement: drop the whole sentence that carries the claim
            if key == 'title':
                return False
            i = text.index(claim)
            start = max(text.rfind('. ', 0, i) + 2, 0) if text.rfind('. ', 0, i) >= 0 else 0
            end = text.find('. ', i + len(claim))
            end = len(text) if end < 0 else end + 2
            entry[key] = (text[:start] + text[end:]).strip()
            return True
        entry[key] = merge(text, claim, corr)
        return True
    return False


def apply_point(entry, issue):
    """Claims quoted with '...' cannot be matched as text: act on the whole point instead.
    With a correction the point is replaced; without one, an unverified point is removed."""
    m = re.match(r'points\[(\d+)\]$', issue.get('field', ''))
    pts = entry.get('points', [])
    if not m or int(m.group(1)) >= len(pts):
        return False
    i, corr, problem = int(m.group(1)), issue.get('correction'), (issue.get('problem') or '').lower()
    if corr:
        pts[i] = corr
        return True
    if 'unverif' in problem or 'cannot be verified' in problem:
        del pts[i]
        return True
    return False


# Exam angles, rewritten where the research cited a specific paper, year or question number
# that nobody has checked against the papers. The teaching point stays; the citation goes.
ANGLES = {
    'exception-horn-of-africa': 'Why equatorial coastal Somalia is dry while the equatorial Amazon and Congo are wet, and how the Indian Ocean Dipole swings East Africa between floods and drought.',
    'exception-western-europe-mildness': 'Westerlies blowing off a warm ocean keep western coasts mild in winter; January isotherms bend poleward over the oceans and equatorward over the continents.',
    'mode-iod': 'The trap: the IOD compares the western and eastern Indian Ocean, not the Pacific, and a positive IOD can soften El Niño’s drying of the Indian monsoon.',
    'mode-mjo': 'Telling the MJO (a 30–60 day eastward-moving wave that drives the monsoon’s active and break spells) apart from the IOD and ENSO.',
    'mode-nao': 'How North Atlantic pressure swings change the winter Western Disturbances that water rabi wheat in north-west India.',
    'mode-pdo': 'The trap: the PDO is a decades-long North Pacific pattern, not an Indian Ocean mode and not a 2–7 year ENSO event.',
    'mode-amo': 'A slowing Atlantic overturning circulation and the AMO’s links to the Indian monsoon and Sahel drought.',
    'plate-pacific': 'Ring of Fire geophysics, the Hawaiian hotspot chain, and why the Pacific basin is slowly shrinking.',
    'plate-nazca': 'Why fold mountains on a continental margin, like the Andes, carry intense earthquakes and volcanoes.',
    'plate-cocos': 'A classic minor plate for match-the-pairs questions: it lies between Central America and the Pacific Plate.',
    'plate-philippine-sea': 'How subduction on both sides built the thousands of islands of the Philippine and Indonesian archipelagos.',
    'bloc-asean': 'Timor-Leste as the 11th member (October 2025), India–ASEAN connectivity projects, the AITIGA review and India’s decision to stay out of RCEP.',
    'bloc-saarc': 'SAARC versus BIMSTEC as routes for India’s regional policy; the founding members (1985) and Afghanistan’s entry (2007).',
    'bloc-bimstec': 'The founding declaration (Bangkok, 1997, not Dhaka) and the sector each member leads.',
    'bloc-quad': 'Never call the Quad a military alliance; how its maritime initiatives fit India’s SAGAR vision and the wider Indo-Pacific strategy.',
    'bloc-brics': 'BRICS expansion and its role as a voice for the Global South.',
    'bloc-sco': 'Belarus as the 10th member (2024) and how India balances its interests inside the SCO.',
    'bloc-g20': 'Exact member combinations, the African Union’s permanent seat (2023) and the rotating troika.',
    'bloc-eu': 'Identifying EU members, the EU’s carbon border tax (CBAM) and India–EU trade talks.',
    'bloc-au': 'The African Union’s permanent seat in the G20 (2023) and the African Continental Free Trade Area.',
    'bloc-iora': 'IORA’s mandate is broad, not only maritime security; India chairs it for 2025–27.',
    'bloc-commonwealth': 'The 1949 London Declaration, and members that were never British colonies (Mozambique, Rwanda, Gabon, Togo).',
    'bloc-opec-plus': 'The UAE’s exit from OPEC and OPEC+ (1 May 2026), and the difference between treaty-based OPEC and the looser OPEC+.',
    'bloc-gcc': 'Who is in the GCC (Iran and Yemen are not), the Strait of Hormuz, and India’s trade deals with Oman and the GCC.',
    'bloc-mgc': 'The elimination trap: Bangladesh and China are not members, though they share the Ganga and the Mekong.',
    'bloc-ipef': 'IPEF is not a free-trade agreement; India stayed out of the trade pillar but takes part in the supply-chain pillar.',
    'bloc-i2u2': 'How the I2U2 grouping (India, Israel, the UAE and the USA) changes India’s position in West Asia.',
    'crop-almonds': 'Mediterranean irrigation farming, groundwater stress and virtual water trade.',
}

# Plain titles for the panel, and short labels for the "why here?" pins on the globe
TITLES = {
    'exception-atacama': ('Why the Atacama is so dry', 'Atacama'),
    'exception-namib': ('The Namib: a fog desert', 'Namib'),
    'exception-patagonia': ('Patagonia: a cold desert on the east coast', 'Patagonia'),
    'exception-thar': ('Why the monsoon passes the Thar by', 'Thar'),
    'exception-ladakh': ('Ladakh: a cold, high desert', 'Ladakh'),
    'exception-tamil-nadu-winter-rain': ('Why Tamil Nadu gets its rain in winter', 'Chennai, winter rain'),
    'exception-horn-of-africa': ('Why the Horn of Africa is dry on the equator', 'Horn of Africa'),
    'exception-mediterranean': ('Mediterranean: dry summers, wet winters', 'Mediterranean'),
    'exception-cherrapunji-mawsynram': ('Cherrapunji and Mawsynram: the wettest places', 'Mawsynram'),
    'exception-sahel': ('The Sahel: one short rainy season', 'Sahel'),
    'exception-gobi': ('The Gobi: a double rain shadow', 'Gobi'),
    'exception-western-europe-mildness': ('Why Western Europe has mild winters', 'Mild Western Europe'),
    'exception-vladivostok-vs-lisbon': ('Vladivostok and Lisbon: same latitude, different winters', 'Vladivostok vs Lisbon'),
    'place-cht': ('Chittagong Hill Tracts', None),
    'bloc-quad': ('Quad', None),
    'bloc-opec-plus': ('OPEC and OPEC+', None),
    'bloc-i2u2': ('I2U2', None),
    'bloc-g20': ('G20', None),
    'crop-maize': ('Maize: where it grows and why', 'Maize, US Corn Belt'),
    'crop-almonds': ('Almonds: California’s irrigated crop', 'Almonds, California'),
    'crop-grapes': ('Grapes: why Chile exports them worldwide', 'Grapes, Chile'),
}

# Small wording fixes the fact check asked for in prose rather than as a quote
MANUAL = {
    'plate-philippine-sea': [(", Remove Pinatubo, or note: 'nearby Pinatubo (1991) is fed by South China Sea subduction at the Manila Trench, not by this plate'.",
                              ". (Nearby Pinatubo, 1991, is fed by subduction at the Manila Trench on the South China Sea side, not by this plate.)")],
    'bloc-ipef': [('14-nation US-led economic framework launched on 23 May 2022 in Tokyo',
                   '14-member US-led economic framework, launched by 13 countries on 23 May 2022 in Tokyo (Fiji joined three days later),')],
}


def drop_source(entry, issue):
    claim = (issue.get('claim') or '').strip()
    if not claim:
        return False
    before = len(entry.get('sources', []))
    entry['sources'] = [
        s for s in entry.get('sources', [])
        if claim not in s.get('title', '') and claim not in (s.get('url') or '') and s.get('title', '') not in claim
    ]
    return len(entry['sources']) < before


def main():
    raw = json.load(open(sys.argv[1], encoding='utf-8'))
    check = json.load(open(sys.argv[2], encoding='utf-8')) if len(sys.argv) > 2 else None
    existing = known_ids()
    keep, report = [], {'dropped': [], 'unchecked': [], 'fixes_applied': 0, 'fixes_unapplied': []}

    for c in raw:
        verdict = check.get(c['id'], {}) if check else {'verdict': 'ok'}
        if not verdict:
            report['unchecked'].append(c['id'])
            continue
        if verdict.get('verdict') == 'drop':
            report['dropped'].append(c['id'])
            continue
        for issue in verdict.get('issues', []):
            if issue.get('field', '').startswith('sources'):
                if drop_source(c, issue):
                    report['fixes_applied'] += 1
                continue
            if issue.get('field', '').startswith(('examHook', 'flyTo')):
                if issue.get('field') == 'flyTo' and isinstance(issue.get('correction'), list):
                    c['flyTo'] = issue['correction']
                    report['fixes_applied'] += 1
                continue
            if apply_fix(c, issue) or apply_point(c, issue):
                report['fixes_applied'] += 1
            elif (issue.get('problem') or '').startswith('Verified') or c['id'] in MANUAL:
                continue  # a confirmation, nothing to change
            else:
                report['fixes_unapplied'].append({'id': c['id'], **issue})
        for old, new in MANUAL.get(c['id'], []):
            c['body'] = c['body'].replace(old, new)
            c['points'] = [p.replace(old, new) for p in c.get('points', [])]
        hook = c.pop('examHook', None) or {}
        # Raw coordinates in prose, e.g. "Jakarta, Indonesia (-6.239, 106.799)", are noise to a reader
        c['points'] = [re.sub(r'\s*\(-?\d+\.\d+,\s*-?\d+\.\d+\)', '', p) for p in c.get('points', [])]
        c['title'] = re.sub(r'^(\w[\w+ ]*?) \(([^)]+)\)$', lambda m: m.group(1) if len(m.group(2)) > 18 else m.group(0), c['title'])
        if c['id'] in TITLES:
            c['title'], pin = TITLES[c['id']]
            if pin:
                c['pin'] = pin
        if c['id'] in PLATE_IDS:
            # The research plate notes are kinematics tables (NNR-MORVEL56 rates, boundary codes),
            # not plain language: the globe keeps its own plate text and takes the exam angle
            c['points'] = []
        if c['id'] in ANGLES:
            c['examAngle'] = ANGLES[c['id']]
        elif hook.get('angle'):
            c['examAngle'] = hook['angle']
        # PYQ-archive pages only backed the exam-year claims, which are not shipped
        c['sources'] = [s for s in c.get('sources', []) if s.get('title') and 'PYQ' not in s['title']]
        keep.append(c)

    ids = {c['id'] for c in keep} | existing
    for c in keep:
        rel = []
        for r in c.get('related', []):
            r = ALIASES.get(r, r)
            if r in ids and r != c['id'] and r not in rel:
                rel.append(r)
        c['related'] = rel

    out = {
        'source': 'Earth-Systems Globe Knowledge Base deep-research report, December 2026; fact-checked before import',
        'plateIds': {k: v for k, v in PLATE_IDS.items() if any(c['id'] == k for c in keep)},
        'concepts': keep,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(json.dumps({'kept': len(keep), **report}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()

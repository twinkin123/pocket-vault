#!/usr/bin/env python3
"""Build the game's creature files from your own copies of Meshtint's Monsters Ultimate Packs 02 and 03.

    cd tools/creatures && npm install
    python3 build.py <Pack 02 .unitypackage> <Pack 03 .unitypackage>
    python3 portraits.py          # optional: redraws game/por/*.png (needs Chrome)

Writes game/mon/<Form>.txt (the model, a GLB in base64), game/mon/<Form>.png (its texture) and, for
forms that glow, game/mon/<Form>_em.png. These files are not in git: the pack is paid and may not
be shared in a public repository. Needs Python 3 with Pillow, and Node.
"""
import os, subprocess, sys, tarfile, tempfile, base64
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '..', '..', 'game'))
# The forms the game uses from each pack, in the order of each line in SPECIES (game.js).
PACKS = {'Monsters Ultimate Pack 02 Cute Series': [
             'Bud', 'Bloom', 'Blossom', 'Bomb', 'Snow Bomb', 'Poison Bomb', 'Sun Blossom', 'Sunflower Fairy', 'Sunflora Pixie',
             'Shell', 'Spike', 'Hermit King', 'Wolf Pup', 'Wolf', 'Werewolf', 'Snakelet', 'Snake', 'Snake Naga',
             'Dragon Spark', 'Dragon Fire', 'Dragon Inferno'],
         'Monsters Ultimate Pack 03 Cute Series': [
             'Dog Pup', 'Dog Bark', 'Dog Bowwow', 'Burrow', 'Mole Rat', 'Mole Rat King', 'Cacti', 'Cactus', 'Cactus Boss',
             'Cat Meow', 'Cat Lightning', 'Cat Bolt']}
# Forms whose up axis the converter guesses wrong, set by hand after looking at them.
UP = {'Mole Rat': 'y', 'Cactus': 'z'}
# Which animation of each form the game plays as idle, walk, jump and happy: the first that exists.
PICK = {'idle': ['Idle', 'Fly Idle', 'Ground Idle'],
        'walk': ['Walk Forward In Place', 'Slither Forward In Place', 'Slither Foward In Place', 'Move Forward In Place',
                 'Forward In Place', 'Fly Forward In Place', 'Run Forward In Place'],
        'jump': ['Jump In Place', 'Jump Forward In Place', 'Hide to Idle', 'Fly Spin Attack', 'Spawn', 'Cast Spell'],
        'happy': ['Happy', 'Idle Happy', 'Cast Spell', 'Cast Spell 01', 'Fly Cast Spell', 'Chanting']}


def unpack(pkg, into):
    """A .unitypackage is a tar.gz of folders, each holding one file ('asset') and its path ('pathname')."""
    with tarfile.open(pkg, 'r:gz') as t:
        for m in t.getmembers():
            if not (m.isfile() and os.path.basename(m.name) in ('asset', 'pathname')) or '..' in m.name or m.name.startswith('/'):
                continue
            t.extract(m, into, filter='data')
    files = {}
    for d in os.listdir(into):
        p, a = os.path.join(into, d, 'pathname'), os.path.join(into, d, 'asset')
        if os.path.exists(p) and os.path.exists(a):
            files[open(p, encoding='utf-8').read().split('\n')[0]] = a
    return files


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    os.makedirs(os.path.join(GAME, 'mon'), exist_ok=True)
    for pkg in sys.argv[1:]:
        with tempfile.TemporaryDirectory() as tmp:
            build(unpack(pkg, tmp), tmp)
    print('Done. Run portraits.py to redraw the shop pictures.')


def build(files, tmp):
    for pack, forms in PACKS.items():
        if not any(k.startswith(f'Assets/{pack}/') for k in files):
            continue
        for form in forms:
            name, base = form.replace(' ', ''), f'Assets/{pack}/{form} Cute Series'
            for kind, suffix in (('', ''), (' Emission', '_em')):  # texture, and the glow texture if it has one
                psd = files.get(f'{base}/Textures/{form}{kind}.psd')
                if psd:
                    Image.open(psd).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(GAME, 'mon', name + suffix + '.png'), optimize=True)
            clips = []
            for clip, options in PICK.items():
                hit = next((files[f'{base}/FBX/{form}@{o}.FBX'] for o in options if f'{base}/FBX/{form}@{o}.FBX' in files), None)
                if hit:
                    clips.append(f'{clip}={hit}')
            glb = os.path.join(tmp, name + '.glb')
            r = subprocess.run(['node', os.path.join(HERE, 'convert-form.mjs'), files[f'{base}/FBX/{form}.FBX'], glb, *clips, *([f'up={UP[form]}'] if form in UP else [])],
                               cwd=HERE, capture_output=True, text=True)
            if r.returncode or not os.path.exists(glb):
                sys.exit(f'{form}: conversion failed\n{r.stderr[-800:]}')
            with open(glb, 'rb') as f, open(os.path.join(GAME, 'mon', name + '.txt'), 'w') as out:
                out.write(base64.b64encode(f.read()).decode())
            print('ok', form, next((l for l in r.stdout.splitlines() if l.startswith('RESULT')), '')[7:60])


if __name__ == '__main__':
    main()

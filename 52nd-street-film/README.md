# 52nd Street, 1957

A moving picture to leave on: a Manhattan jazz block at one in the morning, seen from a second-floor window.

- `index.html` plays `street.mp4` (a 20 s path-traced loop) and draws cigarette smoke, drizzle and film grain over it live, so those never repeat. Click "Open the window" for sound.
- `src/` rebuilds the film in Blender 5.3 (`pip install bpy`): `people.py`, `cars.py` make the cast; `plate.py` renders the empty street; `anim.py` renders everything that moves; `evt.py` lists when each car passes the manholes and `steam.py` simulates the steam those cars drag about; `comp.py` combines and grades everything (`air.py` lights the steam, `grade.py` is the film look).
- **Dusk version:** `src/` now holds the dusk-after-rain scene shown in `dusk-still.jpg`. `street.mp4` is still the earlier night film until the new one has rendered.
- Coats: `coat.py` cuts them, `bake.py` simulates each wearer's coat, `keys.py` lists the ones still missing, `finish.py` smooths them. Then `bash film.sh 0:4 2:4 1:4 3:4` renders the film and picks up where it stopped. `ph.py` and `ph2.py` fetch the Poly Haven textures and sky (CC0).
- Checks: `phys.py` measures foot slip, sole height and car acceleration on the posed rigs; `coll.py` fails loudly if anyone walks through anyone; `solve.py` finds departure times that avoid it.

`tyre.py` prints the traffic-loudness table that goes in `index.html`; rerun it if the cars change.

The four recordings are not in the repo, so the page is silent when run from here. Source assets are not in the repo (several GB). They are listed, with authors, under Credits in the page.

**Licence:** the recordings are CC BY-NC-SA 3.0, and some of the tunes are still in copyright as compositions. Fine to play for yourself; do not use commercially.

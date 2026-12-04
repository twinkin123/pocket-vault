#!/usr/bin/env python3
"""Redraw game/por/<Form>.png (the creature pictures in the shop and lists) from the files build.py made.
Serves the game folder locally, opens it in headless Chrome and asks the game to draw each form."""
import asyncio, base64, functools, http.server, os, threading
from playwright.async_api import async_playwright

GAME = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game'))


async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=GAME))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page()
        await pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html#test')
        await pg.wait_for_function('window.__ready || window.__err', timeout=300000)
        os.makedirs(os.path.join(GAME, 'por'), exist_ok=True)
        for name, url in (await pg.evaluate('window.__drawPortraits()')).items():
            with open(os.path.join(GAME, 'por', name + '.png'), 'wb') as f:
                f.write(base64.b64decode(url.split(',', 1)[1]))
            print('drew', name)
        await b.close()
    srv.shutdown()

asyncio.run(main())

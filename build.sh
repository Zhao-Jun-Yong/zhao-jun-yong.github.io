#!/bin/sh
# Run after editing scene.js. Bundles it with Three.js into scene.min.js, so the page also opens by double-click.
set -e
cd "$(dirname "$0")"
d=$(mktemp -d)
npm install --silent --prefix "$d" three@0.188.0 esbuild@0.25.0
NODE_PATH="$d/node_modules" "$d/node_modules/.bin/esbuild" scene.js --bundle --minify --outfile=scene.min.js
rm -rf "$d"
# A new address for each version, so browsers never pair a new page with an old saved scene
v=$(shasum scene.min.js | cut -c1-8)
sed -i '' -E "s/scene\.min\.js(\?v=[0-9a-f]+)?\"/scene.min.js?v=$v\"/" index.html

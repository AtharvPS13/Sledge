# The three couriers

The four drawings per rider run from left to right in the order top, side, front and back. Each component is defined on aligned grids. The front points down in the first view and left in the second. In the [rotation sheet](angles.jpg), the first image is the view the player follows on the run. Each column turns 45 degrees. The last three rows test the same poses under the night palette.

The [profile and carving script](carve.py) uses the four silhouettes per component, with a shared colour palette. It intersects those silhouettes, checks connected components on each assembled rider, then packs adjacent identical voxels into rectangular runs. For this build there is one connected component per rider at rest. Santa uses 11,864 filled cells, the elf uses 9,089 and the reindeer uses 4,612. The 7 rider parts collapse to 937 boxes in total. The renderer builds vertex buffers once, keeps the hinges independent and depth-tests the result against the course. Only the packed runs and palette ship with the game.

From a temporary directory, with Python, NumPy and Pillow, run the first command and inspect views.png before using the second. ART should point to this folder.

```sh
python3 "$ART/carve.py"
python3 "$ART/carve.py" pack
```

The optional pack.py takes a path to a disposable copy of apps/web/site/lost.mjs and replaces the rider data in that copy using the generated data file. It keeps the existing two villain rigs. Run angles.cjs from the application checkout with Playwright and Chromium installed to render the 48 inspection views. That script controls the menu pose and light in a detached test page. The races and timing samples use the unmodified release bundle.

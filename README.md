# The colors of the Art Institute of Chicago, Quantified

A data essay and collection browser built from the Art Institute of Chicago's open dataset of 139,752 works.
A mosaic shows every work's recorded color; then one dot per artwork rearranges as you scroll to show
type, place, date, color and what is on view. The page ends with a searchable, filterable browser of every work.

**Live:** https://kk-hc-26.github.io/aic-dataviz-2026/ (after GitHub Pages is turned on)

## Files

- `index.html`: the page (essay and its charts).
- `browse.js`: the "Browse every work" section.
- `data/core.js`, `data/text.js`: all 139,752 records (November 2026 download), one column per field.
- `data/detail/*.js`: longer per-work fields (size, credit line, description) from AIC's December 2026 data dump, split by `id % 128` and loaded when a work is opened.
- `scripts/`: how the data files were built.

The data files are plain scripts rather than JSON, so the page also works when `index.html` is opened straight from disk.
Artwork pictures load from AIC's IIIF image server (`www.artic.edu/iiif/2/...`), only for the works on screen.

## Rebuilding the data

1. `scripts/hypexport.py` reads the Tableau extract (`.hyper`, inside the original `.twbx` workbook) into `nov.json`. Needs `pip install tableauhyperapi`.
2. Download and unpack AIC's full data dump: https://artic-api-data.s3.amazonaws.com/artic-api-data.tar.bz2
3. `python3 scripts/build2.py nov.json artic-api-data/json/artworks data`

## Data and methods

Source: Art Institute of Chicago open access data, https://api.artic.edu/docs/. The representative color comes from AIC's
[data-service-images](https://github.com/art-institute-of-chicago/data-service-images) (`image:color`), which runs
[material-palette-php](https://github.com/marijnvdwerf/material-palette-php) on an 843 px copy of each image.

# Year-End Animal Collage Generator

- [Year-End Animal Collage Generator](#year-end-animal-collage-generator)
  - [Summary](#summary)
  - [Templates](#templates)
  - [How It Works](#how-it-works)
  - [Usage](#usage)
    - [Photoshop (`filler.jsx`)](#photoshop-fillerjsx)
    - [Headless (`filler.py`)](#headless-fillerpy)
  - [Configuration](#configuration)
  - [Output](#output)
  - [License](#license)

## Summary

Fills a year-end slide template with a folder of animal photos for Lucky Dog
Animal Rescue's year-end campaigns. One collage per group of photos.

- `filler.jsx`: Photoshop script
- `filler.py`: the same algorithm without Photoshop (`psd-tools`)

## Templates

The templates live in Google Drive, `EOY Slide Design Project 2026/PSDs`. They're
about 133 MB each, which is over GitHub's 100 MB file limit, so they aren't in this
repo. The test photos are in `EOY Slide Design Project 2026/Photos for Testing`.

| Template                    | Canvas    | Slots |
|-----------------------------|-----------|-------|
| `New EOY Slide Size-5.psd`  | 2160x3840 | 5     |
| `New EOY Slide Size-8.psd`  | 2160x3840 | 8     |
| `New EOY Slide Size-10.psd` | 2160x3840 | 10    |

A slot is a top-level **shape layer whose name starts with `Ellipse`**, for
example `Ellipse 1 copy 4`. Add, move, or resize ellipses freely. The slot
count comes from the template.

## How It Works

1. Find the slot layers and order them top to bottom, then left to right.
2. Sort the photos by file name. Split them into groups of *slot count*.
3. For each group, open the template. For each slot:
   - place the photo directly above the slot, clipped to it,
   - scale it to **cover** the slot, so there's no empty edge,
   - center it on the slot.

   The slot's outer glow and the layers above the slot stay intact.
4. Save the collage as `Animal_Set_N.png`.

If the photos don't divide evenly, the last collage leaves its remaining slots
empty.

## Usage

### Photoshop (`filler.jsx`)

Requires Adobe Photoshop 2024 (v27.3.0) or a compatible version.

1. **File** → **Scripts** → **Browse** → `filler.jsx`
2. Choose the input photo folder, the template PSD, and the output folder.

### Headless (`filler.py`)

Requires [uv](https://docs.astral.sh/uv/). Dependencies are declared inline in
the script.

```sh
./filler.py <photo-dir> "New EOY Slide Size-8.psd" <output-dir>
# or: uv run --script filler.py ...
```

Run time is about 2 minutes for 45 photos on the Size-5 template, about 12 s per
collage.

## Configuration

| `filler.jsx`              | `filler.py`      | Default   | Meaning                                    |
|---------------------------|------------------|-----------|--------------------------------------------|
| `FIT_MODE`                | `--fit`          | `cover`   | `cover` fills the slot; `contain` fits inside it |
| `CONTAIN_MARGIN`          | `--margin`       | `0.80`    | shrink factor in `contain` mode            |
| `SLOT_NAME_RE`            | (fixed)          | `^Ellipse\b` | slot layer name pattern                 |

## Output

- PNG at the template's size, 2160x3840
- `Animal_Set_1.png`, `Animal_Set_2.png`, …
- 45 photos on the 5-slot template produce 9 collages

## License

Created for Lucky Dog Animal Rescue's year-end collage campaigns.

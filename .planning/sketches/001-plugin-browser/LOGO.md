# Terminal logo

The user selected this 16 × 12 bitmap encoded as three lines of Unicode octant
text. The companion logo thread verified each line as eight columns using Pi's
`visibleWidth`. Preserve the characters verbatim:

```text
𜵊🮂𜶮𜶮𜶮𜶮𜶮𜶘
▌𜴳𜶫𜵯𜶩𜵰🮂▐
𜷀▂𜶵𜶰𜶵𜶰▂𜷕
```

Place it at the top right, behind the menu, using `#D40000` on light backgrounds
and `#FF5252` on dark backgrounds. Remove the standalone π from the heading.
The logo takes no layout space. Menu text keeps its full available width and
may overwrite any overlapping logo cells. Moving or closing the menu restores
the exposed logo.

The HTML mockup uses inline SVG rectangles matching the approved assets and the
pattern below. The previous Unicode rendering showed missing-glyph boxes in the
user's browser. Geometry makes font support irrelevant in the mockup. The frame
is continuous, and both eyes are square background-colored cutouts.

```text
################
#..............#
#..............#
#...##########.#
#...##.##.####.#
#.##########...#
#.##########...#
#....##..##....#
#....##..##....#
#....##..##....#
#..............#
################
```

The SVG is absolutely positioned behind the foreground content and opaque menu
buttons. Its width is eight monospace columns and its height is three 1.2-em
mock terminal rows. It accepts no pointer events. CSS compositing restores it
when a covering element moves or disappears.
Production terminal rendering must redraw the logo first, then compose the menu
over it on each repaint, including resize, menu movement, and menu closure.

The real terminal still needs a verified rendering strategy: fonts may lack
Unicode octants even when Pi measures their strings as eight columns. Width
measurement alone does not establish glyph support. Verify actual appearance
and choose a fallback before shipping; the SVG mockup does not solve terminal
font compatibility. SVG/PNG assets and README paths belong to the companion logo
task and are not changed by this sketch revision.

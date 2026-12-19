# cad

the v2 shell lives in onshape as editable features (sketches, extrudes,
fillets, shell, cuts) — not code-generated:

https://cad.onshape.com/documents/2305c442292adf64927b8d20/w/3c49c4e7ad3b6e8c1a842002/e/d1d79899f83cf3da0eeda4b4

export step / stl (front, back, bezel, mm) from the "Shell" part studio.
total thickness 20.5mm (front 17.5 + back 3), display opening ø33.5,
pocket ø38.6, bosses aligned to the carrier pcb mounting holes
(r=17.5, 36°/90°/265°).

`starboy_star.scad` + `starboy_assembly.step` + `../stl/` are the v1
openscad version, kept for history. the v1 step is a faceted mesh export
(no solid bodies) — use the onshape model for anything real.

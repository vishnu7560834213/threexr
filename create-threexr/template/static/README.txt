This folder contains placeholder static assets for the create-threexr template.

Replace these placeholder files with your real assets after scaffolding the project:
  - static/mainModel.glb   -> your environment/world GLB
  - static/playerModel.glb -> your player GLB (with animations)
  - static/sky.hdr         -> HDR environment map (optional)

Notes:
- These placeholder files are NOT valid GLB/HDR binaries. They are small text markers so the template ships with files and avoids empty-folder issues.
- The scene loader is resilient: when a file fails to load the template will use a simple runtime placeholder so the app still runs. Replace with real assets to get full visuals/physics.

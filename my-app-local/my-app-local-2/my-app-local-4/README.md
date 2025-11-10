# Threexr template

This template expects the following files to be added by the user after scaffolding:

- `static/mainModel.glb` — the environment / world model
- `static/playerModel.glb` — the player's model that will be attached to the player capsule
- `static/sky.hdr` — optional HDR environment map

If these files are missing the template will use lightweight placeholders so the app still runs.

After scaffolding:

```
cd <your-app>
npm install
npm run dev
```

Place your models in `static/` and reload the page.

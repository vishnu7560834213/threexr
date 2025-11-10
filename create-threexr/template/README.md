# Threexr template

This template expects the following files to be added by the user after scaffolding:


If these files are missing the template will use lightweight placeholders so the app still runs.

After scaffolding:
This template contains the files used by the `create-threexrapp` generator.

Quick start (recommended):

- From a directory that contains your `static/` folder with your model files (recommended):

	npx create-threexrapp my-app

	# Threexr template

	This template provides a ready-to-run Three.js + WebXR starter app. The published package now includes real model files so users get a working example immediately.

	Included sample models
	- mainModel.glb
	- playerModel.glb
	- sky.hdr

	Quick start (recommended)

	- From a directory that contains your `static/` folder with your own model files (recommended):

	    npx create-threexrapp my-app

	  What this does:
	  - creates a new folder named `my-app/` in the current directory
	  - copies these files into `my-app/` at the top level:
	    - index.html
	    - initializePhysicsAndPlayer.js
	    - package.json  (pre-populated with Vite dev script and dependencies)
	    - playerController.js
	    - README.md
	    - scene1.js
	    - style.css
	    - vr.js
	  - copies your `static/` directory (mainModel.glb, playerModel.glb, sky.hdr) into `my-app/static/` if present in your current working directory; otherwise the package's included real sample models are used.
	  - automatically runs `npm install` inside `my-app` so `node_modules/` is created for you.

	After the command finishes, run:

	    cd my-app
	    npm run dev

	Notes
	- We recommend running the CLI from the folder that already contains your `static/` assets so your real models are copied into the generated project.
	- The correct way to scaffold a new app is with `npx create-threexrapp my-app` (or `npm init create-threexrapp@latest my-app`). The command `npm i create-threexrapp my-app` will not create a scaffolded project and is not supported; do not use that syntax.

	Place your models in `static/` and reload the page after running the dev server.

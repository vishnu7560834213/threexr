import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { initializePhysicsAndPlayer } from "./initializePhysicsAndPlayer.js";
import Stats from "stats.js";
import { initVR, cleanupVR } from './vr.js';
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

// This scene is a sanitized template: it attempts to load three assets from ./static/
// - static/playerModel.glb  (player)
// - static/mainModel.glb    (environment)
// - static/sky.hdr          (HDR environment)
// If any are missing, a lightweight placeholder will be used so the app still runs.

let renderer, camera, scene, clock, stats;
let loadingManager = new THREE.LoadingManager();
let loadingScreen;
let physicsController;
let controls;
let vrController = null;

function setupRenderer() {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x111111, 1);
  renderer.shadowMap.enabled = true;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');
  document.body.appendChild(renderer.domElement);
}

init();

function init() {
  clock = new THREE.Clock();
  stats = new Stats();
  stats.showPanel(0);
  document.body.appendChild(stats.dom);

  const gltfLoader = new GLTFLoader(loadingManager);
  const rgbeLoader = new RGBELoader(loadingManager);

  const assets = { models: {}, envMap: null };

  function loadGLTFSafe(path) {
    return new Promise((res) => {
      gltfLoader.load(path, (gltf) => res(gltf), undefined, () => {
        console.warn('Failed to load', path);
        res(null);
      });
    });
  }

  function loadHDRSafe(path) {
    return new Promise((res) => {
      rgbeLoader.setDataType(THREE.FloatType).load(path, (hdr) => res(hdr), undefined, () => {
        console.warn('Failed to load', path);
        res(null);
      });
    });
  }

  Promise.all([
    loadGLTFSafe('static/playerModel.glb'),
    loadGLTFSafe('static/mainModel.glb'),
    loadHDRSafe('static/sky.hdr')
  ]).then(([playerGltf, mainGltf, hdr]) => {
    // create placeholders when missing
    if (!playerGltf) {
      const g = new THREE.Scene();
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.5,1.6,0.5), new THREE.MeshNormalMaterial());
      m.name = 'player-placeholder';
      g.add(m);
      playerGltf = { scene: g, animations: [] };
    }

    if (!mainGltf) {
      // simple ground plane placeholder environment
      const g = new THREE.Scene();
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(200,200), new THREE.MeshStandardMaterial({ color:0x777777 }));
      ground.rotation.x = -Math.PI/2;
      ground.receiveShadow = true;
      g.add(ground);
      mainGltf = { scene: g };
    }

    setupRenderer();
    renderer.toneMapping = THREE.CineonToneMapping;
    renderer.toneMappingExposure = 0.4;

    // initialize scene with loaded (or placeholder) assets
    initializeScene({ models: { player: playerGltf, environment: mainGltf }, envMap: hdr });
  });

  loadingManager.onError = (url) => console.error('Loading error:', url);
}

function initializeScene(assets) {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(75, window.innerWidth/window.innerHeight, 0.1, 1000);
  camera.position.set(0,2,5);
  window.camera = camera;

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth/window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  controls = new OrbitControls(camera, renderer.domElement);

  const playerModel = assets.models.player.scene;
  const envModel = assets.models.environment.scene;

  if (assets.models.player.animations?.length) playerModel.animations = assets.models.player.animations;

  physicsController = initializePhysicsAndPlayer(envModel, { position:{x:0,y:0,z:0}, rotation:{x:0,y:0,z:0} }, [], scene, camera, controls, playerModel);

  if (physicsController?.playerFunction) {
    vrController = initVR(renderer, scene, physicsController.playerFunction.player);
  }

  if (assets.envMap) {
    assets.envMap.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = assets.envMap;
    scene.background = assets.envMap;
  }

  startAnimationLoop();
}

function render() {
  if (!scene || !renderer || !camera) return;
  if (stats) stats.begin();

  const delta = Math.min(clock.getDelta(), 0.1);

  if (physicsController?.playerFunction) {
    const vrPresenting = vrController?.isPresenting();
    physicsController.playerFunction.updateVRInput(vrPresenting ? vrController.getControllerInput() : null);
    physicsController.playerFunction.update(delta);
    if (vrPresenting && vrController.vrCamera) vrController.vrCamera.position.copy(physicsController.playerFunction.player.position);
  }

  renderer.render(scene, vrController?.isPresenting() ? vrController.vrCamera : camera);

  if (stats) stats.end();
}

function startAnimationLoop() {
  if (renderer && scene && camera) renderer.setAnimationLoop(render);
}

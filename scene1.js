import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { initializePhysicsAndPlayer } from "./initializePhysicsAndPlayer.js";
import Stats from "stats.js";
import { initVR, cleanupVR } from './vr.js';
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
let renderer, camera, scene, clock, stats;
let loadingManager = new THREE.LoadingManager();
let loadingScreen;
let physicsController;
let controls;
let vrController = null;


// Add this function before init()
function setupRenderer() {
  renderer = new THREE.WebGLRenderer({ 
    antialias: false, // Disable antialiasing for better performance
    powerPreference: "high-performance",
    stencil: false,
    depth: true,
    precision: "mediump" // Use medium precision for better performance
  });
    
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x263238 / 2, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap; // Use basic shadow map for better performance
  renderer.physicallyCorrectLights = true;
    
  // Enable WebGL optimizations
  renderer.info.autoReset = false;
  renderer.sortObjects = false;
    
  // VR setup
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');
  
  document.body.appendChild(renderer.domElement);
}

init();
render();

function createLoadingScreen() {
  const loadingRenderer = new THREE.WebGLRenderer({ 
    antialias: true,
    alpha: true 
  });
  loadingRenderer.setSize(window.innerWidth, window.innerHeight);
  loadingRenderer.setClearColor(0x000000, 1);

  const loadingScene = new THREE.Scene();
  const loadingCamera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 10, 10000);
  loadingCamera.position.set(0, 0, 15);

  // Enhanced lighting for better metallic effect
  const ambientLight = new THREE.AmbientLight(0x68076E, 0.3);
  const directionalLight = new THREE.DirectionalLight(0x68076E, 0.5);
  directionalLight.position.set(5, 5, 5);
  const backLight = new THREE.DirectionalLight(0x68076E, 0.2);
  backLight.position.set(-5, -5, -5);
  loadingScene.add(ambientLight, directionalLight, backLight);

  // Create main geometric shape with enhanced metallic effect
  const geometry = new THREE.BoxGeometry(4, 4, 4);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 1,
    roughness: 0.2,
    reflectivity: 1,
    clearcoat: 1,
    clearcoatRoughness: 0.2,
    wireframe: false,
    side: THREE.DoubleSide
  });
  const cube = new THREE.Mesh(geometry, material);
  loadingScene.add(cube);

  // Create wireframe overlay
  const wireframeMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    wireframe: true,
    transparent: true,
    opacity: 0.2
  });
  const wireframe = new THREE.Mesh(geometry, wireframeMaterial);
  cube.add(wireframe);

  // Create inner cube
  const innerGeometry = new THREE.BoxGeometry(2, 2, 2);
  const innerMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 1,
    roughness: 0.1,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide
  });
  const innerCube = new THREE.Mesh(innerGeometry, innerMaterial);
  loadingScene.add(innerCube);

  // Create loading screen container
  loadingScreen = document.createElement("div");
  loadingScreen.style.position = "fixed";
  loadingScreen.style.top = "0";
  loadingScreen.style.left = "0";
  loadingScreen.style.width = "100%";
  loadingScreen.style.height = "100%";
  loadingScreen.style.background = "linear-gradient(135deg, #000000 0%, #111111 100%)";
  loadingScreen.style.zIndex = "1000";
  loadingScreen.style.opacity = "1";
  loadingScreen.style.transition = "opacity 1s ease-in-out";

  loadingScreen.appendChild(loadingRenderer.domElement);
  document.body.appendChild(loadingScreen);

  // Create UI
  const uiContainer = document.createElement("div");
  uiContainer.style.position = "absolute";
  uiContainer.style.top = "50%";
  uiContainer.style.left = "50%";
  uiContainer.style.transform = "translate(-50%, -50%)";
  uiContainer.style.textAlign = "center";
  loadingScreen.appendChild(uiContainer);

  // Enhanced UI styling
  const title = document.createElement("div");
  title.style.color = "#ffffff";
  title.style.fontFamily = "'Orbitron', sans-serif";
  title.style.fontSize = "4em";
  title.style.fontWeight = "400";
  title.style.letterSpacing = "0.3em";
  title.style.marginBottom = "50px";
  title.style.textShadow = "0 0 20px rgba(255,255,255,0.5)";
  title.textContent = "Loading Threexr...";
  uiContainer.appendChild(title);

  // Enhanced progress container
  const progressContainer = document.createElement("div");
  progressContainer.style.position = "relative";
  progressContainer.style.width = "300px";
  progressContainer.style.height = "3px";
  progressContainer.style.background = "rgba(255,255,255,0.1)";
  progressContainer.style.margin = "0 auto";
  progressContainer.style.overflow = "hidden";
  progressContainer.style.borderRadius = "2px";
  uiContainer.appendChild(progressContainer);

  // Add gradient animation styles
  const style = document.createElement('style');
  style.textContent = `
    @keyframes gradientMove {
      0% { background-position: 0% 50%; }
      50% { background-position: 100% 50%; }
      100% { background-position: 0% 50%; }
    }

    @keyframes textGradient {
      0% { background-position: -100% 50%; }
      100% { background-position: 200% 50%; }
    }

    .progress-gradient {
      background: linear-gradient(90deg, 
        #333333, #ffffff, #333333, #ffffff
      );
      background-size: 200% 100%;
      animation: gradientMove 2s linear infinite;
    }

    .text-gradient {
      background: linear-gradient(90deg,
        #ffffff, #666666, #ffffff, #666666
      );
      background-size: 200% 100%;
      animation: textGradient 3s linear infinite;
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      text-shadow: none;
    }
  `;
  document.head.appendChild(style);

  // Enhanced progress bar with gradient
  const progressBar = document.createElement("div");
  progressBar.id = "progress-bar";
  progressBar.className = "progress-gradient";
  progressBar.style.position = "absolute";
  progressBar.style.top = "0";
  progressBar.style.left = "0";
  progressBar.style.width = "0%";
  progressBar.style.height = "100%";
  progressBar.style.transition = "width 0.5s ease";
  progressContainer.appendChild(progressBar);

  // Simplified progress text with gradient
  const progressText = document.createElement("div");
  progressText.id = "progress-text";
  progressText.className = "text-gradient";
  progressText.style.fontFamily = "'Orbitron', sans-serif";
  progressText.style.fontSize = "1.2em";
  progressText.style.marginTop = "20px";
  progressText.style.letterSpacing = "0.2em";
  progressText.style.fontWeight = "bold";
  uiContainer.appendChild(progressText);

  // Update loading progress
  let currentProgress = 0;
  loadingManager.onProgress = (url, itemsLoaded, itemsTotal) => {
    const percent = Math.round((itemsLoaded / itemsTotal) * 100);
    currentProgress = Math.max(currentProgress, percent);
    
    const progressBar = document.getElementById('progress-bar');
    const progressText = document.getElementById('progress-text');
    if (progressBar && progressText) {
      progressBar.style.width = `${currentProgress}%`;
      progressText.textContent = `${currentProgress}%`;
    }

    // Update materials based on progress
    const progress = currentProgress / 100;
    material.roughness = 0.2 - (progress * 0.15);
    innerMaterial.opacity = 0.3 + progress * 0.5;
    cube.scale.setScalar(1 + progress * 0.1);
  };

  // Enhanced animation loop
  let time = 0;
  function animate() {
    if (loadingScreen.style.display !== "none") {
      time += 0.016;

      // Rotate cubes
      cube.rotation.x = time * 0.3;
      cube.rotation.y = time * 0.4;
      
      innerCube.rotation.x = -time * 0.4;
      innerCube.rotation.y = -time * 0.5;
      innerCube.rotation.z = time * 0.2;

      // Pulse effect
      const scale = 1 + Math.sin(time * 2) * 0.05;
      innerCube.scale.setScalar(scale);

      loadingRenderer.render(loadingScene, loadingCamera);
      requestAnimationFrame(animate);
    }
  }

  animate();

  return loadingRenderer;
}


function init() {
  // Initialize core components
  clock = new THREE.Clock();
  stats = new Stats();
  stats.showPanel(0);
  document.body.appendChild(stats.dom);

  const loadingRenderer = createLoadingScreen();

  // Create a more focused loading system
  const loadAssets = new Promise((resolve) => {
    const gltfLoader = new GLTFLoader(loadingManager);
    const textureLoader = new THREE.TextureLoader(loadingManager);
    // const cubeTextureLoader = new THREE.CubeTextureLoader(loadingManager); // Remove cubemap loader
    const rgbeLoader = new RGBELoader(loadingManager);
    
    const assets = {
      models: {},
      textures: {},
      envMap: null
    };

    Promise.all([
      // Load essential models
      new Promise((res) => {
        gltfLoader.load("static/playerModel.glb", (gltf) => {
          assets.models.player = gltf;
          res();
        });
      }),
      new Promise((res) => {
        gltfLoader.load("static/mainModel.glb", (gltf) => {
          assets.models.environment = gltf;
          res();
        });
      }),
   
      // Environment Map (HDR)
      new Promise((res) => {
        rgbeLoader.setDataType(THREE.FloatType).load('static/sky.hdr', (hdrMap) => {
          hdrMap.mapping = THREE.EquirectangularReflectionMapping;
          assets.envMap = hdrMap;
          res();
        });
      }),

    ]).then(() => resolve(assets));
  });

  // Update loading manager handlers
  loadingManager.onError = function(url) {
    console.error('Error loading:', url);
  };

  loadingManager.onProgress = function(url, itemsLoaded, itemsTotal) {
    const progressBar = document.getElementById('progress-bar');
    const progressText = document.getElementById('progress-text');
    if (progressBar && progressText) {
      const percent = Math.round((itemsLoaded / itemsTotal) * 100);
      progressBar.style.width = `${percent}%`;
      progressText.textContent = `${percent}%`;
    }
  };

  loadingManager.onLoad = () => {
    loadAssets.then((assets) => {
      setupRenderer();
        renderer.toneMapping = THREE.CineonToneMapping;
      renderer.toneMappingExposure = 0.4;
      initializeScene(assets);
      
      // Proper cleanup of loading screen with fade out
      if (loadingScreen && loadingScreen.parentNode) {
        loadingScreen.style.opacity = '1';
        loadingScreen.style.transition = 'opacity 1s ease-in-out';
        
        // Add fade out effect
        loadingScreen.style.opacity = '0';
        
        // Remove after fade
        setTimeout(() => {
          loadingScreen.style.display = "none";
          loadingRenderer.dispose();
          loadingScreen.parentNode.removeChild(loadingScreen);
        }, 1000);
      }
    });
  };
}

function initializeScene(assets) {
  scene = new THREE.Scene();



  // Setup camera with normal starting position
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 2, 5); // Set camera slightly above player
  window.camera = camera;

  // Add window resize handler
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }, false);

  // Setup controls
  controls = new OrbitControls(camera, renderer.domElement);
  // controls.enableDamping = true;
  // controls.dampingFactor = 0.05;
  // controls.minDistance = 0.5;
  // controls.maxDistance = 1000;

  // Initialize core systems

  // Initialize physics with loaded models
  const playerModel = assets.models.player.scene;
  const beachModel = assets.models.environment.scene;

  if (assets.models.player.animations?.length > 0) {
    playerModel.animations = assets.models.player.animations;
  }

  // Initialize physics and player
  physicsController = initializePhysicsAndPlayer(
    beachModel,
    { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } },
    [],
    scene,
    camera,
    controls,
    playerModel
  );

  // Initialize VR if needed
  if (physicsController?.playerFunction) {
    vrController = initVR(renderer, scene, physicsController.playerFunction.player);
  }

  // Setup environment and start animation
  if (assets.envMap) {
    scene.environment = assets.envMap;
    scene.background = assets.envMap;
  }
  startAnimationLoop();



}


// Update the render function to properly update stats and optimize performance
function render() {
    if (!scene || !renderer || !camera) return;
    
    // Update stats at the start of each frame
    if (stats) stats.begin();
    
  const delta = Math.min(clock.getDelta(), 0.1);


    // Update controls only when needed
    // if (controls && controls.enabled) {
    //     controls.update();
    // }

    // Batch physics updates
    if (physicsController?.playerFunction) {
        const vrPresenting = vrController?.isPresenting();
        physicsController.playerFunction.updateVRInput(
            vrPresenting ? vrController.getControllerInput() : null
        );
    physicsController.playerFunction.update(delta);

        if (vrPresenting && vrController.vrCamera) {
            vrController.vrCamera.position.copy(
                physicsController.playerFunction.player.position
            );
        }
    }
    // Render scene
    renderer.render(scene, vrController?.isPresenting() ? vrController.vrCamera : camera);

    // End stats measurement
    if (stats) stats.end();
}

// Update startAnimationLoop to include necessary checks
function startAnimationLoop() {
    if (renderer && scene && camera) {
        renderer.setAnimationLoop(render);
  } else {
        console.warn('Scene not ready for animation loop');
  }
}








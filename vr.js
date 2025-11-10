import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/examples/jsm/webxr/XRControllerModelFactory.js';


let vrCamera = null;
let controller1 = null;
let controller2 = null;
let controllerGrip1 = null;
let controllerGrip2 = null;
let leftControllerGamepad = null;
let rightControllerGamepad = null;

export function initVR(renderer, scene, playerCapsule) {
    // Enable WebXR
    renderer.xr.enabled = true;

    // Create VR Button
    const vrButton = VRButton.createButton(renderer);
    document.body.appendChild(vrButton);

    // Create VR Camera with proper settings
    vrCamera = new THREE.PerspectiveCamera(
        75,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    
    // Set initial position lower to match player height
    vrCamera.position.set(0, 0, 8);
    
    // Create camera group to handle positioning
    const cameraGroup = new THREE.Group();
    cameraGroup.add(vrCamera);
    
    // Add the camera group to the scene initially
    scene.add(cameraGroup);
    
    // If playerCapsule exists, link the camera group
    if (playerCapsule) {
        // Remove from scene first to avoid duplicate
        scene.remove(cameraGroup);
        playerCapsule.add(cameraGroup);
    }

    // Setup VR Controllers
    const controllerModelFactory = new XRControllerModelFactory();

    // Controller 1
    controller1 = renderer.xr.getController(0);
    controller1.addEventListener('selectstart', () => {
        controller1.userData.isSelecting = true;
    });
    controller1.addEventListener('selectend', () => {
        controller1.userData.isSelecting = false;
    });
    controller1.addEventListener('connected', (event) => {
        leftControllerGamepad = event.data.gamepad;
    });
    controller1.addEventListener('disconnected', () => {
        leftControllerGamepad = null;
    });
    cameraGroup.add(controller1);

    // Controller 2
    controller2 = renderer.xr.getController(1);
    controller2.addEventListener('selectstart', () => {
        controller2.userData.isSelecting = true;
    });
    controller2.addEventListener('selectend', () => {
        controller2.userData.isSelecting = false;
    });
    controller2.addEventListener('connected', (event) => {
        rightControllerGamepad = event.data.gamepad;
    });
    controller2.addEventListener('disconnected', () => {
        rightControllerGamepad = null;
    });
    cameraGroup.add(controller2);

    // Controller Grips
    controllerGrip1 = renderer.xr.getControllerGrip(0);
    controllerGrip1.add(controllerModelFactory.createControllerModel(controllerGrip1));
    cameraGroup.add(controllerGrip1);

    controllerGrip2 = renderer.xr.getControllerGrip(1);
    controllerGrip2.add(controllerModelFactory.createControllerModel(controllerGrip2));
    cameraGroup.add(controllerGrip2);

    // Add controller ray lines
    const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -1)
    ]);

    const material = new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.5
    });

    const line = new THREE.Line(geometry, material);
    line.scale.z = 5;

    controller1.add(line.clone());
    controller2.add(line.clone());

    // Handle window resize
    window.addEventListener('resize', onWindowResize);

    function onWindowResize() {
        vrCamera.aspect = window.innerWidth / window.innerHeight;
        vrCamera.updateProjectionMatrix();
    }

    return {
        vrCamera,
        cameraGroup,
        isPresenting: () => renderer.xr.isPresenting,
        getSession: () => renderer.xr.getSession(),
        controllers: {
            left: controller1,
            right: controller2,
            leftGrip: controllerGrip1,
            rightGrip: controllerGrip2
        },
        getControllerInput: () => {
            if (!renderer.xr.isPresenting) return null;
            
            // Update extinguisher position based on right controller
            const rightController = controller2;
        
            
            // Get the correct axes for movement and rotation
            const leftJoystick = leftControllerGamepad?.axes?.slice(2, 4) || [0, 0];
            const rightJoystick = rightControllerGamepad?.axes?.slice(2, 4) || [0, 0];
            
            // Check for sprint using grip buttons
            const bothTriggersPressed = 
                (leftControllerGamepad?.buttons[1]?.pressed || false) && 
                (rightControllerGamepad?.buttons[1]?.pressed || false);

            // Log the actual values we're using
            console.log('Controller Values:', {
                leftStick: leftJoystick,
                rightStick: rightJoystick,
                sprint: bothTriggersPressed
            });

            return {
                rotation: -rightJoystick[0],
                movement: -leftJoystick[1],
                sprinting: bothTriggersPressed,
                camera: vrCamera
            };
        }
    };
}

// Controller event handlers
function onSelectStart(event) {
    this.userData.isSelecting = true;
}

function onSelectEnd(event) {
    this.userData.isSelecting = false;
}

export function updateVRCamera(playerPosition) {
    if (vrCamera && playerPosition) {
        // Update only XZ position, keep Y (height) unchanged
        vrCamera.position.setX(playerPosition.x);
        vrCamera.position.setZ(playerPosition.z);
    }
}

// Cleanup function
export function cleanupVR() {
    if (controller1) {
        controller1.removeEventListener('selectstart', onSelectStart);
        controller1.removeEventListener('selectend', onSelectEnd);
        controller1.removeEventListener('connected', () => {});
        controller1.removeEventListener('disconnected', () => {});
    }
    if (controller2) {
        controller2.removeEventListener('selectstart', onSelectStart);
        controller2.removeEventListener('selectend', onSelectEnd);
        controller2.removeEventListener('connected', () => {});
        controller2.removeEventListener('disconnected', () => {});
    }
    
    leftControllerGamepad = null;
    rightControllerGamepad = null;
    vrCamera = null;
    controller1 = null;
    controller2 = null;
    controllerGrip1 = null;
    controllerGrip2 = null;
}



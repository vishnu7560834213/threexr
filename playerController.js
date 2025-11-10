import * as THREE from "three";
import gsap from "gsap";


let walkSound = null;
let runSound = null;
let selectedPlayerMixer, actionIdle, actionWalk, actionRun, actionJump, actionSitting = null;
export let player = null;
let currentAction, model = null;
let isVRMode = false;
let movementEnabled = true;
let cameraFollowsPlayer = true;
let cameraFocusOnPlayer = true;

export const playerState = {
  velocity: new THREE.Vector3(),
  onGround: false,
  fwdPressed: false,
  bkdPressed: false,
  lftPressed: false,
  rgtPressed: false,
  shiftPressed: false,
  isSitting: false,
  vrInput: null // Add VR input state
};

const tempVector = new THREE.Vector3();
const tempVector2 = new THREE.Vector3();
const tempBox = new THREE.Box3();
const tempMat = new THREE.Matrix4();
const tempSegment = new THREE.Line3();

const ANIMATION_SPEED_FACTOR = 0.55;
let playerControlsEnabled = true;
const gravity = -9.8;
const playerSpeed = 1.5;

const ROTATION_SPEED = Math.PI / 10; // Smaller angle for more frequent, smoother rotation
const ROTATION_DURATION = 0.4; // Faster rotation duration
const CAMERA_FOLLOW_SPEED = 0.015;
const CAMERA_ROTATION_SPEED = 0.02; // Smooth camera follow
let isRotating = false;
let targetRotation = 0;
let cameraRotation = 0;
let cameraControlsEnabled = true; // New flag to track camera controls state



export function initializePlayer(scene, camera, controls, collisionMesh, playerModel) {
  playerControlsEnabled = true;

  // Create player capsule
  player = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.3),
    new THREE.MeshStandardMaterial({
      opacity: 0,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      wireframe: false,
    })
  );
  player.geometry.translate(0, -0.5, 0);
  player.capsuleInfo = {
    radius: 0.3,
    segment: new THREE.Line3(
      new THREE.Vector3(),
      new THREE.Vector3(0, -1.0, 0.0)
    ),
  };
  player.name = "playerCapsule";
  scene.add(player);
  
  // Set initial position
  player.position.set(0, 15, 8);
  player.rotation.y = Math.PI;

  // Setup player model if provided
  if (playerModel) {
    model = playerModel;
    model.position.set(0, -1.27, 0);
    model.rotation.y = Math.PI

    // Setup animations if they exist
    if (model.animations && model.animations.length > 0) {
      selectedPlayerMixer = new THREE.AnimationMixer(model);
      
      // Map animations by name with more flexible matching
      model.animations.forEach(clip => {
        const name = clip.name.toLowerCase();
        
        if (name.includes('idle')) {
          actionIdle = selectedPlayerMixer.clipAction(clip);
          actionIdle.setLoop(THREE.LoopRepeat);
        } else if (name.includes('walk')) {
          actionWalk = selectedPlayerMixer.clipAction(clip);
          actionWalk.setLoop(THREE.LoopRepeat);
        } else if (name.includes('run')) {
          actionRun = selectedPlayerMixer.clipAction(clip);
          actionRun.setLoop(THREE.LoopRepeat);
        } else if (name.includes('jump')) {
          actionJump = selectedPlayerMixer.clipAction(clip);
          actionJump.setLoop(THREE.LoopOnce);
          actionJump.clampWhenFinished = true;
        } else if (name.includes('sit')) {
          actionSitting = selectedPlayerMixer.clipAction(clip);
          actionSitting.setLoop(THREE.LoopRepeat);
        }

      });
      // Set animation speeds
      [actionIdle, actionWalk, actionRun, actionJump, actionSitting].forEach(action => {
        if (action) {
          action.timeScale = ANIMATION_SPEED_FACTOR;
          action.enabled = true;
        }
      });

      // If no idle animation was found, use the first available animation
      if (!actionIdle && model.animations.length > 0) {
        actionIdle = selectedPlayerMixer.clipAction(model.animations[0]);
        actionIdle.setLoop(THREE.LoopRepeat);
      }

      // Start with idle animation
      if (actionIdle) {
        currentAction = actionIdle;
        currentAction.play();
      } else {

      }
    } else {
      console.warn('No animations found in the model!');
    }

    player.add(model);
  }

  // Add event listeners
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  const clock = new THREE.Clock();
  let isAnimating = true;
  let requestAnimationId = null;



  function updatePlayer(delta) {
    if (!playerPhysicsEnabled) return;

    const maxDelta = 0.1;
    const clampedDelta = Math.min(delta, maxDelta);

    if (selectedPlayerMixer) {
      selectedPlayerMixer.update(clampedDelta);
    }
    if (!playerControlsEnabled) return;

    const {
      velocity,
      onGround,
      fwdPressed,
      bkdPressed,
      lftPressed,
      rgtPressed,
      shiftPressed,
      vrInput
    } = playerState;


    // Handle keyboard movement
    let speed = playerSpeed * (shiftPressed ? 2 : 1);
    
    if (fwdPressed) movePlayer(0, 0, -1, speed, clampedDelta);
    if (bkdPressed) movePlayer(0, 0, 1, speed, clampedDelta);
    if (lftPressed) smoothRotatePlayer(speed * clampedDelta);
    if (rgtPressed) smoothRotatePlayer(-speed * clampedDelta);

  

    // Handle VR movement if in VR mode
    if (vrInput) {
        const rotationSpeed = 4.0;
        const moveSpeed = 5.0;

        // Handle rotation
        if (Math.abs(vrInput.rotation) > 0.1) {
            const rotationAmount = vrInput.rotation * rotationSpeed * delta;
            player.rotation.y += rotationAmount;
        }

        // Handle movement
        if (Math.abs(vrInput.movement) > 0.1) {
            // Get forward direction from VR camera
            const forward = new THREE.Vector3();
            vrInput.camera.getWorldDirection(forward);
            
            // We only want horizontal movement, so zero out Y component
            forward.y = 0;
            forward.normalize();
            
            // Scale the movement
            const moveAmount = vrInput.movement * moveSpeed * delta;
            const movement = forward.multiplyScalar(moveAmount);
            
            // Store current Y position
            const currentY = player.position.y;
            
            // Apply movement
            player.position.add(movement);
            
            // Maintain Y position
            player.position.y = currentY;

        }

        // Update sprinting state
        playerState.shiftPressed = vrInput.sprinting;
    }

    // Gravity and movement updates
    if (onGround) {
      velocity.y = clampedDelta * gravity;
    } else {
      velocity.y += clampedDelta * gravity;
    }

    velocity.y = Math.max(velocity.y, -20);
    player.position.addScaledVector(velocity, clampedDelta);

    // Update animation based on any movement
    const isMoving = fwdPressed || bkdPressed || lftPressed || rgtPressed 
    
    updatePlayerAnimation(isMoving, shiftPressed);

    player.updateMatrixWorld();

    // Collision handling
    if (playerPhysicsEnabled && collisionMesh?.geometry?.boundsTree) {
      handleCollisions(player, collisionMesh, velocity, clampedDelta);
    }

    // Only update non-VR camera
    if (camera && !isVRMode) {
      updateCameraPosition(camera, controls);
    }

    // Reset player if they fall off the map
    if (player.position.y < -25) {
      resetPlayer();
    }
  }

  function animate() {
    if (!isAnimating) return;
    const delta = clock.getDelta(); // Get time elapsed since last frame
    updatePlayer(delta); // Call updatePlayer

    requestAnimationId = requestAnimationFrame(animate); // Request the next frame
  }

  // Start the animation loop
  animate();

  function cleanUpPlayer() {
    cancelAnimationFrame(requestAnimationId);
    if (player) {
      isAnimating = false;
      scene.remove(player);

      // Dispose of geometry and materials
      model.traverse((child) => {
        if (child.isMesh) {
          child.geometry.dispose();
          if (child.material) {
            child.material.dispose();
          }
        }
      });

      // Stop and nullify sounds
      if (walkSound) {
        walkSound.stop();
        walkSound.source = null;
        walkSound = null;
      }

      if (runSound) {
        runSound.stop();
        runSound.source = null;
        runSound = null;
      }

      // Remove event listeners
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);

      // Reset player state
      playerState.fwdPressed = false;
      playerState.bkdPressed = false;
      playerState.lftPressed = false;
      playerState.rgtPressed = false;
      playerState.shiftPressed = false;
      playerState.isSitting = false;

      // Stop animations
      if (selectedPlayerMixer) {
        selectedPlayerMixer.stopAllAction();
        selectedPlayerMixer.uncacheRoot(selectedPlayerMixer);
        selectedPlayerMixer = null;
      }

      // Nullify animation actions
      actionIdle = null;
      actionWalk = null;
      actionRun = null;
      actionJump = null;
      actionSitting = null;

      player = null;
      model = null;
    }

  }

  // Return an object with the functions we want to expose
  return {
    cleanUpPlayer,
    player,
    model,
    update: updatePlayer,
    updateVRInput  // Add this to expose the VR input update function
  };
}

let playerPhysicsEnabled = true; // Global flag to track physics state

export function togglePlayerPhysics(enable) {
  playerPhysicsEnabled = enable;

  if (!enable) {
    // Stop player's velocity when physics is disabled
    playerState.velocity.set(0, 0, 0);
  }
}

export function togglePlayerControls(enable) {


  playerControlsEnabled = enable; // Stop responding to movement keys
}

function handleCollisions(player, collisionMesh, velocity, delta) {
  if (
    !collisionMesh ||
    !collisionMesh.geometry ||
    !collisionMesh.geometry.boundsTree
  )
    return;

  const capsuleInfo = player.capsuleInfo;
  tempBox.makeEmpty();
  tempMat.copy(collisionMesh.matrixWorld).invert();
  tempSegment.copy(capsuleInfo.segment);

  tempSegment.start.applyMatrix4(player.matrixWorld).applyMatrix4(tempMat);
  tempSegment.end.applyMatrix4(player.matrixWorld).applyMatrix4(tempMat);

  tempBox.expandByPoint(tempSegment.start);
  tempBox.expandByPoint(tempSegment.end);

  tempBox.min.addScalar(-capsuleInfo.radius);
  tempBox.max.addScalar(capsuleInfo.radius);

  let collisionNormal = new THREE.Vector3();
  let collisionPoint = new THREE.Vector3();
  let hasCollision = false;

  collisionMesh.geometry.boundsTree.shapecast({
    intersectsBounds: (box) => box.intersectsBox(tempBox),
    intersectsTriangle: (tri) => {
      const triPoint = tempVector;
      const capsulePoint = tempVector2;

      const distance = tri.closestPointToSegment(
        tempSegment,
        triPoint,
        capsulePoint
      );
      if (distance < capsuleInfo.radius) {
        const depth = capsuleInfo.radius - distance;
        const direction = capsulePoint.sub(triPoint).normalize();

        // Store collision information
        collisionNormal.copy(direction);
        collisionPoint.copy(capsulePoint);
        hasCollision = true;

        tempSegment.start.addScaledVector(direction, depth);
        tempSegment.end.addScaledVector(direction, depth);
      }
    },
  });

  const newPosition = tempVector;
  newPosition.copy(tempSegment.start).applyMatrix4(collisionMesh.matrixWorld);

  const deltaVector = tempVector2;
  deltaVector.subVectors(newPosition, player.position);

  playerState.onGround = deltaVector.y > Math.abs(delta * velocity.y * 0.25);

  const offset = Math.max(0.0, deltaVector.length() - 1e-5);
  deltaVector.normalize().multiplyScalar(offset);

  player.position.add(deltaVector);

  if (!playerState.onGround) {
    // Air movement - minimal friction
    velocity.multiplyScalar(0.99);
  } else {
    // Ground movement with proper friction
    if (hasCollision) {
      // Project velocity onto the collision plane
      const normalVelocity = collisionNormal.clone().multiplyScalar(velocity.dot(collisionNormal));
      const tangentVelocity = velocity.clone().sub(normalVelocity);
      
      // Apply strong friction to tangent velocity
      const friction = 0.999;
      tangentVelocity.multiplyScalar(friction);
      
      // Recombine velocities
      velocity.copy(normalVelocity).add(tangentVelocity);
      
      // Additional damping for stability
      velocity.multiplyScalar(0.999);
      
      // Immediate stopping for very small velocities
      if (velocity.length() < 0.01) {
        velocity.set(0, 0, 0);
      }
    }
    
    // Ensure vertical stability
    velocity.y = 0;
  }
}

export function resetPlayer() {
  playerState.velocity.set(0, 0, 0);

  if (player) {
    player.position.set(0, 8, 0);
    player.rotation.y = Math.PI;
  }
}

function movePlayer(x, y, z, speed, delta) {
  tempVector.set(x, y, z).applyQuaternion(player.quaternion);
  player.position.addScaledVector(tempVector, speed * delta);
}

function updatePlayerAnimation(isMoving, isRunning) {
  if (!selectedPlayerMixer || !currentAction) return;
  if (playerState.isSitting && actionSitting) return;
  if (currentAction === actionJump && actionJump) return;

  const newAction = isMoving 
      ? (isRunning && actionRun ? actionRun : actionWalk) 
      : actionIdle;

  if (newAction && currentAction !== newAction) {
      // Set the new action to loop
      newAction.setLoop(THREE.LoopRepeat);
      newAction.clampWhenFinished = false;
      
      // Fade out current action and fade in new action
      const duration = 0.2;
      currentAction.fadeOut(duration);
      newAction.reset();
      newAction.fadeIn(duration);
      newAction.play();

      currentAction = newAction;
  }

  // Handle sounds
  if (walkSound && runSound) {
      if (isMoving) {
          const targetSound = isRunning ? runSound : walkSound;
          const otherSound = isRunning ? walkSound : runSound;
          
          if (!targetSound.isPlaying) {
              otherSound.stop();
              targetSound.play();
          }
      } else {
          walkSound.stop();
          runSound.stop();
      }
  }
}

function updateCameraPosition(camera, controls) {
  if (!player || !camera || window.isElectroSequencePlaying) return;

  // Smoothly update camera rotation to follow player
  const targetAngle = player.rotation.y;
  const angleDiff = targetAngle - cameraRotation;
  
  // Handle angle wrapping
  if (angleDiff > Math.PI) {
    cameraRotation += Math.PI * 2;
  } else if (angleDiff < -Math.PI) {
    cameraRotation -= Math.PI * 2;
  }
  
  // Use a more gradual interpolation for smoother camera rotation
  // Reduced from 0.02 to 0.01 for smoother transitions
  const SMOOTH_ROTATION_SPEED = 0.01;
  cameraRotation += (targetAngle - cameraRotation) * SMOOTH_ROTATION_SPEED;

  // Apply smooth rotation to camera offset
  const cameraOffset = new THREE.Vector3(0, 0.1, 2.4);
  cameraOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), cameraRotation);

  // Update camera position
  camera.position.copy(player.position).add(cameraOffset);
  
  // Look at player
  const lookTarget = player.position.clone().add(new THREE.Vector3(0, 0.4, 0));
  camera.lookAt(lookTarget);

  if (controls && cameraControlsEnabled) {
    controls.target.copy(lookTarget);
    controls.update();
  }
}

export function smoothRotatePlayer(direction) {
  // Direct rotation for immediate response
  player.rotation.y += direction * ROTATION_SPEED;
  
  // Don't immediately set camera rotation - let the updateCameraPosition function
  // handle the smooth transition to the new rotation angle
  // This allows for smooth camera movement during rotation
}

export function switchAction(newAction) {
  if (!newAction) return; // Don't switch if the new action doesn't exist

  if (currentAction && newAction && currentAction !== newAction) {
    const duration = 0.2;
    currentAction.fadeOut(duration);
    newAction.reset();
    newAction.fadeIn(duration);
    newAction.play();

    currentAction = newAction;
  }
}

function onKeyDown(event) {
  if (!playerControlsEnabled) return;
  if (!movementEnabled) return;

  switch (event.code) {
    case "ArrowUp":
    case "KeyW":
      playerState.fwdPressed = true;
      break;
    case "ArrowDown":
    case "KeyS":
      playerState.bkdPressed = true;
      break;
    case "ArrowLeft":
    case "KeyA":
      playerState.lftPressed = true;
      break;
    case "ArrowRight":
    case "KeyD":
      playerState.rgtPressed = true;
      break;
    case "ShiftLeft":
      playerState.shiftPressed = true;
      break;
    case "Space":
      if (playerState.onGround && movementEnabled) {
        playerState.velocity.y = 10.0;
        if (actionJump) {
          switchAction(actionJump);
          setTimeout(() => {
            if (currentAction === actionJump) {
              switchAction(actionIdle);
            }
          }, 2000);
        }
      }
      break;
  }
}

function onKeyUp(event) {
  if (!playerControlsEnabled || isVRMode) return;

  switch (event.code) {
    case "ArrowUp":
    case "KeyW":
      playerState.fwdPressed = false;
      break;
    case "ArrowDown":
    case "KeyS":
      playerState.bkdPressed = false;
      break;
    case "ArrowLeft":
    case "KeyA":
      playerState.lftPressed = false;
      break;
    case "ArrowRight":
    case "KeyD":
      playerState.rgtPressed = false;
      break;
    case "ShiftLeft":
      playerState.shiftPressed = false;
      break;
  }
}

function cleanupAnimationMixer() {
  if (selectedPlayerMixer) {
    selectedPlayerMixer.stopAllAction();
    selectedPlayerMixer.uncacheRoot(model);
    selectedPlayerMixer = null;
  }
}

// Update the updateVRInput function
export function updateVRInput(vrControllerInput) {
    const wasVRMode = isVRMode;
    isVRMode = !!vrControllerInput;
    
    // Log VR mode transition
    if (wasVRMode !== isVRMode) {
        
        // Toggle player model visibility
        if (model) {
            model.visible = !isVRMode;
        }
    }


    
    playerState.vrInput = vrControllerInput;
}

export function hidePlayerModel() {
    if (model) {
        model.visible = false;
    }
}

export function showPlayerModel() {
    if (model) {
        model.visible = true;
    }
}

export function setMovementEnabled(enabled) {
    movementEnabled = enabled;
    if (!enabled) {
        // Reset all movement states when disabled
        playerState.fwdPressed = false;
        playerState.bkdPressed = false;
        playerState.lftPressed = false;
        playerState.rgtPressed = false;
        playerState.shiftPressed = false;
    }
}

export function setCameraFollowsPlayer(follows) {
    cameraFollowsPlayer = follows;
}

export function setCameraFocusOnPlayer(focus) {
    cameraFocusOnPlayer = focus;
    if (!focus) {
        // If focus is disabled, ensure the camera doesn't look at the player
        if (window.camera && window.camera.userData.controls) {
            window.camera.userData.controls.target.copy(new THREE.Vector3(0, 0, 0));
            window.camera.userData.controls.update();
        }
    }
}

// Add this function to adjust player movement speed and friction
function adjustPlayerSpeed(physicsController) {
    if (physicsController?.playerFunction?.player) {
        // Reduce movement speed to 40% of original
        physicsController.playerFunction.player.walkSpeed = 2.0;  // Default was likely 5.0
        physicsController.playerFunction.player.runSpeed = 4.0;   // Default was likely 10.0
        physicsController.playerFunction.player.jumpForce = 4.0;  // Adjust jump height if needed
        
        // Add friction properties
        physicsController.playerFunction.player.friction = 0.95;  // High friction to prevent sliding
        physicsController.playerFunction.player.airFriction = 0.99;  // Less friction in air
    }
}

function updatePlayerMovement(delta, speed) {
  const { fwdPressed, bkdPressed, lftPressed, rgtPressed } = playerState;
  
  const moveSpeed = speed * 0.8;

  // Allow rotation and movement simultaneously
  if (lftPressed) {
    // Direct rotation for immediate response
    player.rotation.y += ROTATION_SPEED;
    movePlayer(0, 0, -1, moveSpeed, delta);
  }
  else if (rgtPressed) {
    // Direct rotation for immediate response
    player.rotation.y -= ROTATION_SPEED;
    movePlayer(0, 0, -1, moveSpeed, delta);
  }
  else if (fwdPressed) {
    movePlayer(0, 0, -1, moveSpeed, delta);
  }
  else if (bkdPressed) {
    movePlayer(0, 0, 1, moveSpeed, delta);
  }
}

export function updatePlayer(delta, collider, params, camera, controls) {
  if (!playerControlsEnabled) return;
  
  const maxDelta = 0.1;
  const clampedDelta = Math.min(delta, maxDelta);
  
  const { velocity, onGround, shiftPressed } = playerState;

  // Gravity and movement updates
  if (onGround) {
    velocity.y = clampedDelta * params.gravity;
  } else {
    velocity.y += clampedDelta * params.gravity;
  }

  velocity.y = Math.max(velocity.y, -20); // Limit maximum falling speed
  player.position.addScaledVector(velocity, clampedDelta);

  let speed = params.playerSpeed * (shiftPressed ? 2 : 1);

  // Update player movement using new system
  updatePlayerMovement(clampedDelta, speed);

  // Update player animation
  const isMoving = playerState.fwdPressed || playerState.bkdPressed || 
                  playerState.lftPressed || playerState.rgtPressed;
  
  updatePlayerAnimation(isMoving, shiftPressed);

  player.updateMatrixWorld();

  // Collision handling
  if (playerPhysicsEnabled && collider?.geometry?.boundsTree) {
    handleCollisions(player, collider, velocity, clampedDelta);
  }

  // Update camera with new smooth follow
  updateCameraPosition(camera, controls);

  // Reset player position if they fall off the map
  if (player.position.y < -25) {
    resetPlayer();
  }

  // Update animation mixer
  if (selectedPlayerMixer) {
    selectedPlayerMixer.update(clampedDelta);
  }
}

// Add these functions to handle Electro sequence
export function disablePlayerControls() {
  playerControlsEnabled = false;
  
  // Reset all movement states
  playerState.fwdPressed = false;
  playerState.bkdPressed = false;
  playerState.lftPressed = false;
  playerState.rgtPressed = false;
  playerState.shiftPressed = false;
  
  // Stop player animations
  if (selectedPlayerMixer) {
    selectedPlayerMixer.stopAllAction();
    // Play idle animation
    if (actionIdle) {
      actionIdle.reset().play();
      currentAction = actionIdle;
    }
  }
}

export function disableCameraControls() {
  cameraControlsEnabled = false;
}

export function enablePlayerControls() {
  playerControlsEnabled = true;
}

export function enableCameraControls() {
  cameraControlsEnabled = true;
}

// Add this function to handle Electro sequence completion
export function handleElectroSequenceComplete() {
  // Re-enable player controls
  enablePlayerControls();
  
  // Re-enable camera controls
  enableCameraControls();
  
  // Reset camera rotation to match player
  if (player) {
    cameraRotation = player.rotation.y;
  }
  
  // Force camera to update position immediately
  const currentCamera = window.camera || camera;
  const currentControls = window.camera?.userData?.controls || controls;
  
  if (currentCamera && currentControls) {
    updateCameraPosition(currentCamera, currentControls);
  }
  
  // Ensure player is visible and animations are playing
  if (model) {
    model.visible = true;
  }
  
  // Play idle animation if not already playing
  if (selectedPlayerMixer && actionIdle && currentAction !== actionIdle) {
    actionIdle.reset().play();
    currentAction = actionIdle;
  }
}

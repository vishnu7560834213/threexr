import * as THREE from "three";

export const playerState = {
  velocity: new THREE.Vector3(),
  onGround: true,
  fwdPressed: false,
  bkdPressed: false,
  lftPressed: false,
  rgtPressed: false,
  shiftPressed: false,
  vrInput: null
};

export let player = null;

export function initializePlayer(scene, camera, controls, collisionMesh, playerModel) {
  // Create invisible capsule as the player's physics body
  player = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.0), new THREE.MeshBasicMaterial({ visible: false }));
  player.name = 'playerCapsule';
  player.position.set(0, 1.6, 0);
  scene.add(player);

  // Attach model if provided
  if (playerModel) {
    playerModel.position.set(0, -1.0, 0);
    player.add(playerModel);

    // If model has no animations, create a small visual-only animation so the app shows movement
    if (!playerModel.animations || playerModel.animations.length === 0) {
      try {
        const mixer = new THREE.AnimationMixer(playerModel);
        const times = [0, 0.5, 1];
        const values = [0, 0.05, 0];
        const track = new THREE.NumberKeyframeTrack('.position[y]', times, values);
        const clip = new THREE.AnimationClip('idle', -1, [track]);
        const action = mixer.clipAction(clip);
        action.play();
        playerModel.userData.__mixer = mixer;
        playerModel.userData.update = (dt) => mixer.update(dt);
      } catch (err) {
        console.warn('Failed to create fallback animation for player model', err);
      }
    }
  }

  // Simple update function to be called by the main loop
  function update(dt) {
    // Apply gravity
    if (!playerState.onGround) playerState.velocity.y += -9.8 * dt;
    player.position.addScaledVector(playerState.velocity, dt);
    // keep above ground
    if (player.position.y < 0) player.position.y = 0;
    // Update any model-local mixers created as fallback
    if (playerModel?.userData?.update) {
      try { playerModel.userData.update(dt); } catch (e) {}
    }
  }

  function updateVRInput(vrInput) {
    playerState.vrInput = vrInput;
  }

  function cleanUpPlayer() {
    if (player && player.parent) player.parent.remove(player);
    player = null;
  }

  return { player, update, cleanUpPlayer, updateVRInput };
}

export function resetPlayer() { if (player) player.position.set(0,1.6,0); }

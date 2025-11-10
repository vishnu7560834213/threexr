export function initVR(renderer, scene, playerCapsule) {
  // lightweight VR helper that safely exposes the API used by the scene
  return {
    vrCamera: null,
    cameraGroup: null,
    isPresenting: () => false,
    getSession: () => null,
    controllers: {},
    getControllerInput: () => null
  };
}

export function cleanupVR() {}

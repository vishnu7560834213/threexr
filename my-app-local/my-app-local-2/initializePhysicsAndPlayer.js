import * as THREE from "three";
import { MeshBVH, StaticGeometryGenerator } from "three-mesh-bvh";
import { initializePlayer } from "./playerController.js";

export function initializePhysicsAndPlayer(
  model,
  modelTransformation = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } },
  excludePhysics = [],
  scene,
  camera,
  controls,
  playerModel
) {
  // Copy position & rotation
  const modelPos = new THREE.Vector3(modelTransformation.position.x, modelTransformation.position.y, modelTransformation.position.z);
  model.position.copy(modelPos);
  model.rotation.set(modelTransformation.rotation.x, modelTransformation.rotation.y, modelTransformation.rotation.z);

  // Collect meshes for physics; if none, skip BVH
  const meshes = [];
  model.traverse((c) => { if (c.isMesh) meshes.push(c); });

  let collisionMesh = null;
  try {
    if (meshes.length) {
      const staticGenerator = new StaticGeometryGenerator(meshes);
      staticGenerator.attributes = ["position"];
      const mergedGeometry = staticGenerator.generate();
      mergedGeometry.boundsTree = new MeshBVH(mergedGeometry);
      collisionMesh = new THREE.Mesh(mergedGeometry, new THREE.MeshBasicMaterial({ visible:false }));
      collisionMesh.name = 'collision mesh';
      collisionMesh.position.copy(model.position);
      collisionMesh.rotation.copy(model.rotation);
      scene.add(model);
      scene.add(collisionMesh);
    } else {
      scene.add(model);
    }
  } catch (err) {
    console.warn('BVH generation failed, continuing without collision mesh', err);
    scene.add(model);
  }

  const playerFunction = initializePlayer(scene, camera, controls, collisionMesh, playerModel);

  return {
    playerFunction,
    updatePhysics: (removeObjectNames) => {},
    cleanUpCollider: () => { if (collisionMesh) { scene.remove(collisionMesh); collisionMesh.geometry?.dispose(); } }
  };
}

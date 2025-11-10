import * as THREE from "three";
import { MeshBVH, StaticGeometryGenerator } from "three-mesh-bvh";
import { initializePlayer } from "/playercontroller.js";


export function initializePhysicsAndPlayer(
  model,
  modelTransformation = {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
  },
  excludePhysics = [],
  scene,
  camera,
  controls,
  playerModel
) {
  // Cache model position and rotation
  const modelPos = new THREE.Vector3(
    modelTransformation.position.x,
    modelTransformation.position.y,
    modelTransformation.position.z
  );
  
  model.position.copy(modelPos);
  model.rotation.set(
    modelTransformation.rotation.x,
    modelTransformation.rotation.y,
    modelTransformation.rotation.z
  );

  // Optimize mesh collection
  const includedMeshes = collectPhysicsMeshes(model, excludePhysics);
  
  // Generate collision geometry
  const { collisionMesh, staticGenerator } = generateCollisionMesh(
    includedMeshes,
    model.position,
    model.rotation
  );

  model.collisionMesh = collisionMesh;
  scene.add(model);
  scene.add(collisionMesh);

  const playerFunction = initializePlayer(
    scene,
    camera,
    controls,
    collisionMesh,
    playerModel
  );

  return {
    playerFunction,
    updatePhysics: (removeObjectNames) => 
      updatePhysicsGeometry(model, removeObjectNames, collisionMesh),
    cleanUpCollider: () => 
      cleanupPhysics(model, collisionMesh, scene, playerFunction)
  };
}

// Helper functions to keep code organized
function collectPhysicsMeshes(model, excludePhysics) {
  const meshes = [];
  model.traverse((child) => {
    if (child.isMesh && !isExcluded(child, excludePhysics)) {
      meshes.push(child);
    }
  });
  return meshes;
}

function isExcluded(mesh, excludePhysics) {
  let parent = mesh;
  while (parent) {
    if (excludePhysics.includes(parent.name)) return true;
    parent = parent.parent;
  }
  return false;
}

function generateCollisionMesh(meshes, position, rotation) {
  const staticGenerator = new StaticGeometryGenerator(meshes);
  staticGenerator.attributes = ["position"];
  const mergedGeometry = staticGenerator.generate();
  mergedGeometry.boundsTree = new MeshBVH(mergedGeometry);

  const collisionMesh = new THREE.Mesh(
    mergedGeometry,
    new THREE.MeshBasicMaterial({
      visible: false,
      wireframe: true,
      opacity: 0.6,
      transparent: true
    })
  );

  collisionMesh.name = "collision mesh";
  collisionMesh.position.copy(position);
  collisionMesh.rotation.copy(rotation);

  return { collisionMesh, staticGenerator };
}

// Function to update physics by removing an object
function updatePhysicsGeometry(model, removeObjectNames, collisionMesh) {

  let newMeshes = [];

  // Filter out objects that need to be removed
  model.traverse((child) => {
    if (child.isMesh && !removeObjectNames.includes(child.name)) {
      newMeshes.push(child);
    }
  });

  if (newMeshes.length === 0) {
    console.warn("No meshes left for physics after removal!");
    return;
  }

  // Generate new physics geometry
  let newStaticGenerator = new StaticGeometryGenerator(newMeshes);
  newStaticGenerator.attributes = ["position"];
  let newMergedGeometry = newStaticGenerator.generate();

  // Ensure the bounds tree is properly set up
  newMergedGeometry.boundsTree = new MeshBVH(newMergedGeometry);

  // Dispose of the old geometry safely
  if (collisionMesh.geometry) {
    collisionMesh.geometry.boundsTree = null; // Clear the old bounds tree
    collisionMesh.geometry.dispose();
  }

  // Update the existing collision mesh instead of replacing it
  collisionMesh.geometry = newMergedGeometry;

}

function cleanupPhysics(model, collisionMesh, scene, playerFunction) {
  if (model) {
    scene.remove(model);
    model.traverse((child) => {
      if (child.isMesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((mat) => mat.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  }

  if (collisionMesh) {
    scene.remove(collisionMesh);
    staticGenerator = null;
    mergedGeometry = null;
    if (collisionMesh.geometry) {
      collisionMesh.geometry.dispose();
      collisionMesh.geometry.boundsTree = null;
    }
    if (collisionMesh.material) {
      collisionMesh.material.dispose();
    }
    collisionMesh = null;
  }
  playerFunction.cleanUpPlayer();

  model.collisionMesh = null;
}

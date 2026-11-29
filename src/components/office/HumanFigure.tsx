"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import type { AnimationAction, Bone, Group, Material, Mesh } from "three";
import { AnimationMixer, LoopRepeat, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { clone as cloneSkeleton } from "three/addons/utils/SkeletonUtils.js";

type Pose = "sit" | "walk" | "stand" | "cheer";

const PEOPLE = [
  { url: "/models/people/suit.glb", prefix: "Man" },
  { url: "/models/people/shirt.glb", prefix: "Man" },
  { url: "/models/people/sleeve.glb", prefix: "Man" },
  { url: "/models/people/casual.glb", prefix: "Man" },
  { url: "/models/people/woman-casual.glb", prefix: "Female" },
  { url: "/models/people/woman-alt.glb", prefix: "Female" },
  { url: "/models/people/woman-dress.glb", prefix: "Female" },
] as const;

for (const person of PEOPLE) useGLTF.preload(person.url);

const SKIN = ["#f6e2d0", "#e7b898", "#c68642", "#a56b3c", "#8d5524", "#6b3f28"];
const HAIR = ["#1a120e", "#3b2416", "#6a4324", "#c4a56a", "#4c463f", "#2a120c"];
const SHIRT = ["#1c2433", "#243044", "#2a3144", "#1a2838", "#2c261f", "#1e2c3a"];
const PANTS = ["#141820", "#1a1e28", "#12161c", "#1c222c"];

const up = new Vector3(0, 1, 0);
const spin = new Quaternion();

function hash(id: string) {
  let value = 0;
  for (let i = 0; i < id.length; i += 1) value = (value * 31 + id.charCodeAt(i)) >>> 0;
  return value;
}

function pick(palette: string[], id: string, salt: number) {
  return palette[(hash(id) + salt) % palette.length];
}

function tint(material: Material, id: string) {
  if (!(material instanceof MeshStandardMaterial)) return material;
  const next = material.clone();
  const name = next.name.toLowerCase();
  next.metalness = 0.04;
  next.roughness = 0.62;
  if (name.includes("skin")) next.color.set(pick(SKIN, id, 1));
  else if (name.includes("eyebrow") || name === "hair" || name.startsWith("hair")) next.color.set(pick(HAIR, id, 3));
  else if (name.includes("shirt") || name.includes("jacket") || name.includes("dress")) next.color.set(pick(SHIRT, id, 5));
  else if (name.includes("pant")) next.color.set(pick(PANTS, id, 7));
  else if (name.includes("sock") || name.includes("shoe")) next.color.set("#16181e");
  else if (name.includes("detail")) next.color.set("#d5e9f6");
  return next;
}

export function HumanFigure({ poseRef, personId }: { poseRef: RefObject<Group | null>; personId: string }) {
  const model = PEOPLE[hash(personId) % PEOPLE.length];
  const gltf = useGLTF(model.url);
  const phase = useMemo(() => (hash(personId) % 628) / 100, [personId]);
  const rig = useMemo(() => {
    const scene = cloneSkeleton(gltf.scene) as Group;
    scene.traverse((node) => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false;
      const source = mesh.material;
      mesh.material = Array.isArray(source) ? source.map((item) => tint(item, personId)) : tint(source, personId);
    });
    const headBone = scene.getObjectByName("Head") as Bone | undefined;
    const mixer = new AnimationMixer(scene);
    const actions: Record<string, AnimationAction> = {};
    for (const clip of gltf.animations) {
      const action = mixer.clipAction(clip, scene);
      action.setLoop(LoopRepeat, Infinity);
      actions[clip.name] = action;
    }
    const clips = {
      idle: `${model.prefix}_Idle`,
      walk: `${model.prefix}_Walk`,
      sit: `${model.prefix}_Sitting`,
      cheer: `${model.prefix}_Clapping`,
    };
    const seated = actions[clips.sit];
    if (seated) {
      seated.play();
      seated.time = 3;
    }
    mixer.update(0);
    return { scene, mixer, actions, clips, headBone };
  }, [gltf, model.prefix, personId]);

  const playing = useRef(rig.clips.sit);

  useFrame((_, delta) => {
    const pose = (poseRef.current?.userData.pose as Pose) || "sit";
    const time = (poseRef.current?.userData.time as number) || 0;
    const nextName = pose === "walk" ? rig.clips.walk : pose === "cheer" ? rig.clips.cheer : pose === "stand" ? rig.clips.idle : rig.clips.sit;
    if (playing.current !== nextName && rig.actions[nextName]) {
      const next = rig.actions[nextName];
      const previous = rig.actions[playing.current];
      next.reset().fadeIn(0.18).play();
      if (nextName === rig.clips.sit) next.time = 3;
      previous?.fadeOut(0.18);
      playing.current = nextName;
    }
    rig.mixer.update(delta);
    if (pose !== "walk" && rig.headBone) {
      spin.setFromAxisAngle(up, Math.sin(time * 0.55 + phase) * 0.16);
      rig.headBone.quaternion.multiply(spin);
    }
  });

  return (
    <group rotation={[0, Math.PI, 0]}>
      <primitive object={rig.scene} scale={0.36} />
    </group>
  );
}

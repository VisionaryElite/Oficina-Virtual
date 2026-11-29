"use client";

import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type RefObject } from "react";
import type { Group, InstancedMesh, Mesh } from "three";
import { BoxGeometry, MeshStandardMaterial, Object3D, Vector3 } from "three";
import {
  anchorFor,
  buildFloor,
  buildZones,
  pointAlong3,
  routeWalk,
  shirtColor,
  skinColor,
  type FloorPlan,
  type Seat,
  type V3,
  type ZoneBox,
} from "@/components/office/layout3d";
import type { OfficeAgent, OfficeMapProps, RosterPerson } from "@/components/office/types";
import { isRoomId, moveProgress } from "@/lib/office-layout";

type Pose = "sit" | "walk" | "stand" | "cheer";

const scratch: V3 = { x: 0, y: 0, z: 0 };
const scratchB: V3 = { x: 0, y: 0, z: 0 };

const LED = "#3ec6ff";

export function OfficeMap3D(props: OfficeMapProps) {
  const [preset, setPreset] = useState<"general" | "sala" | "mascota">("general");
  const [quality, setQuality] = useState<"alta" | "baja">("alta");
  const count = Math.max(props.roster.length, props.agents.length, 1);
  const floor = useMemo(() => buildFloor(count), [count]);
  const zones = useMemo(() => buildZones(floor), [floor]);

  return (
    <div className="relative h-[72vh] min-h-[560px] overflow-hidden rounded-[28px] border border-[#3ec6ff]/20 bg-[#05060a] shadow-[0_0_40px_rgba(62,198,255,0.08)]">
      <Canvas
        dpr={quality === "alta" ? [1, 1.5] : [1, 1]}
        camera={{ fov: 42, near: 0.1, far: 220, position: [18, 14, 20] }}
        gl={{ antialias: quality === "alta", powerPreference: "high-performance", toneMappingExposure: 1.05 }}
      >
        <color attach="background" args={["#05060a"]} />
        <ambientLight intensity={0.38} />
        <directionalLight position={[8, 14, 6]} intensity={0.72} color="#d7e7ff" />
        <pointLight position={[0, 4, 0]} intensity={2.2} distance={22} color={LED} />
        <OfficeScene {...props} floor={floor} zones={zones} preset={preset} quality={quality} />
      </Canvas>
      <Hud hud={props.hud} preset={preset} onPreset={setPreset} quality={quality} onQuality={setQuality} />
    </div>
  );
}

function Hud({
  hud,
  preset,
  onPreset,
  quality,
  onQuality,
}: {
  hud: OfficeMapProps["hud"];
  preset: "general" | "sala" | "mascota";
  onPreset: (value: "general" | "sala" | "mascota") => void;
  quality: "alta" | "baja";
  onQuality: (value: "alta" | "baja") => void;
}) {
  const chips = [
    ["En línea", hud.enLinea],
    ["Trabajando", hud.trabajando],
    ["En la sala", hud.enSala],
    ["Ventas hoy", hud.ventasHoy],
    ["Pendientes", hud.pendientes],
  ] as const;
  const glass = "rounded-full border border-[#3ec6ff]/35 bg-black/55 px-3 py-1.5 text-xs text-white backdrop-blur";
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3">
      <div className="pointer-events-none flex flex-wrap items-center gap-2">
        <div className={`${glass} font-medium tracking-wide`}>VISIONARY ELITE · Oficina virtual</div>
        {chips.map(([label, value]) => (
          <div key={label} className={glass}>
            <span className="text-[#3ec6ff]">{value}</span> {label}
          </div>
        ))}
      </div>
      <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => onPreset("general")} className={`${glass} ${preset === "general" ? "bg-[#3ec6ff] text-black" : ""}`}>
          Vista general
        </button>
        <button type="button" onClick={() => onPreset("sala")} className={`${glass} ${preset === "sala" ? "bg-[#3ec6ff] text-black" : ""}`}>
          Acercar sala
        </button>
        <button type="button" onClick={() => onPreset("mascota")} className={`${glass} ${preset === "mascota" ? "bg-[#3ec6ff] text-black" : ""}`}>
          Mascota
        </button>
        <button
          type="button"
          onClick={() => onQuality(quality === "alta" ? "baja" : "alta")}
          className={glass}
        >
          {quality === "alta" ? "Calidad baja" : "Calidad alta"}
        </button>
      </div>
    </div>
  );
}

function OfficeScene({
  rooms,
  roster,
  agents,
  serverNow,
  messenger,
  onRoomClick,
  onSelfArrived,
  floor,
  zones,
  preset,
  quality,
}: OfficeMapProps & { floor: FloorPlan; zones: ZoneBox[]; preset: "general" | "sala" | "mascota"; quality: "alta" | "baja" }) {
  const clock = useRef({ now: Date.now(), offset: 0 });
  useEffect(() => {
    clock.current.offset = new Date(serverNow).getTime() - Date.now();
  }, [serverNow]);
  useFrame(() => {
    clock.current.now = Date.now() + clock.current.offset;
  });

  const roomName = (id: string) => rooms.find((room) => room.id === id)?.name;

  return (
    <>
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minPolarAngle={0.45}
        maxPolarAngle={1.22}
        minDistance={4}
        maxDistance={Math.max(42, floor.halfW + floor.halfD + 24)}
      />
      <CameraRig preset={preset} floor={floor} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[floor.halfW * 2 + 36, floor.halfD * 2 + 36]} />
        <meshStandardMaterial color="#07090e" metalness={0.92} roughness={0.16} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <planeGeometry args={[floor.halfW * 2 - 0.4, floor.halfD * 2 - 0.4]} />
        <meshStandardMaterial color="#0c1018" metalness={0.8} roughness={0.28} />
      </mesh>

      <SalesFloor floor={floor} />
      <VisionarioRobot
        position={mascotSpot(floor)}
        reacting={agents.some((agent) => agent.roomId !== agent.targetRoomId)}
      />
      {zones.map((zone) => (
        <Zone
          key={zone.id}
          zone={zone}
          label={zone.id === "juntas" ? "Sala de juntas" : roomName(zone.id) || zone.id}
          onClick={() => {
            if (zone.clickable && isRoomId(zone.id)) onRoomClick(zone.id);
          }}
        />
      ))}
      <Lounge zones={zones} />
      <Plants floor={floor} />
      <People
        roster={roster}
        agents={agents}
        floor={floor}
        zones={zones}
        rooms={rooms}
        clock={clock}
        onSelfArrived={onSelfArrived}
        showQuietLabels={preset === "sala"}
      />
      {messenger ? <Messenger messenger={messenger} floor={floor} zones={zones} /> : null}
      {quality === "alta" ? (
        <EffectComposer multisampling={0}>
          <Bloom luminanceThreshold={0.9} mipmapBlur intensity={0.42} radius={0.35} />
        </EffectComposer>
      ) : null}
    </>
  );
}

function mascotSpot(floor: FloorPlan): [number, number, number] {
  return [0, 0, Math.min(floor.halfD - 2.2, 4.35)];
}

function CameraRig({ preset, floor }: { preset: "general" | "sala" | "mascota"; floor: FloorPlan }) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls) as { target: { set: (x: number, y: number, z: number) => void }; update: () => void } | null;
  const applied = useRef("");
  const until = useRef(0);
  useFrame(() => {
    if (!controls) return;
    const key = `${preset}:${floor.cols}x${floor.rows}`;
    if (applied.current !== key) {
      applied.current = key;
      until.current = performance.now() + 500;
    }
    if (performance.now() > until.current) return;
    const spot = mascotSpot(floor);
    const position =
      preset === "sala" ? [0.4, 3.4, 2.8] : preset === "mascota" ? [spot[0] + 1.35, 1.7, spot[2] + 2.7] : [floor.halfW * 0.42, 8.6, floor.halfD * 0.62 + 5];
    const target = preset === "sala" ? [0, 0.45, -0.8] : preset === "mascota" ? [spot[0], 1.05, spot[2]] : [0, 0.3, 0];
    controls.target.set(target[0], target[1], target[2]);
    camera.position.set(position[0], position[1], position[2]);
    controls.update();
    camera.position.set(position[0], position[1], position[2]);
  });
  return null;
}

function SalesFloor({ floor }: { floor: FloorPlan }) {
  return (
    <group>
      <Instances seats={floor.seats} y={(seat) => seat.desk.y} args={[1.28, 0.05, 0.68]} color="#1a2230" metalness={0.72} roughness={0.32} />
      <Instances seats={floor.seats} y={() => 0.78} args={[1.3, 0.018, 0.02]} color="#041018" emissive={LED} emissiveIntensity={2.1} offset={() => [0, 0, 0.34]} />
      <Instances seats={floor.seats} y={() => 0.78} args={[1.3, 0.018, 0.02]} color="#041018" emissive={LED} emissiveIntensity={2.1} offset={() => [0, 0, -0.34]} />
      <Instances seats={floor.seats} y={() => 0.78} args={[0.02, 0.018, 0.68]} color="#041018" emissive={LED} emissiveIntensity={2.1} offset={() => [0.64, 0, 0]} />
      <Instances seats={floor.seats} y={() => 0.78} args={[0.02, 0.018, 0.68]} color="#041018" emissive={LED} emissiveIntensity={2.1} offset={() => [-0.64, 0, 0]} />
      <Instances seats={floor.seats} y={() => 0.5} args={[0.42, 0.012, 0.42]} color="#041018" emissive={LED} emissiveIntensity={1.5} at={(seat) => ({ x: seat.chair.x, y: 0.5, z: seat.chair.z })} />
      <Instances seats={floor.seats} y={() => 0.38} args={[0.06, 0.66, 0.06]} color="#0c0e14" metalness={0.7} roughness={0.3} offset={() => [0.55, 0, 0.28]} />
      <Instances seats={floor.seats} y={() => 0.38} args={[0.06, 0.66, 0.06]} color="#0c0e14" metalness={0.7} roughness={0.3} offset={() => [-0.55, 0, 0.28]} />
      <Instances seats={floor.seats} y={() => 0.38} args={[0.06, 0.66, 0.06]} color="#0c0e14" metalness={0.7} roughness={0.3} offset={() => [0.55, 0, -0.28]} />
      <Instances seats={floor.seats} y={() => 0.38} args={[0.06, 0.66, 0.06]} color="#0c0e14" metalness={0.7} roughness={0.3} offset={() => [-0.55, 0, -0.28]} />
      <Instances seats={floor.seats} y={(seat) => seat.monitor.y} args={[0.56, 0.34, 0.04]} color="#07080c" metalness={0.8} roughness={0.2} at={(seat) => seat.monitor} />
      <Instances
        seats={floor.seats}
        y={(seat) => seat.monitor.y}
        args={[0.46, 0.24, 0.015]}
        color="#062033"
        emissive={LED}
        emissiveIntensity={1.15}
        at={(seat) => ({ x: seat.monitor.x, y: seat.monitor.y, z: seat.monitor.z + (seat.yaw === 0 ? -0.02 : 0.02) })}
      />
      <Instances seats={floor.seats} y={() => 0.46} args={[0.4, 0.06, 0.4]} color="#12151c" metalness={0.75} roughness={0.28} at={(seat) => ({ x: seat.chair.x, y: 0.46, z: seat.chair.z })} />
      <Instances
        seats={floor.seats}
        y={() => 0.78}
        args={[0.4, 0.46, 0.05]}
        color="#0e1118"
        metalness={0.7}
        roughness={0.3}
        at={(seat) => ({
          x: seat.chair.x + Math.sin(seat.yaw) * 0.2,
          y: 0.78,
          z: seat.chair.z + Math.cos(seat.yaw) * 0.2,
        })}
      />
    </group>
  );
}

function Instances({
  seats,
  args,
  color,
  y,
  at,
  offset,
  emissive,
  emissiveIntensity = 1.6,
  metalness = 0.72,
  roughness = 0.32,
}: {
  seats: Seat[];
  args: [number, number, number];
  color: string;
  y: (seat: Seat) => number;
  at?: (seat: Seat) => V3;
  offset?: (seat: Seat) => [number, number, number];
  emissive?: string;
  emissiveIntensity?: number;
  metalness?: number;
  roughness?: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => new BoxGeometry(args[0], args[1], args[2]), [args[0], args[1], args[2]]);
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color,
        emissive: emissive ?? "#000000",
        emissiveIntensity: emissive ? emissiveIntensity : 0,
        metalness,
        roughness,
      }),
    [color, emissive, emissiveIntensity, metalness, roughness],
  );
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new Object3D();
    seats.forEach((seat, index) => {
      const base = at ? at(seat) : { x: seat.desk.x, y: y(seat), z: seat.desk.z };
      const extra = offset ? offset(seat) : [0, 0, 0];
      const shifted = new Vector3(extra[0], extra[1], extra[2]).applyAxisAngle(new Vector3(0, 1, 0), seat.yaw);
      dummy.position.set(base.x + shifted.x, base.y + shifted.y, base.z + shifted.z);
      dummy.rotation.set(0, seat.yaw, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [seats, at, offset, y]);
  return (
    <instancedMesh ref={ref} args={[geometry, material, Math.max(seats.length, 1)]} />
  );
}

function Zone({ zone, label, onClick }: { zone: ZoneBox; label: string; onClick: () => void }) {
  return (
    <group position={[zone.x, 0, zone.z]}>
      <mesh
        position={[0, 0.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          if (zone.clickable) document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <planeGeometry args={[zone.w, zone.d]} />
        <meshStandardMaterial color="#070b12" metalness={0.7} roughness={0.35} transparent opacity={0.35} />
      </mesh>
      <GlassBox width={zone.w} depth={zone.d} />
      <Html position={[0, 2.15, 0]} center distanceFactor={14} zIndexRange={[8, 0]}>
        <div className="pointer-events-none rounded-md border border-[#3ec6ff]/80 bg-black/50 px-2 py-1 text-center text-[11px] font-semibold tracking-wide text-[#d8f4ff] shadow-[0_0_12px_rgba(62,198,255,0.55)]">
          {label}
        </div>
      </Html>
    </group>
  );
}

function GlassBox({ width, depth }: { width: number; depth: number }) {
  const h = 2.05;
  const y = 1.05;
  const walls: [number, number, number, number, number, number][] = [
    [0, y, -depth / 2, width, h, 0.04],
    [0, y, depth / 2, width, h, 0.04],
    [-width / 2, y, 0, 0.04, h, depth],
    [width / 2, y, 0, 0.04, h, depth],
  ];
  return (
    <group>
      {walls.map((wall) => (
        <mesh key={wall.join("-")} position={[wall[0], wall[1], wall[2]]}>
          <boxGeometry args={[wall[3], wall[4], wall[5]]} />
          <meshStandardMaterial color="#9fdfff" transparent opacity={0.16} roughness={0.08} metalness={0.05} depthWrite={false} />
        </mesh>
      ))}
      {(
        [
          [0, h, -depth / 2, width, 0.03, 0.03],
          [0, h, depth / 2, width, 0.03, 0.03],
          [-width / 2, h, 0, 0.03, 0.03, depth],
          [width / 2, h, 0, 0.03, 0.03, depth],
          [0, 0.04, -depth / 2, width, 0.02, 0.02],
          [0, 0.04, depth / 2, width, 0.02, 0.02],
        ] as [number, number, number, number, number, number][]
      ).map((edge) => (
        <mesh key={edge.join("-")} position={[edge[0], edge[1], edge[2]]}>
          <boxGeometry args={[edge[3], edge[4], edge[5]]} />
          <meshStandardMaterial color="#041824" emissive={LED} emissiveIntensity={1.7} />
        </mesh>
      ))}
    </group>
  );
}

function Lounge({ zones }: { zones: ZoneBox[] }) {
  const juntas = zones.find((zone) => zone.id === "juntas");
  if (!juntas) return null;
  const spots = [
    [juntas.x + 4.2, juntas.z + 1.2],
    [juntas.x - 4.4, juntas.z - 0.4],
  ];
  return (
    <group>
      {spots.map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.55, 0.55, 0.06, 20]} />
            <meshStandardMaterial color="#10141c" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.48, 0.48, 0.03, 20]} />
            <meshStandardMaterial color="#041018" emissive={LED} emissiveIntensity={2} />
          </mesh>
          {[0, 1, 2, 3].map((index) => {
            const angle = (index / 4) * Math.PI * 2;
            return (
              <mesh key={index} position={[Math.cos(angle) * 0.85, 0.28, Math.sin(angle) * 0.85]}>
                <cylinderGeometry args={[0.12, 0.14, 0.4, 10]} />
                <meshStandardMaterial color="#0c0e14" metalness={0.8} roughness={0.25} />
              </mesh>
            );
          })}
        </group>
      ))}
    </group>
  );
}

function VisionarioRobot({ position, reacting }: { position: [number, number, number]; reacting: boolean }) {
  const group = useRef<Group>(null);
  const arm = useRef<Group>(null);
  const visor = useRef<Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (group.current) {
      group.current.position.y = Math.sin(t * 1.5) * 0.035;
      const yaw = reacting ? Math.sin(t * 0.8) * 0.7 : Math.sin(t * 0.35) * 0.2;
      group.current.rotation.y += (yaw - group.current.rotation.y) * 0.06;
    }
    if (arm.current) {
      arm.current.rotation.z = reacting ? -1.1 + Math.sin(t * 7) * 0.45 : -0.2 + Math.sin(t * 1.3) * 0.06;
    }
    const mat = visor.current?.material;
    if (mat && !Array.isArray(mat) && "emissiveIntensity" in mat) {
      mat.emissiveIntensity = reacting ? 2.4 + Math.sin(t * 8) * 1.1 : 1.6 + Math.sin(t * 2) * 0.25;
    }
  });
  const shell = { color: "#161b24", metalness: 0.62, roughness: 0.38 };
  return (
    <group ref={group} position={position} scale={1.35}>
      <pointLight position={[0.6, 1.8, 1.4]} intensity={6} distance={6} color="#eaf6ff" />
      <pointLight position={[-0.4, 0.6, 0.8]} intensity={2.4} distance={4} color={LED} />
      <mesh position={[-0.14, 0.48, 0]}>
        <capsuleGeometry args={[0.07, 0.42, 4, 8]} />
        <meshStandardMaterial {...shell} />
      </mesh>
      <mesh position={[0.14, 0.48, 0]}>
        <capsuleGeometry args={[0.07, 0.42, 4, 8]} />
        <meshStandardMaterial {...shell} />
      </mesh>
      <mesh position={[-0.14, 0.48, 0.09]}>
        <boxGeometry args={[0.025, 0.46, 0.02]} />
        <meshStandardMaterial color="#041018" emissive={LED} emissiveIntensity={2.6} />
      </mesh>
      <mesh position={[0.14, 0.48, 0.09]}>
        <boxGeometry args={[0.025, 0.46, 0.02]} />
        <meshStandardMaterial color="#041018" emissive={LED} emissiveIntensity={2.6} />
      </mesh>
      <mesh position={[0, 1.05, 0.22]}>
        <boxGeometry args={[0.02, 0.42, 0.02]} />
        <meshStandardMaterial color="#041018" emissive={LED} emissiveIntensity={2.4} />
      </mesh>
      <mesh position={[0, 1.02, 0]}>
        <capsuleGeometry args={[0.2, 0.38, 6, 10]} />
        <meshStandardMaterial {...shell} />
      </mesh>
      <mesh position={[0, 1.08, 0.185]}>
        <boxGeometry args={[0.2, 0.14, 0.012]} />
        <meshStandardMaterial color="#0c1016" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[-0.05, 1.08, 0.2]}>
        <boxGeometry args={[0.012, 0.09, 0.012]} />
        <meshStandardMaterial color="#041018" emissive="#f4fbff" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[-0.03, 1.118, 0.2]}>
        <boxGeometry args={[0.046, 0.012, 0.012]} />
        <meshStandardMaterial color="#041018" emissive="#f4fbff" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[-0.032, 1.08, 0.2]}>
        <boxGeometry args={[0.04, 0.01, 0.012]} />
        <meshStandardMaterial color="#041018" emissive="#f4fbff" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[-0.03, 1.042, 0.2]}>
        <boxGeometry args={[0.046, 0.012, 0.012]} />
        <meshStandardMaterial color="#041018" emissive="#f4fbff" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0.028, 1.09, 0.2]} rotation={[0, 0, 0.42]}>
        <boxGeometry args={[0.012, 0.08, 0.012]} />
        <meshStandardMaterial color="#041018" emissive="#f4fbff" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0.058, 1.09, 0.2]} rotation={[0, 0, -0.42]}>
        <boxGeometry args={[0.012, 0.08, 0.012]} />
        <meshStandardMaterial color="#041018" emissive="#f4fbff" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0, 0.86, 0.19]}>
        <boxGeometry args={[0.22, 0.02, 0.02]} />
        <meshStandardMaterial color="#041018" emissive={LED} emissiveIntensity={2.4} />
      </mesh>
      <group position={[-0.28, 1.05, 0]}>
        <mesh position={[0, -0.22, 0]}>
          <capsuleGeometry args={[0.045, 0.32, 4, 8]} />
          <meshStandardMaterial {...shell} />
        </mesh>
        <mesh position={[0, -0.22, 0.06]}>
          <boxGeometry args={[0.02, 0.3, 0.02]} />
          <meshStandardMaterial color="#041018" emissive={LED} emissiveIntensity={2.4} />
        </mesh>
      </group>
      <group ref={arm} position={[0.28, 1.12, 0]}>
        <mesh position={[0, -0.22, 0]}>
          <capsuleGeometry args={[0.045, 0.32, 4, 8]} />
          <meshStandardMaterial {...shell} />
        </mesh>
        <mesh position={[0, -0.22, 0.06]}>
          <boxGeometry args={[0.02, 0.3, 0.02]} />
          <meshStandardMaterial color="#041018" emissive={LED} emissiveIntensity={2.4} />
        </mesh>
      </group>
      <mesh position={[0, 1.48, 0]}>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshStandardMaterial {...shell} />
      </mesh>
      <mesh ref={visor} position={[0, 1.5, 0.15]}>
        <boxGeometry args={[0.24, 0.07, 0.04]} />
        <meshStandardMaterial color="#062033" emissive={LED} emissiveIntensity={2.6} />
      </mesh>
      <mesh position={[0, 1.42, 0.2]}>
        <boxGeometry args={[0.1, 0.018, 0.02]} />
        <meshStandardMaterial color="#041018" emissive={LED} emissiveIntensity={2.2} />
      </mesh>
      <Html position={[0, 1.9, 0]} center distanceFactor={6} zIndexRange={[12, 0]}>
        <div className="pointer-events-none whitespace-nowrap rounded-md border border-[#3ec6ff]/70 bg-black/55 px-2 py-0.5 text-[11px] font-medium tracking-wide text-[#d8f4ff]">
          Visionario
        </div>
      </Html>
    </group>
  );
}

function Plants({ floor }: { floor: FloorPlan }) {
  const spots: [number, number][] = [
    [-floor.halfW - 1.2, -floor.halfD + 0.4],
    [floor.halfW + 1.2, floor.halfD - 0.6],
    [-floor.halfW + 0.4, floor.halfD + 1.2],
    [floor.halfW - 0.2, -floor.halfD - 1.4],
  ];
  return (
    <group>
      {spots.map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.05, 0.08, 0.7, 8]} />
            <meshStandardMaterial color="#0a0c12" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <sphereGeometry args={[0.12, 12, 12]} />
            <meshStandardMaterial color="#062033" emissive={LED} emissiveIntensity={2.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function People({
  roster,
  agents,
  floor,
  zones,
  rooms,
  clock,
  onSelfArrived,
  showQuietLabels,
}: {
  roster: RosterPerson[];
  agents: OfficeAgent[];
  floor: FloorPlan;
  zones: ZoneBox[];
  rooms: OfficeMapProps["rooms"];
  clock: MutableRefObject<{ now: number; offset: number }>;
  onSelfArrived: (moveStartedAt: string) => void;
  showQuietLabels: boolean;
}) {
  const people = roster.length ? roster : agents.map((agent) => ({ id: agent.id, name: agent.name, role: "agente", departmentId: null }));
  const seated = [...people].sort((a, b) => a.id.localeCompare(b.id));
  return (
    <group>
      {seated.map((person, index) => {
        const live = agents.find((agent) => agent.id === person.id);
        const seat = floor.seats[index % floor.seats.length];
        return (
          <Avatar
            key={person.id}
            person={person}
            live={live}
            seat={seat}
            floor={floor}
            zones={zones}
            rooms={rooms}
            agents={agents}
            clock={clock}
            onSelfArrived={onSelfArrived}
            showLabel={Boolean(live) || showQuietLabels}
          />
        );
      })}
    </group>
  );
}

function Avatar({
  person,
  live,
  seat,
  floor,
  zones,
  rooms,
  agents,
  clock,
  onSelfArrived,
  showLabel,
}: {
  person: RosterPerson;
  live: OfficeAgent | undefined;
  seat: Seat;
  floor: FloorPlan;
  zones: ZoneBox[];
  rooms: OfficeMapProps["rooms"];
  agents: OfficeAgent[];
  clock: MutableRefObject<{ now: number; offset: number }>;
  onSelfArrived: (moveStartedAt: string) => void;
  showLabel: boolean;
}) {
  const ref = useRef<Group>(null);
  const sent = useRef<string | null>(null);
  const roomId = live?.roomId ?? "sala";
  const targetRoomId = live?.targetRoomId ?? "sala";
  const path = useMemo(() => {
    const start = place(roomId, person.id, seat, floor, zones, agents, "room");
    const end = place(targetRoomId, person.id, seat, floor, zones, agents, "target");
    if (!live || roomId === targetRoomId) return [end, end];
    return routeWalk(start, end, floor);
  }, [roomId, targetRoomId, person.id, seat, floor, zones, agents, live]);

  useFrame((state) => {
    const group = ref.current;
    if (!group) return;
    const walking = Boolean(live && live.roomId !== live.targetRoomId && live.moveStartedAt);
    const t = walking ? moveProgress(new Date(live!.moveStartedAt!).getTime(), live!.moveDurationMs, clock.current.now) : 1;
    pointAlong3(path, t, scratch);
    group.position.set(scratch.x, 0, scratch.z);
    if (walking && t < 1) {
      pointAlong3(path, Math.min(1, t + 0.02), scratchB);
      group.rotation.y = Math.atan2(scratchB.x - scratch.x, scratchB.z - scratch.z);
    } else if (!live || (live.roomId === "sala" && live.targetRoomId === "sala")) {
      group.rotation.y = seat.yaw;
    } else {
      group.rotation.y = 0;
    }
    const pose: Pose = walking && t < 1 ? "walk" : live?.celebrating ? "cheer" : !live || targetRoomId === "sala" ? "sit" : "stand";
    group.userData.pose = pose;
    group.userData.time = state.clock.elapsedTime;
    if (live?.isSelf && walking && t >= 1 && live.moveStartedAt && sent.current !== live.moveStartedAt) {
      sent.current = live.moveStartedAt;
      onSelfArrived(live.moveStartedAt);
    }
  });

  const dept = rooms.find((room) => room.id === person.departmentId)?.name;
  const role = person.role === "admin" ? "Dirección" : dept || "Agente";
  const status = !live ? "ausente" : live.celebrating ? "venta" : live.roomId !== live.targetRoomId ? "en camino" : live.roomId === "sala" ? "en la sala" : rooms.find((room) => room.id === live.roomId)?.name || "en sala";

  return (
    <group ref={ref}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[0.28, 0.36, 24]} />
        <meshStandardMaterial color="#062033" emissive={LED} emissiveIntensity={live?.isSelf ? 3 : 1.4} />
      </mesh>
      <LowPoly poseRef={ref} shirt={shirtColor(person.id)} skin={skinColor(person.id)} dim={false} />
      {live?.celebrating ? <CheerBits /> : null}
      {showLabel ? (
        <Html position={[0, 1.55, 0]} center distanceFactor={7} zIndexRange={[12, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-md border border-[#3ec6ff]/70 bg-black/45 px-2 py-0.5 text-[10px] text-white shadow-[0_0_10px_rgba(62,198,255,0.45)] backdrop-blur-sm">
            {person.name.split(" ")[0]} · {role} · {status}
          </div>
        </Html>
      ) : null}
    </group>
  );
}

function place(roomId: string, id: string, seat: Seat, floor: FloorPlan, zones: ZoneBox[], agents: OfficeAgent[], pick: "room" | "target"): V3 {
  if (roomId === "sala") return { ...seat.chair };
  const base = anchorFor(roomId, seat, zones);
  const group = agents
    .filter((agent) => (pick === "room" ? agent.roomId : agent.targetRoomId) === roomId)
    .map((agent) => agent.id)
    .sort();
  const slot = Math.max(0, group.indexOf(id));
  const span = (group.length - 1) * 0.7;
  return { x: base.x + slot * 0.7 - span / 2, y: 0, z: base.z };
}

function LowPoly({ poseRef, shirt, skin, dim }: { poseRef: RefObject<Group | null>; shirt: string; skin: string; dim: boolean }) {
  const leftLeg = useRef<Mesh>(null);
  const rightLeg = useRef<Mesh>(null);
  const leftArm = useRef<Mesh>(null);
  const rightArm = useRef<Mesh>(null);
  const body = useRef<Group>(null);
  useFrame(() => {
    const pose = (poseRef.current?.userData.pose as Pose) || "sit";
    const time = (poseRef.current?.userData.time as number) || 0;
    const sitting = pose === "sit";
    const swing = pose === "walk" ? Math.sin(time * 8) * 0.7 : 0;
    if (body.current) body.current.position.y = sitting ? 0.02 : 0;
    if (leftLeg.current) leftLeg.current.rotation.x = sitting ? -1.35 : swing;
    if (rightLeg.current) rightLeg.current.rotation.x = sitting ? -1.35 : -swing;
    const cheer = pose === "cheer" ? -2.4 : 0.15;
    if (leftArm.current) leftArm.current.rotation.z = pose === "cheer" ? cheer : 0.15 + swing * 0.3;
    if (rightArm.current) rightArm.current.rotation.z = pose === "cheer" ? -cheer : -0.15 - swing * 0.3;
  });
  const opacity = dim ? 0.45 : 1;
  return (
    <group ref={body}>
      <group ref={leftLeg} position={[-0.1, 0.48, 0]}>
        <mesh position={[0, -0.22, 0]}>
          <boxGeometry args={[0.14, 0.42, 0.14]} />
          <meshStandardMaterial color="#141820" metalness={0.6} roughness={0.35} transparent={dim} opacity={opacity} />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.1, 0.48, 0]}>
        <mesh position={[0, -0.22, 0]}>
          <boxGeometry args={[0.14, 0.42, 0.14]} />
          <meshStandardMaterial color="#141820" metalness={0.6} roughness={0.35} transparent={dim} opacity={opacity} />
        </mesh>
      </group>
      <mesh position={[0, 0.72, 0]}>
        <boxGeometry args={[0.38, 0.4, 0.22]} />
        <meshStandardMaterial color="#10141c" metalness={0.55} roughness={0.4} transparent={dim} opacity={opacity} />
      </mesh>
      <mesh position={[0, 0.9, 0.12]}>
        <boxGeometry args={[0.28, 0.035, 0.02]} />
        <meshStandardMaterial color="#062033" emissive={LED} emissiveIntensity={2} />
      </mesh>
      <group ref={leftArm} position={[-0.24, 0.84, 0]}>
        <mesh position={[0, -0.16, 0]}>
          <boxGeometry args={[0.1, 0.32, 0.1]} />
          <meshStandardMaterial color="#12161e" metalness={0.6} roughness={0.35} transparent={dim} opacity={opacity} />
        </mesh>
      </group>
      <group ref={rightArm} position={[0.24, 0.84, 0]}>
        <mesh position={[0, -0.16, 0]}>
          <boxGeometry args={[0.1, 0.32, 0.1]} />
          <meshStandardMaterial color="#12161e" metalness={0.6} roughness={0.35} transparent={dim} opacity={opacity} />
        </mesh>
      </group>
      <mesh position={[0, 1.08, 0]}>
        <sphereGeometry args={[0.16, 10, 10]} />
        <meshStandardMaterial color={skin} roughness={0.55} transparent={dim} opacity={opacity} />
      </mesh>
      <mesh position={[0, 1.16, -0.01]}>
        <sphereGeometry args={[0.12, 8, 8]} />
        <meshStandardMaterial color="#0a0c10" metalness={0.4} roughness={0.45} transparent={dim} opacity={opacity} />
      </mesh>
    </group>
  );
}

function CheerBits() {
  const ref = useRef<Group>(null);
  const bits = useMemo(
    () =>
      Array.from({ length: 14 }, (_, index) => ({
        x: ((index % 7) - 3) * 0.12,
        z: (Math.floor(index / 7) - 0.5) * 0.2,
        color: ["#c6a15b", "#ffffff", "#3c7fd0", "#e07a3d", "#3e9a5b"][index % 5],
      })),
    [],
  );
  useFrame((state) => {
    const group = ref.current;
    if (!group) return;
    const t = (state.clock.elapsedTime % 1.3) / 1.3;
    group.children.forEach((child, index) => {
      child.position.y = 1.1 + t * 1.5;
      child.position.x = bits[index].x * (1 + t);
      child.position.z = bits[index].z;
    });
  });
  return (
    <group ref={ref}>
      {bits.map((bit) => (
        <mesh key={`${bit.x}-${bit.color}`} position={[bit.x, 1.2, bit.z]}>
          <boxGeometry args={[0.08, 0.08, 0.08]} />
          <meshLambertMaterial color={bit.color} />
        </mesh>
      ))}
    </group>
  );
}

function Messenger({
  messenger,
  floor,
  zones,
}: {
  messenger: NonNullable<OfficeMapProps["messenger"]>;
  floor: FloorPlan;
  zones: ZoneBox[];
}) {
  const ref = useRef<Group>(null);
  const path = useMemo(() => {
    const from = anchorFor(messenger.fromRoom, undefined, zones);
    const to = anchorFor(messenger.toRoom, undefined, zones);
    return routeWalk(from, to, floor);
  }, [messenger.fromRoom, messenger.toRoom, floor, zones]);
  useFrame(() => {
    const group = ref.current;
    if (!group) return;
    const t = messenger.holding ? 1 : Math.min(1, Math.max(0, (Date.now() - messenger.startedAt) / messenger.durationMs));
    pointAlong3(path, t, scratch);
    group.position.set(scratch.x, 0, scratch.z);
    pointAlong3(path, Math.min(1, t + 0.04), scratchB);
    group.rotation.y = Math.atan2(scratchB.x - scratch.x, scratchB.z - scratch.z);
    group.userData.pose = t < 1 && !messenger.holding ? "walk" : "stand";
    group.userData.time = performance.now() / 1000;
  });
  return (
    <group ref={ref}>
      <LowPoly poseRef={ref} shirt="#2f6fed" skin="#f0c7a0" dim={false} />
      <Html position={[0, 1.85, 0]} center distanceFactor={9} zIndexRange={[12, 0]}>
        <div className="pointer-events-none rounded-full bg-[#2f6fed] px-2 py-0.5 text-[10px] text-white">Mensajero · en camino</div>
      </Html>
    </group>
  );
}

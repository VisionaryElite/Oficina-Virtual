"use client";

import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type RefObject } from "react";
import type { Group, InstancedMesh, Mesh } from "three";
import { BoxGeometry, MeshLambertMaterial, Object3D, Vector3 } from "three";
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

export function OfficeMap3D(props: OfficeMapProps) {
  const [preset, setPreset] = useState<"general" | "sala">("general");
  const count = Math.max(props.roster.length, props.agents.length, 1);
  const floor = useMemo(() => buildFloor(count), [count]);
  const zones = useMemo(() => buildZones(floor), [floor]);

  return (
    <div className="relative h-[72vh] min-h-[560px] overflow-hidden rounded-[28px] bg-[#1c1e22]">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ fov: 42, near: 0.1, far: 220, position: [18, 14, 20] }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#1c1e22"]} />
        <ambientLight intensity={0.72} />
        <directionalLight position={[12, 18, 8]} intensity={1.15} />
        <directionalLight position={[-8, 6, -4]} intensity={0.25} />
        <OfficeScene {...props} floor={floor} zones={zones} preset={preset} />
      </Canvas>
      <Hud hud={props.hud} preset={preset} onPreset={setPreset} />
    </div>
  );
}

function Hud({
  hud,
  preset,
  onPreset,
}: {
  hud: OfficeMapProps["hud"];
  preset: "general" | "sala";
  onPreset: (value: "general" | "sala") => void;
}) {
  const chips = [
    ["En línea", hud.enLinea],
    ["Trabajando", hud.trabajando],
    ["En la sala", hud.enSala],
    ["Ventas hoy", hud.ventasHoy],
    ["Pendientes", hud.pendientes],
  ] as const;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3">
      <div className="pointer-events-none flex flex-wrap items-center gap-2">
        <div className="rounded-full bg-black/80 px-3 py-1.5 text-xs font-medium tracking-wide text-white">
          VISIONARY ELITE · Oficina virtual
        </div>
        {chips.map(([label, value]) => (
          <div key={label} className="rounded-full bg-black/75 px-3 py-1.5 text-xs text-white">
            <span className="text-[#c6a15b]">{value}</span> {label}
          </div>
        ))}
      </div>
      <div className="pointer-events-auto flex gap-2">
        <button
          type="button"
          onClick={() => onPreset("general")}
          className={`rounded-full px-3 py-1.5 text-xs ${preset === "general" ? "bg-white text-black" : "bg-black/70 text-white"}`}
        >
          Vista general
        </button>
        <button
          type="button"
          onClick={() => onPreset("sala")}
          className={`rounded-full px-3 py-1.5 text-xs ${preset === "sala" ? "bg-white text-black" : "bg-black/70 text-white"}`}
        >
          Acercar sala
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
}: OfficeMapProps & { floor: FloorPlan; zones: ZoneBox[]; preset: "general" | "sala" }) {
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[floor.halfW * 2 + 28, floor.halfD * 2 + 28]} />
        <meshLambertMaterial color="#3a3e46" />
      </mesh>
      <gridHelper args={[Math.ceil(floor.halfW * 2 + 28), 48, "#2b2f36", "#32363e"]} position={[0, 0.02, 0]} />
      <mesh position={[0, 1.7, -floor.halfD - 10]}>
        <boxGeometry args={[floor.halfW * 2 + 28, 3.4, 0.25]} />
        <meshLambertMaterial color="#121418" />
      </mesh>
      <gridHelper
        args={[Math.max(24, floor.halfW * 2), 28, "#2a2e36", "#2a2e36"]}
        position={[0, 1.7, -floor.halfD - 9.8]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      <Html position={[0, 2.6, -floor.halfD - 9.6]} center distanceFactor={18} zIndexRange={[5, 0]}>
        <div className="pointer-events-none text-center text-white">
          <div className="text-sm font-semibold tracking-[0.18em]">VISIONARY ELITE</div>
          <div className="text-[11px] text-neutral-300">Oficina virtual</div>
        </div>
      </Html>

      <SalesFloor floor={floor} />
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[floor.halfW * 2 - 1, floor.halfD * 2 - 1]} />
        <meshLambertMaterial color="#4b515b" />
      </mesh>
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
    </>
  );
}

function CameraRig({ preset, floor }: { preset: "general" | "sala"; floor: FloorPlan }) {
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
    const general = preset === "general";
    const position = general
      ? [floor.halfW * 0.42, 8.6, floor.halfD * 0.62 + 5]
      : [0.4, 3.4, 2.8];
    const target = general ? [0, 0.3, 0] : [0, 0.45, -0.8];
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
      <Instances seats={floor.seats} y={(seat) => seat.desk.y} args={[1.28, 0.07, 0.68]} color="#e7c79a" />
      <Instances seats={floor.seats} y={() => 0.4} args={[0.08, 0.7, 0.08]} color="#f4f1ea" offset={() => [0.55, 0, 0.28]} />
      <Instances seats={floor.seats} y={() => 0.4} args={[0.08, 0.7, 0.08]} color="#f4f1ea" offset={() => [-0.55, 0, 0.28]} />
      <Instances seats={floor.seats} y={() => 0.4} args={[0.08, 0.7, 0.08]} color="#f4f1ea" offset={() => [0.55, 0, -0.28]} />
      <Instances seats={floor.seats} y={() => 0.4} args={[0.08, 0.7, 0.08]} color="#f4f1ea" offset={() => [-0.55, 0, -0.28]} />
      <Instances
        seats={floor.seats}
        y={(seat) => seat.monitor.y}
        args={[0.52, 0.32, 0.05]}
        color="#1b1d22"
        at={(seat) => seat.monitor}
      />
      <Instances
        seats={floor.seats}
        y={(seat) => seat.monitor.y}
        args={[0.44, 0.24, 0.02]}
        color="#9fd0c8"
        at={(seat) => ({ x: seat.monitor.x, y: seat.monitor.y, z: seat.monitor.z + (seat.yaw === 0 ? -0.02 : 0.02) })}
      />
      <Instances seats={floor.seats} y={() => 0.46} args={[0.42, 0.08, 0.42]} color="#e7e9ee" at={(seat) => ({ x: seat.chair.x, y: 0.46, z: seat.chair.z })} />
      <Instances
        seats={floor.seats}
        y={() => 0.78}
        args={[0.42, 0.42, 0.06]}
        color="#d5d8df"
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
}: {
  seats: Seat[];
  args: [number, number, number];
  color: string;
  y: (seat: Seat) => number;
  at?: (seat: Seat) => V3;
  offset?: (seat: Seat) => [number, number, number];
}) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => new BoxGeometry(args[0], args[1], args[2]), [args[0], args[1], args[2]]);
  const material = useMemo(() => new MeshLambertMaterial({ color }), [color]);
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
        <meshLambertMaterial color={zone.id === "juntas" ? "#c4a574" : "#454a53"} />
      </mesh>
      {zone.id === "juntas" ? <GlassRoom /> : null}
      {zone.id !== "juntas" ? (
        <mesh position={[0, 0.7, -zone.d / 2 + 0.15]}>
          <boxGeometry args={[zone.w * 0.72, 1.15, 0.12]} />
          <meshLambertMaterial color="#1a1d22" />
        </mesh>
      ) : null}
      <Html position={[0, zone.id === "juntas" ? 2.35 : 1.55, zone.id === "juntas" ? 0 : -zone.d / 2 + 0.28]} center distanceFactor={14} zIndexRange={[8, 0]}>
        <div className="pointer-events-none rounded-md bg-black px-2 py-1 text-center text-[11px] font-semibold text-white">
          {label}
        </div>
      </Html>
    </group>
  );
}

function GlassRoom() {
  return (
    <group>
      {[[0, 1.15, -2.05, 6, 2.1, 0.05], [0, 1.15, 2.05, 6, 2.1, 0.05], [-3, 1.15, 0, 0.05, 2.1, 4], [3, 1.15, 0, 0.05, 2.1, 4]].map(
        (wall) => (
          <mesh key={wall.join("-")} position={[wall[0], wall[1], wall[2]]}>
            <boxGeometry args={[wall[3], wall[4], wall[5]]} />
            <meshLambertMaterial color="#d5e7f2" transparent opacity={0.28} />
          </mesh>
        ),
      )}
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.7, 0.7, 0.08, 16]} />
        <meshLambertMaterial color="#f3efe6" />
      </mesh>
      <mesh position={[1.5, 1.1, -1.5]}>
        <boxGeometry args={[1.3, 0.9, 0.05]} />
        <meshLambertMaterial color="#f7f7f5" />
      </mesh>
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
            <cylinderGeometry args={[0.55, 0.55, 0.08, 18]} />
            <meshLambertMaterial color="#d8c3a0" />
          </mesh>
          {[0, 1, 2, 3].map((index) => {
            const angle = (index / 4) * Math.PI * 2;
            return (
              <mesh key={index} position={[Math.cos(angle) * 0.85, 0.28, Math.sin(angle) * 0.85]}>
                <cylinderGeometry args={[0.16, 0.16, 0.42, 10]} />
                <meshLambertMaterial color="#eceff3" />
              </mesh>
            );
          })}
        </group>
      ))}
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
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.18, 0.22, 0.5, 8]} />
            <meshLambertMaterial color="#6b4b32" />
          </mesh>
          <mesh position={[0, 0.85, 0]}>
            <sphereGeometry args={[0.38, 8, 8]} />
            <meshLambertMaterial color="#3e7d49" />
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
      {live?.isSelf ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
          <ringGeometry args={[0.34, 0.42, 24]} />
          <meshBasicMaterial color="#c6a15b" />
        </mesh>
      ) : null}
      <LowPoly poseRef={ref} shirt={shirtColor(person.id)} skin={skinColor(person.id)} dim={false} />
      {live?.celebrating ? <CheerBits /> : null}
      {showLabel ? (
        <Html position={[0, 1.55, 0]} center distanceFactor={7} zIndexRange={[12, 0]}>
          <div
            className={`pointer-events-none whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] ${live?.isSelf ? "bg-[#c6a15b] text-black" : "bg-black/80 text-white"}`}
          >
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
          <meshLambertMaterial color="#2c3038" transparent={dim} opacity={opacity} />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.1, 0.48, 0]}>
        <mesh position={[0, -0.22, 0]}>
          <boxGeometry args={[0.14, 0.42, 0.14]} />
          <meshLambertMaterial color="#2c3038" transparent={dim} opacity={opacity} />
        </mesh>
      </group>
      <mesh position={[0, 0.72, 0]}>
        <boxGeometry args={[0.38, 0.4, 0.22]} />
        <meshLambertMaterial color={shirt} transparent={dim} opacity={opacity} />
      </mesh>
      <group ref={leftArm} position={[-0.24, 0.84, 0]}>
        <mesh position={[0, -0.16, 0]}>
          <boxGeometry args={[0.1, 0.32, 0.1]} />
          <meshLambertMaterial color={shirt} transparent={dim} opacity={opacity} />
        </mesh>
      </group>
      <group ref={rightArm} position={[0.24, 0.84, 0]}>
        <mesh position={[0, -0.16, 0]}>
          <boxGeometry args={[0.1, 0.32, 0.1]} />
          <meshLambertMaterial color={shirt} transparent={dim} opacity={opacity} />
        </mesh>
      </group>
      <mesh position={[0, 1.08, 0]}>
        <sphereGeometry args={[0.16, 10, 10]} />
        <meshLambertMaterial color={skin} transparent={dim} opacity={opacity} />
      </mesh>
      <mesh position={[0, 1.16, -0.01]}>
        <sphereGeometry args={[0.12, 8, 8]} />
        <meshLambertMaterial color="#241e1a" transparent={dim} opacity={opacity} />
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

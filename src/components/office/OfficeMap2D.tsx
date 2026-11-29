"use client";

import { useEffect, useRef, useState } from "react";
import type { OfficeAgent, OfficeMapProps } from "@/components/office/types";
import {
  GEOMETRY,
  MAP_H,
  MAP_W,
  SALA_SLOTS,
  buildRoute,
  isRoomId,
  moveProgress,
  pointAlong,
  standPosition,
  type Point,
  type RoomId,
} from "@/lib/office-layout";

function progressOf(agent: OfficeAgent, now: number) {
  if (!isRoomId(agent.roomId) || !isRoomId(agent.targetRoomId)) return 1;
  if (agent.roomId === agent.targetRoomId || !agent.moveStartedAt) return 1;
  return moveProgress(new Date(agent.moveStartedAt).getTime(), agent.moveDurationMs, now);
}

function Stick({
  walking,
  blue,
  dim,
  celebrate,
}: {
  walking?: boolean;
  blue?: boolean;
  dim?: boolean;
  celebrate?: boolean;
}) {
  const color = blue ? "#2f6fed" : dim ? "#6d6d6d" : "#ffffff";
  return (
    <g>
      {celebrate ? (
        <circle r="15" fill="none" stroke="#c6a15b" strokeWidth="1.4">
          <animate attributeName="r" values="11;18;11" dur="0.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.9;0.15;0.9" dur="0.8s" repeatCount="indefinite" />
        </circle>
      ) : null}
      <circle cx="0" cy="0" r="6.2" fill={color} />
      <path d="M0 7 V17" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <path d="M0 17 L-6 28" stroke={color} strokeWidth="2" strokeLinecap="round">
        {walking ? (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="-24 0 17;24 0 17;-24 0 17"
            dur="0.42s"
            repeatCount="indefinite"
          />
        ) : null}
      </path>
      <path d="M0 17 L6 28" stroke={color} strokeWidth="2" strokeLinecap="round">
        {walking ? (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="24 0 17;-24 0 17;24 0 17"
            dur="0.42s"
            repeatCount="indefinite"
          />
        ) : null}
      </path>
    </g>
  );
}

function NameTag({ name, place }: { name: string; place: "above" | "side" }) {
  const label = name.split(" ")[0] ?? name;
  const width = Math.max(34, label.length * 5.8 + 12);
  if (place === "side") {
    return (
      <g transform="translate(14, 10)">
        <rect x={0} y={-8} width={width} height={16} rx={8} fill="#ffffff" />
        <text x={width / 2} textAnchor="middle" y="3.5" fontSize="9" fontWeight="600" fill="#141414">
          {label}
        </text>
      </g>
    );
  }
  return (
    <g transform="translate(0, -22)">
      <rect x={-width / 2} y={-8} width={width} height={16} rx={8} fill="#ffffff" />
      <text textAnchor="middle" y="3.5" fontSize="9" fontWeight="600" fill="#141414">
        {label}
      </text>
    </g>
  );
}

function agentPoint(agent: OfficeAgent, agents: OfficeAgent[], now: number): Point | null {
  if (!isRoomId(agent.roomId) || !isRoomId(agent.targetRoomId)) return null;
  const t = progressOf(agent, now);
  const originIds = agents
    .filter((item) => item.roomId === agent.roomId)
    .map((item) => item.id)
    .sort();
  const destIds = agents
    .filter((item) => item.targetRoomId === agent.targetRoomId)
    .map((item) => item.id)
    .sort();
  const from = standPosition(agent.roomId, Math.max(0, originIds.indexOf(agent.id)), Math.max(originIds.length, 1));
  const to = standPosition(
    agent.targetRoomId,
    Math.max(0, destIds.indexOf(agent.id)),
    Math.max(destIds.length, 1),
  );
  if (t >= 1) return to;
  return pointAlong(buildRoute(agent.roomId, agent.targetRoomId, from, to), t);
}

export function OfficeMap2D({
  rooms,
  agents,
  serverNow,
  messenger,
  onRoomClick,
  onSelfArrived,
}: OfficeMapProps) {
  const offsetRef = useRef(0);
  const [tick, setTick] = useState(0);
  const arrivedRef = useRef<string | null>(null);

  useEffect(() => {
    offsetRef.current = new Date(serverNow).getTime() - Date.now();
  }, [serverNow]);

  useEffect(() => {
    let frame = 0;
    const loop = () => {
      setTick((value) => value + 1);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  const now = Date.now() + offsetRef.current;
  void tick;

  useEffect(() => {
    const me = agents.find((agent) => agent.isSelf);
    if (!me?.moveStartedAt || me.roomId === me.targetRoomId) return;
    if (progressOf(me, Date.now() + offsetRef.current) < 1) return;
    if (arrivedRef.current === me.moveStartedAt) return;
    arrivedRef.current = me.moveStartedAt;
    onSelfArrived(me.moveStartedAt);
  }, [tick, agents, onSelfArrived]);

  const roomCopy = (id: string) => {
    const remote = rooms.find((room) => room.id === id);
    const geo = GEOMETRY[id as RoomId | "elite"];
    return {
      name: remote?.name || geo?.name || id,
      subtitle: remote?.subtitle || geo?.subtitle || "",
      staffName: remote?.staffName?.trim() || "Por asignar",
    };
  };

  let trail: Point[] | null = null;
  let messengerPoint: Point | null = null;
  if (messenger && isRoomId(messenger.fromRoom) && isRoomId(messenger.toRoom)) {
    const from = standPosition(messenger.fromRoom, 0, 1);
    const to = standPosition(messenger.toRoom, 0, 1);
    const route = buildRoute(messenger.fromRoom, messenger.toRoom, from, to);
    trail = route;
    if (messenger.holding || messenger.fromRoom === messenger.toRoom) {
      messengerPoint = { x: to.x + 16, y: to.y };
    } else {
      const t = Math.min(1, Math.max(0, (Date.now() - messenger.startedAt) / messenger.durationMs));
      messengerPoint = pointAlong(route, t);
    }
  }

  const self = agents.find((agent) => agent.isSelf);
  let selfTrail: Point[] | null = null;
  if (
    self &&
    isRoomId(self.roomId) &&
    isRoomId(self.targetRoomId) &&
    self.roomId !== self.targetRoomId &&
    progressOf(self, now) < 1
  ) {
    const originIds = agents.filter((item) => item.roomId === self.roomId).map((item) => item.id).sort();
    const destIds = agents.filter((item) => item.targetRoomId === self.targetRoomId).map((item) => item.id).sort();
    selfTrail = buildRoute(
      self.roomId,
      self.targetRoomId,
      standPosition(self.roomId, Math.max(0, originIds.indexOf(self.id)), Math.max(originIds.length, 1)),
      standPosition(self.targetRoomId, Math.max(0, destIds.indexOf(self.id)), Math.max(destIds.length, 1)),
    );
  }

  const salaTargets = agents.filter((agent) => agent.targetRoomId === "sala").map((agent) => agent.id).sort();
  const occupiedSlots = new Set(
    agents
      .filter((agent) => agent.targetRoomId === "sala" && progressOf(agent, now) >= 0.98)
      .map((agent) => salaTargets.indexOf(agent.id) % SALA_SLOTS.length),
  );

  return (
    <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="img" aria-label="Mapa de la oficina virtual" className="h-auto w-full">
      <rect width={MAP_W} height={MAP_H} rx="28" fill="#f3f4f6" />
      {trail ? <Route points={trail} /> : null}
      {selfTrail ? <Route points={selfTrail} /> : null}
      {(Object.keys(GEOMETRY) as (RoomId | "elite")[]).map((id) => {
        const geo = GEOMETRY[id];
        const copy = roomCopy(id);
        const interactive = geo.walkable;
        const title =
          id === "elite"
            ? "Visionary Elite"
            : `${copy.name}. ${copy.subtitle}. Responsable: ${copy.staffName}`;
        return (
          <g
            key={id}
            className={interactive ? "room-hotspot" : undefined}
            role={interactive ? "button" : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={interactive ? `Ir a ${copy.name}` : undefined}
            onClick={() => interactive && onRoomClick(id)}
            onKeyDown={(event) => {
              if (!interactive) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onRoomClick(id);
              }
            }}
          >
            <title>{title}</title>
            <rect className="card" x={geo.x} y={geo.y} width={geo.w} height={geo.h} rx="18" fill="#121212" />
            {id === "elite" || id === "sala" ? (
              <>
                <text
                  x={geo.x + geo.w / 2}
                  y={geo.y + (id === "elite" ? 34 : 40)}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={id === "elite" ? 15 : 16}
                  fontWeight="650"
                  letterSpacing={id === "elite" ? 2.2 : 0}
                >
                  {copy.name}
                </text>
                {id === "elite" ? (
                  <text x={geo.x + geo.w / 2} y={geo.y + 54} textAnchor="middle" fill="#cfcfcf" fontSize="12">
                    {copy.subtitle}
                  </text>
                ) : null}
              </>
            ) : (
              <>
                <text x={geo.x + 16} y={geo.y + 28} fill="#ffffff" fontSize="14" fontWeight="650">
                  {copy.name}
                </text>
                <text x={geo.x + 16} y={geo.y + 46} fill="#c8c8c8" fontSize="11">
                  {copy.subtitle}
                </text>
              </>
            )}
          </g>
        );
      })}

      {SALA_SLOTS.map((slot, index) => {
        if (occupiedSlots.has(index)) return null;
        const sala = GEOMETRY.sala;
        return (
          <g key={slot.x + "-" + slot.y} transform={`translate(${sala.x + slot.x} ${sala.y + slot.y})`}>
            <Stick />
          </g>
        );
      })}

      {(Object.keys(GEOMETRY) as (RoomId | "elite")[])
        .filter((id) => id !== "elite" && id !== "sala")
        .map((id) => {
          const geo = GEOMETRY[id];
          const someone = agents.some((agent) => agent.targetRoomId === id && progressOf(agent, now) >= 0.98);
          if (someone) return null;
          return (
            <g key={`fig-${id}`} transform={`translate(${geo.x + geo.w / 2} ${geo.y + geo.h - 32})`}>
              <Stick />
            </g>
          );
        })}

      {agents.map((agent) => {
        const point = agentPoint(agent, agents, now);
        if (!point) return null;
        const walking = progressOf(agent, now) < 1 && agent.roomId !== agent.targetRoomId;
        return (
          <g key={agent.id} transform={`translate(${point.x} ${point.y})`}>
            <title>{agent.name}</title>
            {agent.isSelf ? <circle r="11" fill="none" stroke="#c6a15b" strokeWidth="1.6" /> : null}
            <Stick walking={walking} celebrate={agent.celebrating && !walking} />
            <NameTag name={agent.name} place={agent.targetRoomId === "sala" ? "above" : "side"} />
          </g>
        );
      })}

      {messengerPoint ? (
        <g transform={`translate(${messengerPoint.x} ${messengerPoint.y})`}>
          <title>Mensajero VE</title>
          <Stick walking={!messenger?.holding} blue />
          <NameTag name="Mensajero" place={messenger?.toRoom === "sala" ? "above" : "side"} />
        </g>
      ) : null}
    </svg>
  );
}

function Route({ points }: { points: Point[] }) {
  if (points.length < 2) return null;
  const d = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  return (
    <path
      d={d}
      fill="none"
      stroke="#4c8dff"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeDasharray="0.8 9"
    />
  );
}

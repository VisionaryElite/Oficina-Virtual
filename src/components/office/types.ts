export type OfficeRoom = {
  id: string;
  name: string;
  subtitle: string;
  staffName: string;
};

export type OfficeAgent = {
  id: string;
  name: string;
  roomId: string;
  targetRoomId: string;
  moveStartedAt: string | null;
  moveDurationMs: number;
  isSelf: boolean;
  celebrating: boolean;
};

export type OfficeBanner = {
  id: string;
  title: string;
  message: string;
  kind: string;
  createdAt: string;
};

export type OfficeState = {
  serverNow: string;
  rooms: OfficeRoom[];
  agents: OfficeAgent[];
  banner: OfficeBanner | null;
};

export type Messenger = {
  fromRoom: string;
  toRoom: string;
  startedAt: number;
  durationMs: number;
  holding: boolean;
};

export type OfficeMapProps = {
  rooms: OfficeRoom[];
  agents: OfficeAgent[];
  serverNow: string;
  messenger: Messenger | null;
  celebrationKey: number;
  onRoomClick: (roomId: string) => void;
  onSelfArrived: (moveStartedAt: string) => void;
};

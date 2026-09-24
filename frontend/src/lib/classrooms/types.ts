export type ClassroomQr = {
  token: string;
  scanUrl: string;
  createdAt: string | null;
};

export type SectionSummary = {
  id: string;
  programCode: string;
  yearLabel: string;
  name: string;
};

export type SectionAssignment = {
  id: string;
  sectionId: string;
  programCode: string;
  yearLabel: string;
  sectionName: string;
  effectiveFrom: string;
  effectiveTo: string | null;
};

export type CrAssignment = {
  userId: string;
  displayName: string;
  email: string;
};

export type ClassroomAsset = {
  id: string;
  assetType: string;
  identifier: string;
  status: string;
};

export type ClassroomDetail = {
  id: string;
  code: string;
  label: string;
  building: string | null;
  floor: string | null;
  active: boolean;
  qr: ClassroomQr | null;
  sectionAssignments: SectionAssignment[];
  classRepresentatives: CrAssignment[];
  assets: ClassroomAsset[];
};

export type QrClassroom = {
  id: string;
  code: string;
  label: string;
  building: string | null;
  floor: string | null;
};

export type UserSummary = {
  id: string;
  displayName: string;
  email: string;
  role: string;
  status: string;
};

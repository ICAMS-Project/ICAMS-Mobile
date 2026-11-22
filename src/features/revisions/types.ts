export type RevisionStatus = 'pending' | 'approved' | 'rejected' | 'completed' | string;

export interface RequestRevision {
  id: string;
  meetingRecordId?: string;
  meetingMinuteId?: string;
  meetingRecord?: {
    id: string;
    title: string;
  };
  requesterId?: string;
  requester?: {
    id: string;
    fullName?: string;
    email?: string;
  };
  managerId?: string;
  manager?: {
    id: string;
    fullName?: string;
    email?: string;
  };
  secretaryId?: string;
  secretary?: {
    id: string;
    fullName?: string;
    email?: string;
  };
  title?: string;
  content: string;
  reason?: string;
  status: RevisionStatus;
  reviewNote?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateRevisionPayload {
  meetingRecordId?: string;
  meetingMinuteId?: string;
  content: string;
  managerId?: string;
  secretaryId?: string;
  status?: 'pending' | string;
}

export interface UpdateRevisionPayload {
  content?: string;
  status?: RevisionStatus;
  reviewNote?: string;
}

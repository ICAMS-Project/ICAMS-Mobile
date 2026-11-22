export interface MeetingRecordUser {
  id?: string;
  userId: string;
  meetingRecordId?: string;
  meetingRole: 'Manager' | 'Secretary' | 'Participant' | string;
  joinedAt?: string;
  user?: {
    id?: string;
    email: string;
    fullName?: string;
    profilePicture?: string;
    avatar?: string;
  };
  fullName?: string;
  email?: string;
}

export interface AudioUpload {
  id: string;
  fileName?: string;
  originalName?: string;
  url?: string;
  downloadUrl?: string;
  fileUrl?: string;
  durationSeconds?: number;
  processingStatus?: 'pending' | 'processing' | 'completed' | 'failed' | string;
  uploadedAt?: string;
  storageObject?: {
    id: string;
    originalFileName?: string;
    fileSize?: number;
    mimeType?: string;
    url?: string;
  };
  createdAt?: string;
}

export interface AudioSegment {
  id: string | number;
  audioUploadId?: string;
  person?: string;
  speaker?: string;
  speakerName?: string;
  speakerId?: string;
  identifiedUser?: {
    id: string;
    fullName?: string;
    email?: string;
  };
  startTime?: number;
  endTime?: number;
  duration?: number;
  confidenceScore?: number;
  confidence?: number;
  segmentStorageObject?: {
    url?: string;
  };
  audioUrl?: string;
}

export interface TranscriptItem {
  id: string | number;
  audioSegmentId?: string | number;
  speaker?: string;
  person?: string;
  speakerName?: string;
  user?: {
    id: string;
    fullName?: string;
    email?: string;
  };
  transcriptText?: string;
  content?: string;
  text?: string;
  startTime?: number;
  endTime?: number;
  createdAt?: string;
}

export interface MeetingActionItem {
  id: string | number;
  description: string;
  personResponsible?: string;
  deadline?: string;
  status?: 'pending' | 'completed' | string;
}

export interface MeetingMinute {
  id: string | number;
  meetingRecordId?: string;
  audioUploadId?: string;
  title?: string;
  participants?: string;
  summary?: string;
  keyDecisions?: string;
  conclusions?: string;
  content?: string;
  keyPoints?: string[];
  actionItems?: Array<MeetingActionItem | string>;
  status?: 'completed' | 'draft' | string;
  generatedAt?: string;
  createdAt?: string;
}

export interface MeetingRecord {
  id: string;
  title: string;
  description?: string;
  workspaceId?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  location?: string;
  meetingLink?: string;
  durationMinutes?: number;
  meetingType?: 'online' | 'offline' | string;
  status?: 'active' | 'inactive' | 'completed' | string;
  creatorId?: string;
  creator?: {
    id: string;
    fullName?: string;
    email?: string;
  };
  downloadUrl?: string;
  url?: string;
  fileUrl?: string;
  audioUploadId?: string;
  audioUpload?: AudioUpload;
  audioUploads?: AudioUpload[];
  meetingUsers?: MeetingRecordUser[];
  myRole?: string;
  meetingRole?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateMeetingPayload {
  title: string;
  description?: string;
  scheduledStart: string;
  scheduledEnd?: string;
  location?: string;
  meetingLink?: string;
  workspaceId: string;
}

export interface UpdateMeetingPayload {
  title?: string;
  description?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  location?: string;
  meetingLink?: string;
  status?: 'active' | 'inactive' | string;
}

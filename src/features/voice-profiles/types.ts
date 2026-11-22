export interface VoiceProfile {
  id: string;
  userId?: string;
  name?: string;
  storageObjectId?: string;
  storageObject?: {
    id?: string;
    bucketName?: string;
    objectKey?: string;
    originalFileName?: string;
    fileType?: string;
    fileSize?: number;
    createdAt?: string;
  };
  durationSeconds?: number;
  sampleStatus?: string; // 'processed' | 'ready' | 'completed' | 'processing' | 'failed'
  isDefault?: boolean;
  url?: string;
  downloadUrl?: string;
  audioUrl?: string;
  createdAt?: string;
}

export type VoiceUploadStage =
  | 'start'
  | 'received'
  | 'converting_init'
  | 'converting'
  | 'converting_done'
  | 'probing'
  | 'converted'
  | 'storage_init'
  | 'storage_check'
  | 'storage_uploading'
  | 'storage_url'
  | 'database_saving'
  | 'profile_saving'
  | 'ai_dispatch'
  | 'ai_processing'
  | 'ai_background'
  | 'completed'
  | 'error'
  | string;

export interface VoiceUploadEvent {
  event: 'start' | 'progress' | 'complete' | 'error' | string;
  stage: VoiceUploadStage;
  percent: number;
  message: string;
  data?: any;
  timestamp: string;
}

export interface VoiceUploadLogItem {
  id: string;
  stage: string;
  percent: number;
  message: string;
  timestamp: string;
}

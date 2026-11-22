export interface AppNotification {
  id: string;
  title: string;
  message?: string;
  content?: string;
  type?: string;
  isRead: boolean;
  meetingRecordId?: string;
  referenceId?: string;
  referenceType?: string;
  createdAt?: string;
}

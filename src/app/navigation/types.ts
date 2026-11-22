import { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  Otp: { email: string };
};

export type CustomerTabParamList = {
  WorkspacesTab: undefined;
  VoiceProfilesTab: undefined;
  TicketsTab: undefined;
  NotificationsTab: undefined;
  ProfileTab: undefined;
};

export type AppStackParamList = {
  MainTabs: NavigatorScreenParams<CustomerTabParamList> | undefined;
  WorkspaceDetail: { workspaceId: string; workspaceName?: string };
  MeetingList: { workspaceId: string; workspaceName?: string };
  MeetingDetail: { meetingId: string; workspaceId?: string; meetingTitle?: string };
  VoiceRecord: undefined;
  RevisionList: { meetingRecordId?: string; meetingTitle?: string } | undefined;
  ChangePassword: undefined;
};

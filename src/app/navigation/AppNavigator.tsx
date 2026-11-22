import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppStackParamList } from './types';
import { MainTabNavigator } from './MainTabNavigator';
import { WorkspaceDetailScreen } from '@/features/workspaces/screens/WorkspaceDetailScreen';
import { MeetingListScreen } from '@/features/meeting-records/screens/MeetingListScreen';
import { MeetingDetailScreen } from '@/features/meeting-records/screens/MeetingDetailScreen';
import { VoiceRecordScreen } from '@/features/voice-profiles/screens/VoiceRecordScreen';
import { RevisionListScreen } from '@/features/revisions/screens/RevisionListScreen';
import { ChangePasswordScreen } from '@/features/profile/screens/ChangePasswordScreen';

const Stack = createNativeStackNavigator<AppStackParamList>();

export const AppNavigator: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="MainTabs" component={MainTabNavigator} />
      <Stack.Screen name="WorkspaceDetail" component={WorkspaceDetailScreen} />
      <Stack.Screen name="MeetingList" component={MeetingListScreen} />
      <Stack.Screen name="MeetingDetail" component={MeetingDetailScreen} />
      <Stack.Screen name="VoiceRecord" component={VoiceRecordScreen} />
      <Stack.Screen name="RevisionList" component={RevisionListScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
    </Stack.Navigator>
  );
};

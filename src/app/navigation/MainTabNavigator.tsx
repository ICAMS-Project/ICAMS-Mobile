import React, { useState, useCallback } from 'react';
import { View, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { CustomerTabParamList } from './types';
import { WorkspaceListScreen } from '@/features/workspaces/screens/WorkspaceListScreen';
import { VoiceProfileListScreen } from '@/features/voice-profiles/screens/VoiceProfileListScreen';
import { TicketListScreen } from '@/features/tickets/screens/TicketListScreen';
import { NotificationListScreen } from '@/features/notifications/screens/NotificationListScreen';
import { ProfileScreen } from '@/features/profile/screens/ProfileScreen';
import { notificationService } from '@/features/notifications/services/notificationService';
import { colors } from '@/shared/theme/colors';

const Tab = createBottomTabNavigator<CustomerTabParamList>();

export const MainTabNavigator: React.FC = () => {
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const loadUnreadCount = async () => {
    const count = await notificationService.getUnreadCount();
    setUnreadCount(count);
  };

  useFocusEffect(
    useCallback(() => {
      loadUnreadCount();
    }, [])
  );

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: '#475569',
        tabBarStyle: {
          backgroundColor: colors.popover,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarIcon: ({ focused, color }) => {
          const iconSize = 23;

          if (route.name === 'WorkspacesTab') {
            return (
              <Ionicons
                name={focused ? 'grid' : 'grid-outline'}
                size={iconSize}
                color={color}
              />
            );
          }

          if (route.name === 'VoiceProfilesTab') {
            return <MaterialIcons name="graphic-eq" size={25} color={color} />;
          }

          if (route.name === 'TicketsTab') {
            return (
              <Ionicons
                name={focused ? 'headset' : 'headset-outline'}
                size={iconSize}
                color={color}
              />
            );
          }

          if (route.name === 'NotificationsTab') {
            return (
              <View style={styles.bellWrap}>
                <Ionicons
                  name={focused ? 'notifications' : 'notifications-outline'}
                  size={iconSize}
                  color={color}
                />
                {unreadCount > 0 ? <View style={styles.unreadDot} /> : null}
              </View>
            );
          }

          return (
            <Ionicons
              name={focused ? 'person-circle' : 'person-circle-outline'}
              size={25}
              color={color}
            />
          );
        },
      })}
    >
      <Tab.Screen
        name="WorkspacesTab"
        component={WorkspaceListScreen}
        options={{ title: 'Không gian' }}
      />
      <Tab.Screen
        name="VoiceProfilesTab"
        component={VoiceProfileListScreen}
        options={{ title: 'Mẫu giọng' }}
      />
      <Tab.Screen
        name="TicketsTab"
        component={TicketListScreen}
        options={{ title: 'Ticket' }}
      />
      <Tab.Screen
        name="NotificationsTab"
        component={NotificationListScreen}
        options={{ title: 'Thông báo' }}
        listeners={{
          tabPress: () => {
            loadUnreadCount();
          },
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{ title: 'Cá nhân' }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  bellWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DC2626',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
});

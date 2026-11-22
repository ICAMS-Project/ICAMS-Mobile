import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppStackParamList, CustomerTabParamList } from '@/app/navigation/types';
import { useAuth } from '@/app/providers/AuthProvider';
import { voiceProfileService } from '../services/voiceProfileService';
import { VoiceProfile, VoiceUploadEvent, VoiceUploadLogItem } from '../types';
import { VoiceProfileCard } from '../components/VoiceProfileCard';
import { VoiceUploadProgressModal } from '../components/VoiceUploadProgressModal';
import { colors } from '@/shared/theme/colors';
import { EmptyState } from '@/shared/components';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabParamList, 'VoiceProfilesTab'>,
  NativeStackNavigationProp<AppStackParamList>
>;

export const VoiceProfileListScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { user } = useAuth();

  const [profiles, setProfiles] = useState<VoiceProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  // SSE Progress Modal States
  const [modalVisible, setModalVisible] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadStage, setUploadStage] = useState<string>('start');
  const [uploadMessage, setUploadMessage] = useState<string>('');
  const [uploadLogs, setUploadLogs] = useState<VoiceUploadLogItem[]>([]);
  const [isUploadCompleted, setIsUploadCompleted] = useState(false);
  const [isUploadError, setIsUploadError] = useState(false);
  const [uploadErrorMsg, setUploadErrorMsg] = useState('');
  const [uploadResultData, setUploadResultData] = useState<any>(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [lastPickedAsset, setLastPickedAsset] = useState<any>(null);

  // Search, Filter & Sort
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'backup'>('all');
  const [sortDesc, setSortDesc] = useState(true);

  // Audio playback
  const [activeAudioUrl, setActiveAudioUrl] = useState<string | null>(null);
  const player = useAudioPlayer(activeAudioUrl ? { uri: activeAudioUrl } : null, {
    updateInterval: 200,
  });
  const playerStatus = useAudioPlayerStatus(player);

  const fetchProfiles = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const data = await voiceProfileService.getProfiles(user?.id);
      setProfiles(data);
    } catch (err: any) {
      Alert.alert(
        'Lỗi',
        err?.response?.data?.message || err?.message || 'Không thể tải danh sách mẫu giọng nói.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchProfiles();
    }, [user?.id])
  );

  const handleTogglePlay = (audioUrl: string) => {
    if (activeAudioUrl === audioUrl) {
      if (playerStatus.playing) {
        player.pause();
      } else {
        if (playerStatus.didJustFinish) {
          player.seekTo(0);
        }
        player.play();
      }
    } else {
      setActiveAudioUrl(audioUrl);
      player.replace({ uri: audioUrl });
      player.play();
    }
  };

  const handleSetDefault = async (id: string) => {
    setBusyId(id);
    try {
      await voiceProfileService.setDefault(id);
      await fetchProfiles(true);
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể đặt làm mặc định.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Xóa mẫu giọng nói', 'Bạn có chắc chắn muốn xóa mẫu giọng này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setBusyId(id);
          try {
            await voiceProfileService.remove(id);
            if (activeAudioUrl) {
              player.pause();
              setActiveAudioUrl(null);
            }
            await fetchProfiles(true);
          } catch (err: any) {
            Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể xóa mẫu giọng.');
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  const handleQuickPickUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/x-m4a'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setLastPickedAsset(asset);
      await performUpload(asset);
    } catch (err: any) {
      Alert.alert(
        'Lỗi chọn file',
        err?.response?.data?.message || err?.message || 'Không thể đọc file âm thanh.'
      );
    }
  };

  const performUpload = async (asset: any) => {
    setUploadFileName(asset.name);
    setModalVisible(true);
    setUploadPercent(0);
    setUploadStage('start');
    setUploadMessage('Bắt đầu tải file lên máy chủ...');
    setUploadLogs([]);
    setIsUploadCompleted(false);
    setIsUploadError(false);
    setUploadErrorMsg('');
    setUploadResultData(null);
    setUploadingFile(true);

    try {
      const res = await voiceProfileService.uploadVoiceSample(
        asset.uri,
        asset.name,
        user?.id,
        profiles.length === 0,
        asset.mimeType,
        (event: VoiceUploadEvent) => {
          setUploadPercent((prev) => Math.max(prev, event.percent ?? 0));
          if (event.stage) setUploadStage(event.stage);
          if (event.message) setUploadMessage(event.message);
          if (event.data) setUploadResultData(event.data);
          if (event.stage === 'completed' || event.event === 'complete') {
            setIsUploadCompleted(true);
          }
          setUploadLogs((prev) => [
            ...prev,
            {
              id: `${Date.now()}_${prev.length}`,
              stage: event.stage,
              percent: event.percent ?? 0,
              message: event.message,
              timestamp: event.timestamp || new Date().toISOString(),
            },
          ]);
        }
      );

      setIsUploadCompleted(true);
      setUploadPercent(100);
      setUploadStage('completed');
      setUploadMessage('Upload voice sample và tạo Profile thành công!');
      if (res) setUploadResultData(res);
      await fetchProfiles(true);
    } catch (err: any) {
      setIsUploadError(true);
      setUploadErrorMsg(
        err?.response?.data?.message || err?.message || 'Có lỗi xảy ra khi tải lên mẫu giọng.'
      );
    } finally {
      setUploadingFile(false);
    }
  };

  const handleModalClose = () => {
    setModalVisible(false);
    if (isUploadCompleted) {
      fetchProfiles(true);
    }
  };

  const activeCount = useMemo(
    () => profiles.filter((p) => p.isDefault).length,
    [profiles]
  );
  const backupCount = profiles.length - activeCount;

  const isSampleReady = (status?: string) => {
    if (!status) return false;
    const s = status.toLowerCase();
    return s === 'ready' || s === 'processed' || s === 'completed' || s === 'complete' || s === 'success';
  };

  const readyCount = useMemo(
    () => profiles.filter((p) => isSampleReady(p.sampleStatus)).length,
    [profiles]
  );

  const filteredProfiles = useMemo(() => {
    return profiles
      .filter((p, idx) => {
        const name = (
          p.name ||
          p.storageObject?.originalFileName ||
          `Mẫu giọng #${idx + 1}`
        ).toLowerCase();
        const matchesSearch = !search.trim() || name.includes(search.trim().toLowerCase());
        const matchesTab =
          filterTab === 'all' ||
          (filterTab === 'active' && p.isDefault) ||
          (filterTab === 'backup' && !p.isDefault);
        return matchesSearch && matchesTab;
      })
      .sort((a, b) => {
        // Luôn ưu tiên mẫu mặc định lên đầu nếu đang sắp xếp mặc định, sau đó theo thời gian
        if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
        const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return sortDesc ? tB - tA : tA - tB;
      });
  }, [profiles, search, filterTab, sortDesc]);

  const renderHeader = () => (
    <View style={styles.headerSections}>
      {/* Hero Blue Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={styles.heroLeft}>
            <View style={styles.fingerprintBox}>
              <Ionicons name="mic" size={24} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>TỔNG QUAN HỒ SƠ GIỌNG</Text>
              <View style={styles.heroStatRow}>
                <Text style={styles.heroStatValue}>{profiles.length}</Text>
                <Text style={styles.heroStatSub}>
                  {profiles.length > 0 ? 'Mẫu giọng\nđã lưu' : 'Chưa có\nmẫu giọng'}
                </Text>
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={styles.heroRecordBtn}
            onPress={() => navigation.navigate('VoiceRecord')}
            activeOpacity={0.85}
          >
            <Ionicons name="mic" size={18} color={colors.primaryDark} />
            <Text style={styles.heroRecordText}>Thu âm mới</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.heroDivider} />

        <View style={styles.heroBottomRow}>
          <View style={styles.heroMetric}>
            <Text style={styles.heroMetricLabel}>Đã đăng ký</Text>
            <Text style={styles.heroMetricValue}>{profiles.length} mẫu</Text>
          </View>
          <View style={styles.heroMetric}>
            <Text style={styles.heroMetricLabel}>Kích hoạt</Text>
            <View style={styles.heroActiveRow}>
              <View style={styles.heroGreenDot} />
              <Text style={styles.heroMetricValue}>{activeCount} sử dụng</Text>
            </View>
          </View>
          <View style={styles.heroMetric}>
            <Text style={styles.heroMetricLabel}>Trạng thái</Text>
            <Text style={styles.heroMetricValue}>
              {profiles.length > 0 && readyCount === profiles.length
                ? 'Hoàn tất'
                : `${readyCount}/${profiles.length} sẵn sàng`}
            </Text>
          </View>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={colors.mutedForeground} />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm theo tên mẫu, tên file..."
          placeholderTextColor={colors.input}
          value={search}
          onChangeText={setSearch}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => setSortDesc((prev) => !prev)}>
            <Ionicons name="options-outline" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Pills */}
      <View style={styles.filterPillsRow}>
        {(
          [
            { key: 'all', label: `Tất cả (${profiles.length})` },
            { key: 'active', label: `Đang hoạt động (${activeCount})` },
            { key: 'backup', label: `Dự phòng (${backupCount})` },
          ] as const
        ).map((tab) => {
          const active = filterTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.pill, active && styles.pillActive]}
              onPress={() => setFilterTab(tab.key)}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* List Subheader */}
      <View style={styles.listHeaderRow}>
        <Text style={styles.listSectionTitle}>Mẫu giọng của bạn</Text>
        <Text style={styles.sortText}>
          {filteredProfiles.length} hồ sơ khả dụng
        </Text>
      </View>
    </View>
  );

  const renderFooter = () => (
    <View style={styles.footerSections}>
      {/* Guidance Card */}
      <View style={styles.guideCard}>
        <View style={styles.guideHeader}>
          <View style={styles.guideIconCircle}>
            <Ionicons name="bulb" size={18} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.guideTitle}>Hướng dẫn thu âm giọng nói</Text>
            <Text style={styles.guideDesc}>
              Cách thu âm rõ ràng, không tạp âm để cuộc họp được lưu trữ và bóc băng chất lượng nhất:
            </Text>
          </View>
        </View>

        <View style={styles.guideBullets}>
          <View style={styles.bulletRow}>
            <Ionicons name="checkmark" size={15} color={colors.primaryDark} />
            <Text style={styles.bulletText}>
              Đăng ký ít nhất <Text style={styles.boldText}>2 mẫu giọng</Text> ở điều kiện thiết bị khác nhau (micro điện thoại & tai nghe).
            </Text>
          </View>
          <View style={styles.bulletRow}>
            <Ionicons name="checkmark" size={15} color={colors.primaryDark} />
            <Text style={styles.bulletText}>
              Tránh thu âm sát quạt gió, tiếng ồn lớn hoặc luồng gió điều hòa mạnh.
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.guideLinkRow}
          onPress={() => navigation.navigate('VoiceRecord')}
        >
        </TouchableOpacity>
      </View>

      {/* Bottom CTA Buttons */}
      <TouchableOpacity
        style={styles.ctaPrimaryBtn}
        onPress={() => navigation.navigate('VoiceRecord')}
        activeOpacity={0.85}
      >
        <Ionicons name="mic" size={18} color="#FFFFFF" />
        <Text style={styles.ctaPrimaryText}>Thu âm mẫu giọng mới ngay</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.ctaSecondaryBtn}
        onPress={handleQuickPickUpload}
        disabled={uploadingFile}
        activeOpacity={0.8}
      >
        {uploadingFile ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <>
            <Ionicons name="document-attach-outline" size={18} color={colors.foreground} />
            <Text style={styles.ctaSecondaryText}>
              Tải lên file âm thanh sẵn có (.wav, .m4a)
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Brand Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.brandTag}>VOICE PROFILE</Text>
          <View style={styles.headerTitleRow}>
            <Text style={styles.headerTitle}>Hồ sơ mẫu giọng</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.bellBtn}
            onPress={() => navigation.navigate('NotificationsTab')}
            activeOpacity={0.8}
          >
            <Ionicons name="notifications-outline" size={20} color={colors.foreground} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.avatarChip}
            onPress={() => navigation.navigate('ProfileTab')}
            activeOpacity={0.8}
          >
            <Text style={styles.avatarText}>
              {(user?.fullName || user?.email || 'U').charAt(0).toUpperCase()}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredProfiles}
          keyExtractor={(item, idx) => item.id || String(idx)}
          renderItem={({ item, index }) => {
            const url = item.url || item.downloadUrl || item.audioUrl;
            const isActiveTrack = Boolean(url && activeAudioUrl === url);
            return (
              <VoiceProfileCard
                item={item}
                index={index}
                isActiveTrack={isActiveTrack}
                isPlaying={isActiveTrack && playerStatus.playing}
                currentTime={isActiveTrack ? playerStatus.currentTime : 0}
                trackDuration={isActiveTrack ? playerStatus.duration : item.durationSeconds || 0}
                isBusy={busyId === item.id}
                onTogglePlay={handleTogglePlay}
                onSetDefault={handleSetDefault}
                onDelete={handleDelete}
              />
            );
          }}
          ListHeaderComponent={renderHeader}
          ListFooterComponent={renderFooter}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchProfiles(true);
              }}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="mic-off-outline"
              title="Chưa có mẫu giọng nói nào"
              description="Hãy thu âm trực tiếp hoặc tải lên một đoạn ghi âm ngắn giọng nói của bạn."
            />
          }
        />
      )}

      {/* SSE Real-time Multi-stage Progress Modal */}
      <VoiceUploadProgressModal
        visible={modalVisible}
        fileName={uploadFileName || 'voice_sample.m4a'}
        percent={uploadPercent}
        stage={uploadStage}
        message={uploadMessage}
        logs={uploadLogs}
        isCompleted={isUploadCompleted}
        isError={isUploadError}
        errorMessage={uploadErrorMsg}
        resultData={uploadResultData}
        onClose={handleModalClose}
        onRetry={lastPickedAsset ? () => performUpload(lastPickedAsset) : undefined}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: colors.popover,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flex: 1,
  },
  brandTag: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 1.2,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.foreground,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarChip: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.primaryForeground,
    fontSize: 14,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
    gap: 6,
    paddingBottom: 32,
  },
  headerSections: {
    gap: 14,
    marginBottom: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.foreground,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.successBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.success,
  },
  activePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
  },
  heroCard: {
    backgroundColor: '#2563EB',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#1D4ED8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  fingerprintBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#DBEAFE',
    letterSpacing: 0.6,
  },
  heroStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  heroStatValue: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroStatSub: {
    fontSize: 11,
    color: '#DBEAFE',
    lineHeight: 14,
  },
  heroRecordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  heroRecordText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: 14,
  },
  heroBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroMetric: {
    gap: 2,
  },
  heroMetricLabel: {
    fontSize: 11,
    color: '#DBEAFE',
  },
  heroMetricValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroActiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroGreenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#4ADE80',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.popover,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.foreground,
  },
  filterPillsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.popover,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  listSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.foreground,
  },
  sortText: {
    fontSize: 12,
    color: colors.mutedForeground,
    fontWeight: '500',
  },
  footerSections: {
    marginTop: 6,
    gap: 12,
  },
  guideCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  guideIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.foreground,
  },
  guideDesc: {
    fontSize: 12,
    color: colors.mutedForeground,
    lineHeight: 18,
    marginTop: 3,
  },
  guideBullets: {
    marginTop: 12,
    gap: 8,
    paddingLeft: 4,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  bulletText: {
    flex: 1,
    fontSize: 12,
    color: colors.foreground,
    lineHeight: 17,
  },
  boldText: {
    fontWeight: '700',
  },
  guideLinkRow: {
    marginTop: 12,
    alignItems: 'center',
  },
  guideLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  ctaPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1D4ED8',
    paddingVertical: 14,
    borderRadius: 14,
  },
  ctaPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  ctaSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.popover,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 13,
    borderRadius: 14,
  },
  ctaSecondaryText: {
    color: colors.foreground,
    fontSize: 13,
    fontWeight: '600',
  },
});

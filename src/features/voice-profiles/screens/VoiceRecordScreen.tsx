import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Alert,
  Switch,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import { useAuth } from '@/app/providers/AuthProvider';
import { voiceProfileService } from '../services/voiceProfileService';
import { colors } from '@/shared/theme/colors';
import { AudioPlayerBar, ScreenHeader } from '@/shared/components';
import { formatSeconds } from '@/shared/utils/format';
import { VoiceUploadEvent, VoiceUploadLogItem } from '../types';
import { VoiceUploadProgressModal } from '../components/VoiceUploadProgressModal';

const MIN_RECORDING_SECONDS = 10;
const MAX_RECORDING_SECONDS = 15;

export const VoiceRecordScreen: React.FC = () => {
  const navigation = useNavigation();
  const { user } = useAuth();

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);

  const [isPaused, setIsPaused] = useState(false);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [audioName, setAudioName] = useState<string>('');
  const [audioMime, setAudioMime] = useState<string | undefined>(undefined);
  const [isDefault, setIsDefault] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [finalRecordingSec, setFinalRecordingSec] = useState(0);

  const isAutoStoppingRef = useRef(false);

  // Animation cho thanh sóng âm trong khối cầu phát sáng
  const waveAnim1 = useRef(new Animated.Value(14)).current;
  const waveAnim2 = useRef(new Animated.Value(24)).current;
  const waveAnim3 = useRef(new Animated.Value(34)).current;
  const waveAnim4 = useRef(new Animated.Value(22)).current;
  const waveAnim5 = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    if (recorderState.isRecording) {
      const createWave = (anim: Animated.Value, min: number, max: number, duration: number) => {
        return Animated.loop(
          Animated.sequence([
            Animated.timing(anim, { toValue: max, duration, useNativeDriver: false }),
            Animated.timing(anim, { toValue: min, duration, useNativeDriver: false }),
          ])
        );
      };

      const a1 = createWave(waveAnim1, 10, 26, 300);
      const a2 = createWave(waveAnim2, 14, 36, 400);
      const a3 = createWave(waveAnim3, 18, 42, 350);
      const a4 = createWave(waveAnim4, 12, 32, 450);
      const a5 = createWave(waveAnim5, 8, 24, 320);

      a1.start();
      a2.start();
      a3.start();
      a4.start();
      a5.start();

      return () => {
        a1.stop();
        a2.stop();
        a3.stop();
        a4.stop();
        a5.stop();
      };
    } else {
      waveAnim1.setValue(14);
      waveAnim2.setValue(24);
      waveAnim3.setValue(34);
      waveAnim4.setValue(22);
      waveAnim5.setValue(16);
    }
  }, [recorderState.isRecording]);

  // SSE Real-time Progress State
  const [modalVisible, setModalVisible] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadStage, setUploadStage] = useState<string>('start');
  const [uploadMessage, setUploadMessage] = useState<string>('');
  const [uploadLogs, setUploadLogs] = useState<VoiceUploadLogItem[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isError, setIsError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resultData, setResultData] = useState<any>(null);
  const [uploadedFileName, setUploadedFileName] = useState('');

  // Tự động dừng thu âm khi đạt tối đa 15 giây
  useEffect(() => {
    if (recorderState.isRecording) {
      const currentSec = Math.floor((recorderState.durationMillis || 0) / 1000);
      if (currentSec >= MAX_RECORDING_SECONDS && !isAutoStoppingRef.current) {
        isAutoStoppingRef.current = true;
        stopRecording();
      }
    } else {
      isAutoStoppingRef.current = false;
    }
  }, [recorderState.isRecording, recorderState.durationMillis]);

  const handleNameChange = (text: string) => {
    // Tự động chuyển dấu cách thành dấu gạch dưới _
    const formatted = text.replace(/\s+/g, '_');
    setAudioName(formatted);
  };

  const startRecording = async () => {
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        Alert.alert(
          'Cần quyền Micro',
          'Vui lòng cấp quyền truy cập Micro để thu âm mẫu giọng nói.'
        );
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      setAudioUri(null);
      setIsPaused(false);
      isAutoStoppingRef.current = false;
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err: any) {
      Alert.alert('Lỗi thu âm', err?.message || 'Không thể khởi động trình ghi âm.');
    }
  };

  const stopRecording = async () => {
    const currentDurationSec = Math.floor((recorderState.durationMillis || 0) / 1000);
    if (currentDurationSec < MIN_RECORDING_SECONDS) {
      Alert.alert(
        'Thời lượng chưa đủ',
        `Vui lòng nói tối thiểu ${MIN_RECORDING_SECONDS} giây để nhận diện giọng nói chính xác. Bạn đã nói ${currentDurationSec} giây.`
      );
      return;
    }

    try {
      setIsPaused(false);
      await recorder.stop();
      // Chuyển audio mode về chế độ phát lại (loa ngoài) sau khi dừng thu âm
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      const uri = recorder.uri || recorderState.url;
      if (uri) {
        setAudioUri(uri);
        setFinalRecordingSec(Math.min(currentDurationSec, MAX_RECORDING_SECONDS));
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const defaultName = `Mau_giong_${pad(now.getHours())}h${pad(now.getMinutes())}_${pad(now.getDate())}-${pad(now.getMonth() + 1)}`;
        setAudioName(defaultName);
        setAudioMime('audio/m4a');
      }
    } catch (err: any) {
      Alert.alert('Lỗi dừng thu âm', err?.message || 'Không thể lưu file ghi âm.');
    }
  };

  const handleResetRecording = async () => {
    try {
      setIsPaused(false);
      isAutoStoppingRef.current = false;
      if (recorderState.isRecording || isPaused) {
        await recorder.stop();
      }
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      setAudioUri(null);
      setAudioName('');
      setFinalRecordingSec(0);
    } catch (err: any) {
      console.warn('Lỗi thu lại:', err?.message);
    }
  };

  const handleTogglePause = () => {
    if (isPaused) {
      try {
        recorder.record();
        setIsPaused(false);
      } catch (err: any) {
        console.warn('Lỗi tiếp tục thu âm:', err?.message);
      }
    } else if (recorderState.isRecording) {
      try {
        recorder.pause();
        setIsPaused(true);
      } catch (err: any) {
        console.warn('Lỗi tạm dừng thu âm:', err?.message);
      }
    }
  };

  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/x-m4a'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setAudioUri(asset.uri);
      // Bỏ đuôi file và chuyển khoảng trắng thành _
      const nameWithoutExt = asset.name.replace(/\.[^/.]+$/, '').replace(/\s+/g, '_');
      setAudioName(nameWithoutExt);
      setAudioMime(asset.mimeType);
    } catch (err: any) {
      Alert.alert('Lỗi chọn file', err?.message || 'Không thể đọc file âm thanh.');
    }
  };

  const handleUpload = async () => {
    if (!audioUri) {
      Alert.alert('Chưa có âm thanh', 'Vui lòng thu âm hoặc chọn một file âm thanh.');
      return;
    }

    // Làm sạch tên: thay thế khoảng trắng thành gạch dưới
    const sanitizedName = audioName.trim().replace(/\s+/g, '_');
    if (!sanitizedName) {
      Alert.alert('Thiếu tên mẫu', 'Vui lòng nhập tên cho mẫu giọng nói.');
      return;
    }

    const ext = audioMime === 'audio/wav' ? 'wav' : 'm4a';
    const finalFileName = sanitizedName.includes('.') ? sanitizedName : `${sanitizedName}.${ext}`;
    setUploadedFileName(finalFileName);

    // Mở modal hiển thị tiến trình SSE thời gian thực
    setModalVisible(true);
    setUploadPercent(0);
    setUploadStage('start');
    setUploadMessage('Bắt đầu gửi file mẫu giọng nói...');
    setUploadLogs([]);
    setIsCompleted(false);
    setIsError(false);
    setErrorMessage('');
    setResultData(null);
    setUploading(true);

    try {
      const result = await voiceProfileService.uploadVoiceSample(
        audioUri,
        finalFileName,
        user?.id,
        isDefault,
        audioMime,
        (event: VoiceUploadEvent) => {
          setUploadPercent((prev) => Math.max(prev, event.percent ?? 0));
          if (event.stage) setUploadStage(event.stage);
          if (event.message) setUploadMessage(event.message);

          if (event.data) {
            setResultData(event.data);
          }

          if (event.stage === 'completed' || event.event === 'complete') {
            setIsCompleted(true);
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

      setIsCompleted(true);
      setUploadPercent(100);
      setUploadStage('completed');
      setUploadMessage('Upload voice sample và tạo Profile thành công!');
      if (result) {
        setResultData(result);
      }
    } catch (err: any) {
      setIsError(true);
      setErrorMessage(
        err?.response?.data?.message || err?.message || 'Quá trình xử lý bị lỗi. Vui lòng thử lại.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleModalClose = () => {
    setModalVisible(false);
    if (isCompleted) {
      navigation.goBack();
    }
  };

  const recordingSeconds = Math.floor((recorderState.durationMillis || 0) / 1000);
  const isRecordingOrPaused = recorderState.isRecording || isPaused;
  const displaySeconds = Math.min(
    MAX_RECORDING_SECONDS,
    isRecordingOrPaused ? recordingSeconds : (finalRecordingSec || 0)
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="Thu âm mẫu giọng" subtitle="Đăng ký mẫu giọng nói" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Script card */}
        <View style={styles.scriptCard}>
          <Text style={styles.scriptBadge}>ĐOẠN MẪU ĐỌC THỬ (10-15 GIÂY)</Text>
          <Text style={styles.scriptText}>
            "Xin chào mọi người, tôi là {user?.fullName || 'thành viên dự án'}. Hôm nay chúng ta sẽ cùng thảo luận về tiến độ công việc, các mục tiêu quan trọng trong tuần này và kế hoạch triển khai tiếp theo."
          </Text>
        </View>

        {/* Microphone Studio Card */}
        <View style={styles.recorderCard}>
          {/* Concentric Glowing Waveform Sphere */}
          <View style={styles.outerGlowRing}>
            <View style={styles.middleGlowRing}>
              <View
                style={[
                  styles.innerCoreCircle,
                  recorderState.isRecording && styles.innerCoreCircleRecording,
                  isPaused && styles.innerCoreCirclePaused,
                ]}
              >
                {/* 5 Animated Waveform Bars */}
                <View style={styles.waveBarsRow}>
                  <Animated.View style={[styles.waveBarItem, { height: waveAnim1 }]} />
                  <Animated.View style={[styles.waveBarItem, { height: waveAnim2 }]} />
                  <Animated.View style={[styles.waveBarItem, { height: waveAnim3 }]} />
                  <Animated.View style={[styles.waveBarItem, { height: waveAnim4 }]} />
                  <Animated.View style={[styles.waveBarItem, { height: waveAnim5 }]} />
                </View>

                {/* Status inside sphere */}
                <Text style={styles.sphereStatusText}>
                  {recorderState.isRecording ? 'ĐANG THU' : isPaused ? 'TẠM DỪNG' : audioUri ? 'ĐÃ DỪNG' : 'SẴN SÀNG'}
                </Text>
              </View>
            </View>
          </View>

          {/* Timer Display */}
          <View style={styles.timerContainer}>
            <Text style={styles.timerDisplay}>
              {formatSeconds(displaySeconds)}
              <Text style={styles.timerTotal}> / 00:15</Text>
            </Text>
            <Text style={styles.timerGuideText}>
              Khuyến nghị ít nhất <Text style={styles.timerGuideHighlight}>10 giây</Text> để xử lý chính xác hơn
            </Text>
          </View>

          {/* Minimal Progress Line */}
          <View style={styles.progressTrackBar}>
            <View
              style={[
                styles.progressFillBar,
                { width: `${Math.min(100, (displaySeconds / MAX_RECORDING_SECONDS) * 100)}%` },
                displaySeconds >= MIN_RECORDING_SECONDS && styles.progressFillBarSuccess,
              ]}
            />
          </View>

          {/* 3-Button Control Row */}
          <View style={styles.controlButtonsRow}>
            {/* Left: Thu lại */}
            <View style={styles.actionCol}>
              <TouchableOpacity
                style={[
                  styles.sideActionBtn,
                  !isRecordingOrPaused && !audioUri && styles.sideActionBtnDisabled,
                ]}
                onPress={handleResetRecording}
                disabled={!isRecordingOrPaused && !audioUri}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="refresh"
                  size={20}
                  color={!isRecordingOrPaused && !audioUri ? '#94A3B8' : colors.primary}
                />
              </TouchableOpacity>
              <Text style={styles.actionBtnLabel}>Thu lại</Text>
            </View>

            {/* Center: Main Record/Stop Hero Button */}
            <View style={styles.heroBtnContainer}>
              <View
                style={[
                  styles.heroHaloRing,
                  isRecordingOrPaused && styles.heroHaloRingRecording,
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.heroMicBtn,
                    isRecordingOrPaused && styles.heroMicBtnRecording,
                  ]}
                  onPress={isRecordingOrPaused ? stopRecording : startRecording}
                  disabled={uploading}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name={isRecordingOrPaused ? 'stop' : 'mic'}
                    size={34}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Right: Tạm dừng / Tiếp tục */}
            <View style={styles.actionCol}>
              <TouchableOpacity
                style={[
                  styles.sideActionBtn,
                  !isRecordingOrPaused && styles.sideActionBtnDisabled,
                ]}
                onPress={handleTogglePause}
                disabled={!isRecordingOrPaused}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={isPaused ? 'play' : 'pause'}
                  size={20}
                  color={!isRecordingOrPaused ? '#94A3B8' : isPaused ? '#10B981' : colors.primary}
                />
              </TouchableOpacity>
              <Text style={styles.actionBtnLabel}>{isPaused ? 'Tiếp tục' : 'Tạm dừng'}</Text>
            </View>
          </View>

          {/* OR Divider */}
          <View style={styles.orDividerContainer}>
            <View style={styles.orLine} />
            <Text style={styles.orText}>HOẶC</Text>
            <View style={styles.orLine} />
          </View>

          {/* Pick File Button */}
          <TouchableOpacity
            style={styles.pickFileBtn}
            onPress={handlePickFile}
            disabled={recorderState.isRecording || uploading}
            activeOpacity={0.8}
          >
            <Ionicons name="folder-open-outline" size={18} color={colors.primary} />
            <Text style={styles.pickFileText}>Hoặc chọn file âm thanh từ máy</Text>
          </TouchableOpacity>
        </View>

        {/* Preview & Upload */}
        {audioUri ? (
          <View style={styles.previewCard}>
            {/* Header with icon badge & status pill */}
            <View style={styles.previewHeader}>
              <View style={styles.previewHeaderLeft}>
                <View style={styles.previewIconBadge}>
                  <Ionicons name="headset" size={18} color="#2563EB" />
                </View>
                <View>
                  <Text style={styles.previewTitle}>Nghe lại trước khi tải lên</Text>
                </View>
              </View>
            </View>

            {/* Modern Audio Player Bar */}
            <AudioPlayerBar audioUrl={audioUri} title={audioName} hideSkip={true} />

            {/* Voice Profile Name Input */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabelRow}>
                <Text style={styles.inputLabel}>Tên mẫu giọng nói</Text>
                <Text style={styles.inputRequired}>*</Text>
              </View>
              <View style={styles.inputWrap}>
                <Ionicons name="pencil-outline" size={17} color="#2563EB" />
                <TextInput
                  style={styles.nameInput}
                  value={audioName}
                  onChangeText={handleNameChange}
                  placeholder="Nhập tên mẫu giọng (VD: Mic_van_phong, Tai_nghe...)"
                  placeholderTextColor="#94A3B8"
                  maxLength={50}
                  autoCapitalize="none"
                />
                {audioName.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setAudioName('')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Set as Default Card */}
            <View style={styles.defaultOptionCard}>
              <View style={styles.defaultOptionLeft}>
                <View style={styles.starIconBadge}>
                  <Ionicons name="star" size={16} color={isDefault ? '#F59E0B' : '#94A3B8'} />
                </View>
                <View style={styles.defaultOptionTextCol}>
                  <Text style={styles.defaultOptionTitle}>Đặt làm giọng nói mặc định</Text>
                </View>
              </View>
              <Switch
                value={isDefault}
                onValueChange={setIsDefault}
                trackColor={{ false: '#E2E8F0', true: '#93C5FD' }}
                thumbColor={isDefault ? '#2563EB' : '#FFFFFF'}
              />
            </View>

            {/* Upload Button */}
            <TouchableOpacity
              style={[styles.uploadBtn, uploading && styles.uploadBtnDisabled]}
              onPress={handleUpload}
              disabled={uploading}
              activeOpacity={0.85}
            >
              {uploading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="cloud-upload" size={19} color="#FFFFFF" />
                  <Text style={styles.uploadBtnText}>Tải mẫu giọng lên hệ thống</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>

      {/* SSE Real-time Multi-stage Progress Modal */}
      <VoiceUploadProgressModal
        visible={modalVisible}
        fileName={uploadedFileName || audioName || 'voice_sample.m4a'}
        percent={uploadPercent}
        stage={uploadStage}
        message={uploadMessage}
        logs={uploadLogs}
        isCompleted={isCompleted}
        isError={isError}
        errorMessage={errorMessage}
        resultData={resultData}
        onClose={handleModalClose}
        onRetry={handleUpload}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  scriptCard: {
    backgroundColor: colors.primaryLight,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  scriptBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primaryDark,
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  scriptText: {
    fontSize: 15,
    color: colors.foreground,
    lineHeight: 23,
    fontStyle: 'italic',
  },
  recorderCard: {
    backgroundColor: colors.popover,
    borderRadius: 20,
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  // Glowing Waveform Sphere
  outerGlowRing: {
    width: 172,
    height: 172,
    borderRadius: 86,
    backgroundColor: 'rgba(59, 130, 246, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  middleGlowRing: {
    width: 142,
    height: 142,
    borderRadius: 71,
    backgroundColor: 'rgba(59, 130, 246, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerCoreCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  innerCoreCircleRecording: {
    backgroundColor: '#DC2626',
    shadowColor: '#DC2626',
  },
  innerCoreCirclePaused: {
    backgroundColor: '#D97706',
    shadowColor: '#D97706',
  },
  waveBarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 42,
  },
  waveBarItem: {
    width: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
  },
  sphereStatusText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 4,
  },
  // Timer & Guides
  timerContainer: {
    alignItems: 'center',
    marginTop: 4,
  },
  timerDisplay: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.foreground,
    fontVariant: ['tabular-nums'],
  },
  timerTotal: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  timerGuideText: {
    fontSize: 12,
    color: colors.mutedForeground,
    textAlign: 'center',
    marginTop: 4,
  },
  timerGuideHighlight: {
    fontWeight: '700',
    color: '#2563EB',
  },
  // Progress Track Bar
  progressTrackBar: {
    width: '100%',
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 14,
    marginBottom: 14,
  },
  progressFillBar: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  progressFillBarSuccess: {
    backgroundColor: '#10B981',
  },
  // 3-Button Control Row
  controlButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    marginTop: 12,
    marginBottom: 10,
  },
  actionCol: {
    alignItems: 'center',
    gap: 6,
  },
  sideActionBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sideActionBtnDisabled: {
    opacity: 0.45,
  },
  actionBtnLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  heroBtnContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroHaloRing: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(37, 99, 235, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroHaloRingRecording: {
    backgroundColor: 'rgba(220, 38, 38, 0.14)',
  },
  heroMicBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  heroMicBtnRecording: {
    backgroundColor: '#DC2626',
    shadowColor: '#DC2626',
  },
  // OR Divider
  orDividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginVertical: 14,
    paddingHorizontal: 8,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  orText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    marginHorizontal: 12,
    letterSpacing: 1,
  },
  pickFileBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pickFileText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  previewIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.foreground,
  },
  previewSubtitle: {
    fontSize: 12,
    color: colors.mutedForeground,
    marginTop: 1,
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  readyBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  inputGroup: {
    gap: 6,
  },
  inputLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  inputRequired: {
    fontSize: 13,
    fontWeight: '700',
    color: '#EF4444',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    backgroundColor: '#F8FAFC',
  },
  nameInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: colors.foreground,
  },
  defaultOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  defaultOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  starIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  defaultOptionTextCol: {
    flex: 1,
  },
  defaultOptionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  defaultOptionSubtitle: {
    fontSize: 11,
    color: colors.mutedForeground,
    marginTop: 2,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    height: 50,
    borderRadius: 14,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  uploadBtnDisabled: {
    opacity: 0.65,
  },
  uploadBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});

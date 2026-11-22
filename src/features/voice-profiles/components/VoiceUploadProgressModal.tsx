import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/shared/theme/colors';
import { formatBytes } from '@/shared/utils/format';
import { VoiceUploadLogItem, VoiceUploadStage } from '../types';

interface VoiceUploadProgressModalProps {
  visible: boolean;
  fileName: string;
  percent: number;
  stage: VoiceUploadStage;
  message: string;
  logs?: VoiceUploadLogItem[];
  isCompleted: boolean;
  isError: boolean;
  errorMessage?: string;
  resultData?: any;
  onClose: () => void;
  onRetry?: () => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const VoiceUploadProgressModal: React.FC<VoiceUploadProgressModalProps> = ({
  visible,
  fileName,
  percent,
  stage,
  message,
  isCompleted,
  isError,
  errorMessage,
  resultData,
  onClose,
  onRetry,
}) => {
  const animatedProgress = useRef(new Animated.Value(0)).current;

  // Cập nhật hoạt ảnh thanh tiến trình mượt mà
  useEffect(() => {
    Animated.timing(animatedProgress, {
      toValue: Math.min(100, Math.max(0, percent)),
      duration: 250,
      useNativeDriver: false,
    }).start();
  }, [percent]);

  // Xác định 4 trạng thái ngắn gọn: Tiếp nhận file, Đang xử lý mẫu giọng, Xử lý thành công, Xử lý thất bại
  const getSimplifiedStatus = () => {
    if (isError) {
      return {
        title: 'Xử lý thất bại',
        subLabel: 'Xử lý thất bại',
        icon: 'alert-circle' as const,
        color: colors.destructive,
        bgColor: '#FEF2F2',
      };
    }
    if (isCompleted || stage === 'completed' || percent >= 100) {
      return {
        title: 'Xử lý thành công',
        subLabel: 'Xử lý thành công',
        icon: 'checkmark-circle' as const,
        color: colors.success,
        bgColor: colors.successBg,
      };
    }
    const s = (stage || '').toLowerCase();
    if (percent < 10 || s === 'start' || s === 'received') {
      return {
        title: 'Tiếp nhận file',
        subLabel: 'Tiếp nhận file',
        icon: 'document-text' as const,
        color: colors.primary,
        bgColor: colors.primaryLight,
      };
    }
    return {
      title: 'Đang xử lý mẫu giọng',
      subLabel: 'Đang xử lý mẫu giọng',
      icon: 'sparkles' as const,
      color: colors.primary,
      bgColor: colors.primaryLight,
    };
  };

  const statusInfo = getSimplifiedStatus();

  // Trích xuất metadata hoàn tất (thời lượng, kích thước file...)
  const getExtractedDuration = (): string | null => {
    const dur =
      resultData?.profile?.durationSeconds ||
      resultData?.data?.profile?.durationSeconds ||
      resultData?.durationSeconds;
    if (dur) return `${dur} giây`;

    // Thử regex từ chuỗi message (VD: "...thành công (12s)...")
    const match = message?.match(/\((\d+)s\)/);
    if (match) return `${match[1]} giây`;
    return null;
  };

  const getExtractedFileSize = (): string | null => {
    const size =
      resultData?.storageObject?.fileSize ||
      resultData?.data?.storageObject?.fileSize ||
      resultData?.fileSize;
    if (size) return formatBytes(size);
    return null;
  };

  const getExtractedFileName = (): string => {
    return (
      resultData?.storageObject?.originalFileName ||
      resultData?.data?.storageObject?.originalFileName ||
      resultData?.fileName ||
      fileName
    );
  };

  const progressInterpolate = animatedProgress.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (isCompleted || isError) onClose();
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.cardContainer}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View style={[styles.iconWrap, { backgroundColor: statusInfo.bgColor }]}>
                <Ionicons name={statusInfo.icon} size={22} color={statusInfo.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{statusInfo.title}</Text>
                <Text style={styles.modalSub} numberOfLines={1} ellipsizeMode="middle">
                  {fileName || 'Tệp âm thanh'}
                </Text>
              </View>
            </View>

            {(isCompleted || isError) && (
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={onClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={20} color={colors.foreground} />
              </TouchableOpacity>
            )}
          </View>

          {/* Body Content */}
          <View style={styles.bodyContent}>
            {/* Progress Gauge Section */}
            <View style={styles.progressSection}>
              <View style={styles.percentRow}>
                <Text style={[styles.percentNumber, { color: statusInfo.color }]}>
                  {Math.round(percent)}%
                </Text>
                <Text style={[styles.percentLabel, { color: statusInfo.color }]}>
                  {statusInfo.subLabel}
                </Text>
              </View>

              {/* Progress Track */}
              <View style={styles.progressTrack}>
                <Animated.View
                  style={[
                    styles.progressFill,
                    {
                      width: progressInterpolate,
                      backgroundColor: statusInfo.color,
                    },
                  ]}
                />
              </View>

              {/* Current Server Message Banner */}
              <View
                style={[
                  styles.messageBanner,
                  isError && styles.messageBannerError,
                  isCompleted && styles.messageBannerSuccess,
                ]}
              >
                {!isCompleted && !isError && (
                  <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 8 }} />
                )}
                {isCompleted && (
                  <Ionicons name="checkmark-done" size={16} color={colors.success} style={{ marginRight: 6 }} />
                )}
                {isError && (
                  <Ionicons name="warning-outline" size={16} color={colors.destructive} style={{ marginRight: 6 }} />
                )}
                <Text
                  style={[
                    styles.messageText,
                    isError && styles.messageTextError,
                    isCompleted && styles.messageTextSuccess,
                  ]}
                  numberOfLines={2}
                >
                  {isError
                    ? errorMessage || message || 'Xử lý thất bại. Vui lòng thử lại.'
                    : message || statusInfo.subLabel}
                </Text>
              </View>
            </View>

            {/* Success Summary Card: Ô "Hồ sơ giọng nói sẵn sàng" */}
            {isCompleted && (
              <View style={styles.successSummaryCard}>
                <View style={styles.summaryHeader}>
                  <Ionicons name="shield-checkmark" size={18} color="#059669" />
                  <Text style={styles.summaryTitle}>Hồ sơ giọng nói sẵn sàng</Text>
                </View>

                <View style={styles.summaryGrid}>
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryLabel}>Tệp chuẩn hóa</Text>
                    <Text style={styles.summaryValue} numberOfLines={1}>
                      {getExtractedFileName()}
                    </Text>
                  </View>

                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryLabel}>Thời lượng</Text>
                    <Text style={styles.summaryValue}>
                      {getExtractedDuration() || 'Hợp lệ'}
                    </Text>
                  </View>

                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryLabel}>Định dạng</Text>
                    <Text style={styles.summaryValue}>16kHz Mono WAV</Text>
                  </View>

                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryLabel}>Dung lượng</Text>
                    <Text style={styles.summaryValue}>
                      {getExtractedFileSize() || 'Chuẩn hóa'}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Error Box */}
            {isError && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>
                  {errorMessage || 'Đã xảy ra lỗi trong quá trình xử lý audio hoặc lưu trữ.'}
                </Text>
              </View>
            )}
          </View>

          {/* Bottom Action Footer */}
          <View style={styles.footerRow}>
            {isCompleted ? (
              <TouchableOpacity style={styles.finishBtn} onPress={onClose} activeOpacity={0.85}>
                <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
                <Text style={styles.finishBtnText}>Hoàn tất</Text>
              </TouchableOpacity>
            ) : isError ? (
              <View style={styles.errorBtnRow}>
                {onRetry && (
                  <TouchableOpacity style={styles.retryBtn} onPress={onRetry} activeOpacity={0.85}>
                    <Ionicons name="refresh" size={17} color="#FFFFFF" />
                    <Text style={styles.retryBtnText}>Thử lại</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.85}>
                  <Text style={styles.cancelBtnText}>Đóng</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.processingNoteRow}>
                <Ionicons name="information-circle-outline" size={15} color={colors.mutedForeground} />
                <Text style={styles.processingNoteText}>
                  Vui lòng không đóng ứng dụng trong khi đang xử lý mẫu giọng
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  cardContainer: {
    width: Math.min(SCREEN_WIDTH - 32, 440),
    backgroundColor: colors.popover,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    paddingTop: 18,
    paddingBottom: 16,
    paddingHorizontal: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.foreground,
  },
  modalSub: {
    fontSize: 12,
    color: colors.mutedForeground,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  bodyContent: {
    marginTop: 14,
    gap: 12,
  },
  progressSection: {
    marginBottom: 4,
  },
  percentRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  percentNumber: {
    fontSize: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  percentLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  progressTrack: {
    height: 9,
    backgroundColor: colors.background,
    borderRadius: 5,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressFill: {
    height: '100%',
    borderRadius: 5,
  },
  messageBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  messageBannerSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  messageBannerError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  messageText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.foreground,
    flex: 1,
    lineHeight: 17,
  },
  messageTextSuccess: {
    color: '#065F46',
  },
  messageTextError: {
    color: '#991B1B',
  },
  successSummaryCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryItem: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  summaryLabel: {
    fontSize: 10,
    color: colors.mutedForeground,
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.foreground,
    marginTop: 2,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    fontSize: 12,
    color: '#991B1B',
    lineHeight: 18,
  },
  footerRow: {
    paddingTop: 12,
  },
  finishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.success,
    paddingVertical: 13,
    borderRadius: 12,
  },
  finishBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  errorBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  retryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    borderRadius: 12,
  },
  cancelBtnText: {
    color: colors.foreground,
    fontSize: 14,
    fontWeight: '600',
  },
  processingNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  processingNoteText: {
    fontSize: 11,
    color: colors.mutedForeground,
    textAlign: 'center',
  },
});

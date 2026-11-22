import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppStackParamList } from '@/app/navigation/types';
import { useAuth } from '@/app/providers/AuthProvider';
import { meetingService } from '../services/meetingService';
import { revisionService } from '@/features/revisions/services/revisionService';
import {
  AudioSegment,
  AudioUpload,
  MeetingActionItem,
  MeetingMinute,
  MeetingRecord,
  MeetingRecordUser,
  TranscriptItem,
} from '../types';
import { colors } from '@/shared/theme/colors';
import { AudioPlayerBar, Badge, EmptyState, ScreenHeader } from '@/shared/components';
import { formatDate, formatDateTime, formatSeconds } from '@/shared/utils/format';
import { canManageMeeting, getMeetingRoleLabel, isMeetingManager, isMeetingSecretary } from '@/shared/utils/role';

type RouteProps = RouteProp<AppStackParamList, 'MeetingDetail'>;
type NavProp = NativeStackNavigationProp<AppStackParamList>;

export const MeetingDetailScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavProp>();
  const { user } = useAuth();
  const { meetingId, meetingTitle } = route.params;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [aiTab, setAiTab] = useState<'transcripts' | 'segments'>('transcripts');

  const [meeting, setMeeting] = useState<MeetingRecord | null>(null);
  const [participants, setParticipants] = useState<MeetingRecordUser[]>([]);
  const [audioUpload, setAudioUpload] = useState<AudioUpload | null>(null);
  const [segments, setSegments] = useState<AudioSegment[]>([]);
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [minutes, setMinutes] = useState<MeetingMinute[]>([]);
  const [summaryText, setSummaryText] = useState<string>('');
  const [segmentPlayUrl, setSegmentPlayUrl] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Invite modal
  const [inviteModal, setInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'Participant' | 'Secretary' | 'Manager'>('Participant');

  // Revision modal
  const [revisionModal, setRevisionModal] = useState(false);
  const [revisionContent, setRevisionContent] = useState('');
  const [selectedManagerId, setSelectedManagerId] = useState<string>('');
  const [selectedSecretaryId, setSelectedSecretaryId] = useState<string>('');

  const loadMeetingData = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const [detail, usersList] = await Promise.all([
        meetingService.getMeetingById(meetingId),
        meetingService.getMeetingUsers(meetingId),
      ]);
      setMeeting(detail);
      const resolvedUsers = usersList.length > 0 ? usersList : detail?.meetingUsers || [];
      setParticipants(resolvedUsers);

      // Tự động gán managerId & secretaryId mặc định cho form Revision
      const mgr = resolvedUsers.find((p) => isMeetingManager(p.meetingRole));
      const sec = resolvedUsers.find((p) => isMeetingSecretary(p.meetingRole));
      if (mgr) setSelectedManagerId(mgr.userId);
      if (sec) setSelectedSecretaryId(sec.userId);

      const uploadId = detail?.audioUploadId || detail?.audioUpload?.id;
      if (uploadId) {
        await loadAudioAndAiData(uploadId, detail.id);
      } else if (detail?.audioUpload) {
        setAudioUpload(detail.audioUpload);
      }
    } catch (err: any) {
      Alert.alert(
        'Lỗi',
        err?.response?.data?.message || err?.message || 'Không thể tải thông tin cuộc họp.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadAudioAndAiData = async (uploadId: string, mId: string) => {
    const [uploadRes, segRes, transRes, minRes, sumRes] = await Promise.allSettled([
      meetingService.getAudioUpload(uploadId),
      meetingService.getAudioSegments(uploadId),
      meetingService.getTranscripts(uploadId),
      meetingService.getMeetingMinutes({ audioUploadId: uploadId, meetingRecordId: mId }),
      meetingService.getMeetingSummary(uploadId),
    ]);

    if (uploadRes.status === 'fulfilled') setAudioUpload(uploadRes.value);
    if (segRes.status === 'fulfilled') setSegments(segRes.value);
    if (transRes.status === 'fulfilled') setTranscripts(transRes.value);
    if (minRes.status === 'fulfilled') setMinutes(minRes.value);
    if (sumRes.status === 'fulfilled') {
      const s = sumRes.value;
      setSummaryText(typeof s === 'string' ? s : s?.summary || s?.content || '');
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadMeetingData();
    }, [meetingId])
  );

  const currentUserMeetingRole = useMemo(() => {
    if (meeting?.myRole || meeting?.meetingRole) return meeting.myRole || meeting.meetingRole;
    const found = participants.find(
      (p) => p.userId === user?.id || p.user?.id === user?.id || p.email === user?.email
    );
    return found?.meetingRole || 'Participant';
  }, [meeting, participants, user]);

  const hasManagePermission = canManageMeeting(currentUserMeetingRole);
  const currentUploadId = meeting?.audioUploadId || meeting?.audioUpload?.id || audioUpload?.id;
  const audioPlayUrl =
    segmentPlayUrl ||
    meeting?.downloadUrl ||
    meeting?.url ||
    meeting?.fileUrl ||
    audioUpload?.downloadUrl ||
    audioUpload?.url ||
    audioUpload?.fileUrl ||
    audioUpload?.storageObject?.url;

  const managers = useMemo(
    () => participants.filter((p) => isMeetingManager(p.meetingRole)),
    [participants]
  );
  const secretaries = useMemo(
    () => participants.filter((p) => isMeetingSecretary(p.meetingRole)),
    [participants]
  );

  const handlePickAndUploadAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/x-m4a'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];

      setActionLoading('upload');
      const uploaded = await meetingService.uploadAudio(
        meetingId,
        asset.uri,
        asset.name,
        asset.mimeType
      );
      setAudioUpload(uploaded);
      Alert.alert('Thành công', 'Đã tải lên file ghi âm cuộc họp!');
      await loadMeetingData(true);
      setStep(2);
    } catch (err: any) {
      Alert.alert(
        'Upload thất bại',
        err?.response?.data?.message || err?.message || 'Không thể tải lên file âm thanh.'
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleIdentifySpeakers = async () => {
    if (!currentUploadId) return;
    setActionLoading('identify');
    try {
      await meetingService.identifyAllSpeakers(currentUploadId);
      Alert.alert('Hoàn tất', 'AI đã nhận diện người nói trong các phân đoạn.');
      await loadAudioAndAiData(currentUploadId, meetingId);
    } catch (err: any) {
      Alert.alert(
        'Lỗi nhận diện',
        err?.response?.data?.message || err?.message || 'Không thể chạy nhận diện người nói.'
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleRunStt = async () => {
    if (!currentUploadId) return;
    setActionLoading('stt');
    try {
      await meetingService.sendSttAll(currentUploadId);
      Alert.alert('Hoàn tất', 'AI đã bóc băng toàn bộ âm thanh thành văn bản!');
      await loadAudioAndAiData(currentUploadId, meetingId);
    } catch (err: any) {
      Alert.alert(
        'Lỗi bóc băng STT',
        err?.response?.data?.message || err?.message || 'Không thể chạy Speech-to-Text.'
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleGenerateMinutes = async () => {
    if (!currentUploadId) return;
    setActionLoading('minutes');
    try {
      await meetingService.generateMinutes(currentUploadId);
      Alert.alert('Hoàn tất', 'AI đã tạo xong biên bản tóm tắt cuộc họp!');
      await loadAudioAndAiData(currentUploadId, meetingId);
    } catch (err: any) {
      Alert.alert(
        'Lỗi tạo biên bản',
        err?.response?.data?.message || err?.message || 'Không thể tạo biên bản AI.'
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleInviteMember = async () => {
    if (!inviteEmail.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập email thành viên.');
      return;
    }
    setActionLoading('invite');
    try {
      await meetingService.addMeetingUser(meetingId, {
        email: inviteEmail.trim(),
        meetingRole: inviteRole,
      });
      setInviteModal(false);
      setInviteEmail('');
      Alert.alert('Thành công', 'Đã thêm thành viên vào cuộc họp.');
      await loadMeetingData(true);
    } catch (err: any) {
      Alert.alert(
        'Không thể mời',
        err?.response?.data?.message || err?.message || 'Vui lòng kiểm tra lại email.'
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleSubmitRevision = async () => {
    if (!revisionContent.trim()) {
      Alert.alert('Thiếu nội dung', 'Vui lòng nhập nội dung cần chỉnh sửa.');
      return;
    }
    const mgrId = selectedManagerId || managers[0]?.userId || participants[0]?.userId || '';
    const secId = selectedSecretaryId || secretaries[0]?.userId || mgrId;

    if (!mgrId || !secId) {
      Alert.alert(
        'Thiếu thông tin người duyệt',
        'Cuộc họp cần có Chủ trì (Manager) và Thư ký (Secretary) để tiếp nhận yêu cầu chỉnh sửa.'
      );
      return;
    }

    setActionLoading('revision');
    try {
      await revisionService.createRevision({
        meetingRecordId: meetingId,
        content: revisionContent.trim(),
        managerId: mgrId,
        secretaryId: secId,
        status: 'pending',
      });
      setRevisionModal(false);
      setRevisionContent('');
      Alert.alert(
        'Đã gửi yêu cầu',
        'Phiếu yêu cầu chỉnh sửa biên bản đã được gửi tới Chủ trì và Thư ký.'
      );
    } catch (err: any) {
      Alert.alert(
        'Gửi thất bại',
        err?.response?.data?.message || err?.message || 'Không thể tạo yêu cầu chỉnh sửa.'
      );
    } finally {
      setActionLoading(null);
    }
  };

  const renderStepper = () => (
    <View style={styles.stepperBar}>
      {[
        { num: 1 as const, label: '1. Upload & Điểm danh' },
        { num: 2 as const, label: '2. Phân tích AI' },
        { num: 3 as const, label: '3. Biên bản AI' },
      ].map((item) => {
        const active = step === item.num;
        return (
          <TouchableOpacity
            key={item.num}
            style={[styles.stepBtn, active && styles.stepBtnActive]}
            onPress={() => setStep(item.num)}
          >
            <Text style={[styles.stepText, active && styles.stepTextActive]} numberOfLines={1}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={meeting?.title || meetingTitle || 'Chi tiết cuộc họp'}
        subtitle={`Vai trò của bạn: ${getMeetingRoleLabel(currentUserMeetingRole)}`}
        showBack
        rightAction={
          <TouchableOpacity
            style={styles.headerRevBtn}
            onPress={() =>
              navigation.navigate('RevisionList', {
                meetingRecordId: meetingId,
                meetingTitle: meeting?.title || meetingTitle,
              })
            }
          >
            <Ionicons name="document-text-outline" size={18} color={colors.primary} />
          </TouchableOpacity>
        }
      />

      {renderStepper()}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadMeetingData(true);
              }}
              colors={[colors.primary]}
            />
          }
        >
          {/* STEP 1: UPLOAD & ĐIỂM DANH */}
          {step === 1 && (
            <View style={styles.sectionStack}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Thông tin cuộc họp</Text>
                <Text style={styles.metaLine}>
                  🕒 {formatDateTime(meeting?.scheduledStart || meeting?.createdAt)}
                </Text>
                {meeting?.description ? (
                  <Text style={styles.descText}>{meeting.description}</Text>
                ) : null}
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>File ghi âm cuộc họp</Text>
                  {audioUpload ? (
                    <Badge label={audioUpload.processingStatus || 'Đã tải lên'} variant="success" />
                  ) : null}
                </View>

                {audioUpload ? (
                  <View style={styles.uploadedFileBox}>
                    <Ionicons name="musical-note" size={20} color={colors.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fileName} numberOfLines={1}>
                        {audioUpload.storageObject?.originalFileName ||
                          audioUpload.originalName ||
                          audioUpload.fileName ||
                          'Meeting Audio'}
                      </Text>
                      {audioUpload.durationSeconds ? (
                        <Text style={styles.fileMeta}>
                          Thời lượng: {formatSeconds(audioUpload.durationSeconds)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : (
                  <Text style={styles.mutedInfo}>
                    Chưa có file ghi âm nào được tải lên cho cuộc họp này.
                  </Text>
                )}

                {hasManagePermission ? (
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={handlePickAndUploadAudio}
                    disabled={actionLoading === 'upload'}
                  >
                    {actionLoading === 'upload' ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <>
                        <Ionicons name="cloud-upload-outline" size={18} color="#FFF" />
                        <Text style={styles.primaryBtnText}>
                          {audioUpload ? 'Tải lên file âm thanh khác' : 'Chọn & Upload file ghi âm'}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.roleNote}>
                    * Chỉ Chủ trì hoặc Thư ký mới có quyền tải lên file âm thanh.
                  </Text>
                )}
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>
                    Thành viên tham gia ({participants.length})
                  </Text>
                  {hasManagePermission ? (
                    <TouchableOpacity
                      style={styles.smallAddBtn}
                      onPress={() => setInviteModal(true)}
                    >
                      <Ionicons name="person-add-outline" size={14} color={colors.primary} />
                      <Text style={styles.smallAddText}>Mời</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {participants.length === 0 ? (
                  <Text style={styles.mutedInfo}>Chưa có danh sách điểm danh.</Text>
                ) : (
                  <View style={{ gap: 10, marginTop: 10 }}>
                    {participants.map((p, idx) => (
                      <View key={p.id || p.userId || idx} style={styles.participantRow}>
                        <View style={styles.avatar}>
                          <Text style={styles.avatarText}>
                            {(p.user?.fullName || p.fullName || p.user?.email || 'U')
                              .charAt(0)
                              .toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pName}>
                            {p.user?.fullName || p.fullName || 'Thành viên'}
                          </Text>
                          <Text style={styles.pEmail}>{p.user?.email || p.email || ''}</Text>
                        </View>
                        <Badge
                          label={getMeetingRoleLabel(p.meetingRole)}
                          variant={canManageMeeting(p.meetingRole) ? 'primary' : 'neutral'}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>
          )}

          {/* STEP 2: PHÂN TÍCH AI */}
          {step === 2 && (
            <View style={styles.sectionStack}>
              <AudioPlayerBar
                audioUrl={audioPlayUrl}
                title={
                  segmentPlayUrl
                    ? 'Đang phát đoạn phân tách (Segment)'
                    : audioUpload?.storageObject?.originalFileName ||
                      audioUpload?.originalName ||
                      'Audio cuộc họp'
                }
              />
              {segmentPlayUrl ? (
                <TouchableOpacity
                  style={styles.resetPlayBtn}
                  onPress={() => setSegmentPlayUrl(null)}
                >
                  <Text style={styles.resetPlayText}>↩ Quay lại phát toàn bộ Audio cuộc họp</Text>
                </TouchableOpacity>
              ) : null}

              {hasManagePermission && currentUploadId ? (
                <View style={styles.aiActionRow}>
                  <TouchableOpacity
                    style={[styles.aiActionBtn, { flex: 1 }]}
                    onPress={handleIdentifySpeakers}
                    disabled={!!actionLoading}
                  >
                    {actionLoading === 'identify' ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <>
                        <Ionicons name="people-circle-outline" size={18} color={colors.primary} />
                        <Text style={styles.aiActionText}>Nhận diện người nói</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.aiActionBtn, styles.aiActionBtnPrimary, { flex: 1 }]}
                    onPress={handleRunStt}
                    disabled={!!actionLoading}
                  >
                    {actionLoading === 'stt' ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <>
                        <Ionicons name="sparkles-outline" size={18} color="#FFF" />
                        <Text style={styles.aiActionTextPrimary}>Bóc băng STT</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              ) : null}

              <View style={styles.subTabRow}>
                <TouchableOpacity
                  style={[styles.subTab, aiTab === 'transcripts' && styles.subTabActive]}
                  onPress={() => setAiTab('transcripts')}
                >
                  <Text
                    style={[styles.subTabText, aiTab === 'transcripts' && styles.subTabTextActive]}
                  >
                    Bóc băng Transcript ({transcripts.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.subTab, aiTab === 'segments' && styles.subTabActive]}
                  onPress={() => setAiTab('segments')}
                >
                  <Text
                    style={[styles.subTabText, aiTab === 'segments' && styles.subTabTextActive]}
                  >
                    Phân đoạn Audio ({segments.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {aiTab === 'transcripts' ? (
                transcripts.length === 0 ? (
                  <EmptyState
                    icon="chatbubble-ellipses-outline"
                    title="Chưa có dữ liệu Transcript"
                    description="Upload audio và chạy bóc băng STT để xem nội dung cuộc họp theo từng người nói."
                  />
                ) : (
                  transcripts.map((t, idx) => (
                    <View key={String(t.id) || String(idx)} style={styles.transcriptCard}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.speakerName}>
                          {t.user?.fullName ||
                            t.speaker ||
                            t.person ||
                            t.speakerName ||
                            `Người nói #${idx + 1}`}
                        </Text>
                        {t.startTime !== undefined ? (
                          <Text style={styles.timeBadge}>
                            {formatSeconds(t.startTime)} - {formatSeconds(t.endTime)}
                          </Text>
                        ) : null}
                      </View>
                      <Text style={styles.transcriptText}>
                        {t.transcriptText || t.content || t.text}
                      </Text>
                    </View>
                  ))
                )
              ) : segments.length === 0 ? (
                <EmptyState
                  icon="cut-outline"
                  title="Chưa có phân đoạn âm thanh"
                  description="Chạy nhận diện người nói để chia nhỏ audio theo từng lượt phát biểu."
                />
              ) : (
                segments.map((seg, idx) => {
                  const segUrl = seg.segmentStorageObject?.url || seg.audioUrl;
                  const score = seg.confidenceScore ?? seg.confidence;
                  return (
                    <View key={String(seg.id) || String(idx)} style={styles.segmentCard}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.speakerName}>
                          {seg.identifiedUser?.fullName ||
                            seg.person ||
                            seg.speaker ||
                            seg.speakerName ||
                            `Đoạn #${idx + 1}`}
                        </Text>
                        <Badge
                          label={`${formatSeconds(seg.startTime)} → ${formatSeconds(seg.endTime)}`}
                          variant="neutral"
                        />
                      </View>
                      <View style={[styles.rowBetween, { marginTop: 8 }]}>
                        {score !== undefined ? (
                          <Text style={styles.fileMeta}>
                            Độ tin cậy: {Math.round(score * 100)}%
                          </Text>
                        ) : (
                          <View />
                        )}
                        {segUrl ? (
                          <TouchableOpacity
                            style={styles.segPlayBtn}
                            onPress={() => setSegmentPlayUrl(segUrl)}
                          >
                            <Ionicons name="play" size={12} color={colors.primary} />
                            <Text style={styles.segPlayText}>Nghe đoạn này</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* STEP 3: BIÊN BẢN TÓM TẮT & PHÊ DUYỆT */}
          {step === 3 && (
            <View style={styles.sectionStack}>
              {hasManagePermission && currentUploadId ? (
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={handleGenerateMinutes}
                  disabled={actionLoading === 'minutes'}
                >
                  {actionLoading === 'minutes' ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <>
                      <Ionicons name="sparkles" size={18} color="#FFF" />
                      <Text style={styles.primaryBtnText}>
                        {minutes.length > 0 ? 'Tạo lại Biên bản AI' : 'Sinh Biên bản Cuộc họp AI'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : null}

              {summaryText ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>✨ Tóm tắt nhanh</Text>
                  <Text style={styles.minuteBody}>{summaryText}</Text>
                </View>
              ) : null}

              {minutes.length === 0 ? (
                <EmptyState
                  icon="document-text-outline"
                  title="Chưa có biên bản cuộc họp"
                  description="Thư ký hoặc Chủ trì cần chạy bóc băng STT và nhấn Sinh Biên bản Cuộc họp AI."
                />
              ) : (
                minutes.map((m, idx) => (
                  <View key={String(m.id) || String(idx)} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardTitle}>{m.title || 'Biên bản cuộc họp'}</Text>
                      {m.status ? (
                        <Badge
                          label={m.status === 'completed' ? 'Hoàn thành' : m.status}
                          variant={m.status === 'completed' ? 'success' : 'primary'}
                        />
                      ) : null}
                    </View>

                    {m.participants ? (
                      <View style={styles.subBlock}>
                        <Text style={styles.subBlockTitle}>Thành phần tham dự</Text>
                        <Text style={styles.minuteBody}>{m.participants}</Text>
                      </View>
                    ) : null}

                    {m.summary ? (
                      <View style={styles.subBlock}>
                        <Text style={styles.subBlockTitle}>Tóm tắt nội dung</Text>
                        <Text style={styles.minuteBody}>{m.summary}</Text>
                      </View>
                    ) : null}

                    {m.keyDecisions ? (
                      <View style={styles.subBlock}>
                        <Text style={styles.subBlockTitle}>Quyết định then chốt</Text>
                        <Text style={styles.minuteBody}>{m.keyDecisions}</Text>
                      </View>
                    ) : null}

                    {m.conclusions ? (
                      <View style={styles.subBlock}>
                        <Text style={styles.subBlockTitle}>Kết luận</Text>
                        <Text style={styles.minuteBody}>{m.conclusions}</Text>
                      </View>
                    ) : null}

                    {m.content ? (
                      <View style={styles.subBlock}>
                        <Text style={styles.subBlockTitle}>Nội dung chi tiết</Text>
                        <Text style={styles.minuteBody}>{m.content}</Text>
                      </View>
                    ) : null}

                    {Array.isArray(m.actionItems) && m.actionItems.length > 0 ? (
                      <View style={styles.subBlock}>
                        <Text style={styles.subBlockTitle}>Đầu việc cần làm (Action Items)</Text>
                        <View style={{ gap: 8, marginTop: 6 }}>
                          {m.actionItems.map((act, i) => {
                            if (typeof act === 'string') {
                              return (
                                <Text key={i} style={styles.bulletText}>
                                  • {act}
                                </Text>
                              );
                            }
                            const item = act as MeetingActionItem;
                            return (
                              <View key={String(item.id) || i} style={styles.actionItemBox}>
                                <View style={styles.rowBetween}>
                                  <Text style={styles.actionDesc}>{item.description}</Text>
                                  {item.status ? (
                                    <Badge
                                      label={item.status === 'completed' ? 'Xong' : 'Chờ xử lý'}
                                      variant={item.status === 'completed' ? 'success' : 'warning'}
                                    />
                                  ) : null}
                                </View>
                                <View style={styles.actionMetaRow}>
                                  {item.personResponsible ? (
                                    <Text style={styles.fileMeta}>
                                      👤 {item.personResponsible}
                                    </Text>
                                  ) : null}
                                  {item.deadline ? (
                                    <Text style={styles.fileMeta}>
                                      📅 Hạn: {formatDate(item.deadline)}
                                    </Text>
                                  ) : null}
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      </View>
                    ) : null}
                  </View>
                ))
              )}

              <View style={styles.revisionActionsRow}>
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => setRevisionModal(true)}
                >
                  <Ionicons name="create-outline" size={18} color={colors.primary} />
                  <Text style={styles.outlineBtnText}>Yêu cầu chỉnh sửa biên bản</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {/* Modal mời thành viên */}
      <Modal visible={inviteModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Mời thành viên vào cuộc họp</Text>
              <TouchableOpacity onPress={() => setInviteModal(false)}>
                <Ionicons name="close" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Email thành viên *</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="name@example.com"
              placeholderTextColor={colors.input}
              autoCapitalize="none"
              keyboardType="email-address"
              value={inviteEmail}
              onChangeText={setInviteEmail}
            />

            <Text style={styles.inputLabel}>Vai trò cuộc họp</Text>
            <View style={styles.rolePickRow}>
              {(['Participant', 'Secretary', 'Manager'] as const).map((r) => {
                const active = inviteRole === r;
                return (
                  <TouchableOpacity
                    key={r}
                    style={[styles.roleChip, active && styles.roleChipActive]}
                    onPress={() => setInviteRole(r)}
                  >
                    <Text style={[styles.roleChipText, active && styles.roleChipTextActive]}>
                      {getMeetingRoleLabel(r)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleInviteMember}
              disabled={actionLoading === 'invite'}
            >
              {actionLoading === 'invite' ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Thêm thành viên</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal gửi yêu cầu chỉnh sửa biên bản */}
      <Modal visible={revisionModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Yêu cầu chỉnh sửa biên bản</Text>
              <TouchableOpacity onPress={() => setRevisionModal(false)}>
                <Ionicons name="close" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Nội dung đề xuất chỉnh sửa *</Text>
            <TextInput
              style={[styles.modalInput, styles.textArea]}
              placeholder="Nhập phần thông tin cần sửa hoặc bổ sung..."
              placeholderTextColor={colors.input}
              multiline
              numberOfLines={4}
              value={revisionContent}
              onChangeText={setRevisionContent}
            />

            {managers.length > 0 ? (
              <View style={{ marginBottom: 10 }}>
                <Text style={styles.inputLabel}>Chủ trì duyệt (Manager)</Text>
                <View style={styles.rolePickRow}>
                  {managers.map((m) => {
                    const active = selectedManagerId === m.userId;
                    return (
                      <TouchableOpacity
                        key={m.userId}
                        style={[styles.roleChip, active && styles.roleChipActive]}
                        onPress={() => setSelectedManagerId(m.userId)}
                      >
                        <Text style={[styles.roleChipText, active && styles.roleChipTextActive]} numberOfLines={1}>
                          {m.user?.fullName || m.fullName || m.user?.email}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {secretaries.length > 0 ? (
              <View style={{ marginBottom: 10 }}>
                <Text style={styles.inputLabel}>Thư ký tiếp nhận (Secretary)</Text>
                <View style={styles.rolePickRow}>
                  {secretaries.map((s) => {
                    const active = selectedSecretaryId === s.userId;
                    return (
                      <TouchableOpacity
                        key={s.userId}
                        style={[styles.roleChip, active && styles.roleChipActive]}
                        onPress={() => setSelectedSecretaryId(s.userId)}
                      >
                        <Text style={[styles.roleChipText, active && styles.roleChipTextActive]} numberOfLines={1}>
                          {s.user?.fullName || s.fullName || s.user?.email}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleSubmitRevision}
              disabled={actionLoading === 'revision'}
            >
              {actionLoading === 'revision' ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Gửi yêu cầu</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRevBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBar: {
    flexDirection: 'row',
    backgroundColor: colors.popover,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 6,
  },
  stepBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 8,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  stepBtnActive: {
    backgroundColor: colors.primary,
  },
  stepText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  stepTextActive: {
    color: colors.primaryForeground,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  sectionStack: {
    gap: 14,
  },
  card: {
    backgroundColor: colors.popover,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.foreground,
    marginBottom: 4,
  },
  metaLine: {
    fontSize: 13,
    color: colors.mutedForeground,
    marginTop: 4,
  },
  descText: {
    fontSize: 13,
    color: colors.foreground,
    marginTop: 8,
    lineHeight: 19,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  uploadedFileBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 10,
    padding: 12,
    gap: 10,
    marginTop: 10,
  },
  fileName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  fileMeta: {
    fontSize: 11,
    color: colors.mutedForeground,
    marginTop: 2,
  },
  mutedInfo: {
    fontSize: 13,
    color: colors.mutedForeground,
    marginTop: 8,
  },
  roleNote: {
    fontSize: 12,
    color: colors.mutedForeground,
    fontStyle: 'italic',
    marginTop: 10,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 12,
  },
  primaryBtnText: {
    color: colors.primaryForeground,
    fontSize: 14,
    fontWeight: '600',
  },
  smallAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  smallAddText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.foreground,
  },
  pName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  pEmail: {
    fontSize: 11,
    color: colors.mutedForeground,
  },
  resetPlayBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  resetPlayText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  aiActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  aiActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.popover,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  aiActionBtnPrimary: {
    backgroundColor: colors.primary,
  },
  aiActionText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  aiActionTextPrimary: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFF',
  },
  subTabRow: {
    flexDirection: 'row',
    backgroundColor: colors.secondary,
    borderRadius: 10,
    padding: 3,
  },
  subTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  subTabActive: {
    backgroundColor: colors.popover,
  },
  subTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  subTabTextActive: {
    color: colors.foreground,
  },
  transcriptCard: {
    backgroundColor: colors.popover,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  speakerName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  timeBadge: {
    fontSize: 11,
    color: colors.mutedForeground,
  },
  transcriptText: {
    fontSize: 14,
    color: colors.foreground,
    lineHeight: 20,
    marginTop: 6,
  },
  segmentCard: {
    backgroundColor: colors.popover,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  segPlayText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  subBlock: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  subBlockTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.foreground,
    marginBottom: 4,
  },
  minuteBody: {
    fontSize: 14,
    color: colors.foreground,
    lineHeight: 21,
    marginTop: 4,
  },
  bulletText: {
    fontSize: 13,
    color: colors.foreground,
    lineHeight: 20,
    marginTop: 3,
  },
  actionItemBox: {
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionDesc: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  actionMetaRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  revisionActionsRow: {
    marginTop: 4,
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.popover,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
  },
  outlineBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.popover,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.foreground,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.foreground,
    marginBottom: 14,
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  rolePickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  roleChip: {
    flex: 1,
    minWidth: 90,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  roleChipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  roleChipTextActive: {
    color: colors.primaryDark,
  },
});

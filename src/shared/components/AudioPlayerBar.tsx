import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import { colors } from '@/shared/theme/colors';
import { formatSeconds } from '@/shared/utils/format';

interface AudioPlayerBarProps {
  audioUrl?: string | null;
  title?: string;
  hideSkip?: boolean;
}

const RATES = [1.0, 1.25, 1.5, 2.0];

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({ audioUrl, title, hideSkip = false }) => {
  const [rateIndex, setRateIndex] = useState(0);
  const player = useAudioPlayer(audioUrl ? { uri: audioUrl } : null, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const prevUrlRef = useRef<string | null | undefined>(audioUrl);

  useEffect(() => {
    if (audioUrl && prevUrlRef.current !== audioUrl) {
      prevUrlRef.current = audioUrl;
      player.replace({ uri: audioUrl });
    }
  }, [audioUrl, player]);

  const togglePlay = async () => {
    if (!audioUrl) return;
    if (status.playing) {
      player.pause();
    } else {
      try {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
      } catch {
        // Bỏ qua nếu thiết bị không hỗ trợ đổi audio mode
      }
      if (
        status.didJustFinish ||
        (status.duration > 0 && status.currentTime >= status.duration - 0.15)
      ) {
        await player.seekTo(0);
      }
      player.play();
    }
  };

  const skipSeconds = (delta: number) => {
    if (!status.duration) return;
    const next = Math.max(0, Math.min(status.duration, status.currentTime + delta));
    player.seekTo(next);
  };

  const cycleRate = () => {
    const nextIdx = (rateIndex + 1) % RATES.length;
    setRateIndex(nextIdx);
    player.setPlaybackRate(RATES[nextIdx]);
  };

  const progress = status.duration > 0 ? Math.min(1, status.currentTime / status.duration) : 0;

  if (!audioUrl) {
    return (
      <View style={styles.emptyBox}>
        <Ionicons name="volume-mute-outline" size={18} color={colors.mutedForeground} />
        <Text style={styles.emptyText}>Chưa có đường dẫn file âm thanh</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {title ? (
        <View style={styles.titleRow}>
          <Ionicons name="musical-notes-outline" size={14} color={colors.primary} />
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        </View>
      ) : null}

      <View style={styles.controlsRow}>
        {!hideSkip && (
          <TouchableOpacity style={styles.skipBtn} onPress={() => skipSeconds(-10)}>
            <Ionicons name="play-back" size={16} color={colors.foreground} />
            <Text style={styles.skipLabel}>10s</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.playBtn} onPress={togglePlay} activeOpacity={0.85}>
          {status.isBuffering ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons
              name={status.playing ? 'pause' : 'play'}
              size={20}
              color="#FFFFFF"
            />
          )}
        </TouchableOpacity>

        {!hideSkip && (
          <TouchableOpacity style={styles.skipBtn} onPress={() => skipSeconds(10)}>
            <Ionicons name="play-forward" size={16} color={colors.foreground} />
            <Text style={styles.skipLabel}>10s</Text>
          </TouchableOpacity>
        )}

        <View style={styles.progressSection}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatSeconds(status.currentTime)}</Text>
            <Text style={styles.timeText}>{formatSeconds(status.duration)}</Text>
          </View>
        </View>

        {!hideSkip ? (
          <TouchableOpacity style={styles.rateBtn} onPress={cycleRate}>
            <Text style={styles.rateText}>{RATES[rateIndex]}x</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.replayBtn}
            onPress={() => {
              player.seekTo(0);
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="reload" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
  },
  emptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: colors.mutedForeground,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
    flex: 1,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  skipBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  skipLabel: {
    fontSize: 9,
    color: colors.mutedForeground,
    fontWeight: '600',
  },
  replayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EDF2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressSection: {
    flex: 1,
    marginHorizontal: 4,
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2563EB',
    borderRadius: 3,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 5,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.mutedForeground,
    fontVariant: ['tabular-nums'],
  },
  rateBtn: {
    backgroundColor: colors.secondary,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  rateText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondaryForeground,
  },
});

import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch, clearApiCache } from '../api/client.js';
import { API_BASE_URL } from '../config/env.js';
import { useAuth } from '../contexts/AuthContext.jsx';

function DoubleBufferedLiveImage({ uri, style }) {
  const [stableUri, setStableUri] = useState(uri || '');
  const [nextUri, setNextUri] = useState(uri || '');

  useEffect(() => {
    if (!uri) return;
    if (!stableUri) setStableUri(uri);
    if (uri !== nextUri) setNextUri(uri);
  }, [uri, nextUri, stableUri]);

  if (Platform.OS === 'web') {
    return (
      <View style={[style, { overflow: 'hidden', backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }]}>
        {!!uri && (
          <img
            src={uri}
            alt="Live student camera"
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          />
        )}
      </View>
    );
  }

  return (
    <View style={[style, { position: 'relative', overflow: 'hidden', backgroundColor: '#0f172a' }]}>
      {!!stableUri && (
        <Image
          source={{ uri: stableUri }}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' }}
          resizeMode="contain"
          fadeDuration={0}
        />
      )}
      {!!nextUri && nextUri !== stableUri && (
        <Image
          source={{ uri: nextUri }}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', opacity: 0.01 }}
          resizeMode="contain"
          fadeDuration={0}
          onLoadEnd={() => setStableUri(nextUri)}
        />
      )}
    </View>
  );
}

export default function AdminProctoringScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [sessions, setSessions] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyKey, setBusyKey] = useState('');
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef(null);

  const loadLiveSessions = useCallback(async (showSpinner = false) => {
    if (!token) return;
    if (showSpinner) setLoading(true);
    try {
      clearApiCache('/api/admin/proctor/live');
      const res = await apiFetch('/api/admin/proctor/live', { token });
      setSessions(Array.isArray(res?.sessions) ? res.sessions : []);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    loadLiveSessions(true);

    const wsBase = String(API_BASE_URL || '').replace(/^http/i, 'ws').replace(/\/$/, '');
    const connectWs = () => {
      if (!active) return;
      try {
        const ws = new WebSocket(`${wsBase}/ws/proctor?token=${encodeURIComponent(token)}`);
        wsRef.current = ws;
        ws.onopen = () => {
          if (active) setWsConnected(true);
        };
        ws.onmessage = (evt) => {
          if (!active) return;
          try {
            const msg = JSON.parse(evt.data);
            if (msg?.type === 'snapshot' && Array.isArray(msg.sessions)) {
              setSessions(msg.sessions);
              setLoading(false);
            } else if (msg?.type === 'frame' && msg.session) {
              setSessions((prev) => {
                const idx = prev.findIndex((x) => x.sessionKey === msg.session.sessionKey);
                if (idx >= 0) {
                  const copy = [...prev];
                  copy[idx] = msg.session;
                  return copy;
                }
                return [msg.session, ...prev];
              });
              setLoading(false);
            } else if (msg?.type === 'stop' && msg.sessionKey) {
              setSessions((prev) => prev.filter((x) => x.sessionKey !== msg.sessionKey));
            }
          } catch {}
        };
        ws.onclose = () => {
          if (active) {
            setWsConnected(false);
            setTimeout(connectWs, 2000);
          }
        };
        ws.onerror = () => {
          if (active) setWsConnected(false);
        };
      } catch {}
    };

    connectWs();

    // Backup HTTP sync (fast 1.5s when WebSocket is disconnected, 4s when connected)
    const backupInterval = setInterval(() => {
      loadLiveSessions(false);
    }, wsConnected ? 4000 : 1500);

    return () => {
      active = false;
      clearInterval(backupInterval);
      try {
        wsRef.current?.close();
      } catch {}
      wsRef.current = null;
    };
  }, [token, loadLiveSessions, wsConnected]);

  useEffect(() => {
    if (sessions.length > 0 && selectedIdx >= sessions.length) {
      setSelectedIdx(0);
    }
  }, [sessions.length, selectedIdx]);

  const handleToggleCopied = async (sess) => {
    try {
      setBusyKey(sess.sessionKey);
      const nextVal = !sess.flaggedCopied;
      await apiFetch('/api/admin/proctor/flag', {
        token,
        method: 'POST',
        body: { sessionKey: sess.sessionKey, flaggedCopied: nextVal },
      });
      setSessions((prev) =>
        prev.map((x) => (x.sessionKey === sess.sessionKey ? { ...x, flaggedCopied: nextVal } : x))
      );
    } catch (err) {
      Alert.alert('Error', err?.message || 'Could not update copied flag');
    } finally {
      setBusyKey('');
    }
  };

  const activeSession = sessions[selectedIdx] || sessions[0] || null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadLiveSessions(false);
            }}
          />
        }
      >
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/admin/dashboard'))} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>📹 Live Proctoring</Text>
          <View style={styles.livePill}>
            <Text style={styles.livePillText}>
              {wsConnected ? '⚡' : '●'} {sessions.length} LIVE
            </Text>
          </View>
        </View>

        <View style={styles.infoBanner}>
          <Text style={styles.infoText}>
            Real-time live camera stream while students attend a test. Zero video is saved to any database, and feeds disappear immediately upon submission.
          </Text>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={styles.loadingText}>Connecting to live proctoring stream...</Text>
          </View>
        ) : sessions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 36, marginBottom: 8 }}>📹</Text>
            <Text style={styles.emptyTitle}>No Live Tests Right Now</Text>
            <Text style={styles.emptySub}>
              When a student grants camera access and starts a mock test, their live video feed will appear here automatically.
            </Text>
          </View>
        ) : (
          <>
            {/* Student Selector Strip (One-by-One Monitoring) */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {sessions.map((s, idx) => {
                const isSelected = idx === selectedIdx;
                return (
                  <TouchableOpacity
                    key={s.sessionKey}
                    onPress={() => setSelectedIdx(idx)}
                    style={[
                      styles.studentChip,
                      isSelected && styles.studentChipActive,
                      s.flaggedCopied && styles.studentChipFlagged,
                    ]}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.studentChipText, isSelected && styles.studentChipTextActive]}>
                      {idx + 1}. {s.studentName} {s.flaggedCopied ? '🚩' : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Active Student One-by-One Clear Complete Live Video */}
            {activeSession && (
              <View style={[styles.sessionCard, activeSession.flaggedCopied && styles.sessionCardFlagged]}>
                <View style={styles.sessionHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.studentName}>{activeSession.studentName}</Text>
                    {!!activeSession.studentEmail && (
                      <Text style={styles.studentEmail}>{activeSession.studentEmail}</Text>
                    )}
                    <Text style={styles.testTitle}>{activeSession.testTitle}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <View style={[styles.switchBadge, activeSession.tabSwitchCount > 0 && styles.switchBadgeWarn]}>
                      <Text
                        style={[
                          styles.switchBadgeText,
                          activeSession.tabSwitchCount > 0 && styles.switchBadgeTextWarn,
                        ]}
                      >
                        Tabs: {activeSession.tabSwitchCount || 0}/3
                      </Text>
                    </View>
                    {activeSession.flaggedCopied && (
                      <View style={styles.copiedBadge}>
                        <Text style={styles.copiedBadgeText}>🚩 Marked as Copied</Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.videoFrameWrap}>
                  {!!activeSession.frameDataUri ? (
                    <DoubleBufferedLiveImage
                      uri={activeSession.frameDataUri}
                      style={styles.liveImage}
                    />
                  ) : (
                    <View style={styles.videoPlaceholder}>
                      <ActivityIndicator color="#4ade80" />
                      <Text style={{ color: '#cbd5e1', fontSize: 12, marginTop: 6 }}>Waiting for camera frame...</Text>
                    </View>
                  )}
                  <View style={styles.videoLiveTag}>
                    <Text style={styles.videoLiveTagText}>● LIVE STREAM</Text>
                  </View>
                </View>

                <View style={styles.actionsRow}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setSelectedIdx((prev) => (prev - 1 + sessions.length) % sessions.length)}
                      disabled={sessions.length <= 1}
                      style={[styles.navBtn, sessions.length <= 1 && { opacity: 0.4 }]}
                    >
                      <Text style={styles.navBtnText}>← Prev</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setSelectedIdx((prev) => (prev + 1) % sessions.length)}
                      disabled={sessions.length <= 1}
                      style={[styles.navBtn, sessions.length <= 1 && { opacity: 0.4 }]}
                    >
                      <Text style={styles.navBtnText}>Next →</Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    onPress={() => handleToggleCopied(activeSession)}
                    disabled={busyKey === activeSession.sessionKey}
                    style={[styles.flagBtn, activeSession.flaggedCopied && styles.unflagBtn]}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.flagBtnText}>
                      {busyKey === activeSession.sessionKey
                        ? 'Updating...'
                        : activeSession.flaggedCopied
                          ? '✓ Unmark Copied'
                          : '🚩 Mark as Copied'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { backgroundColor: '#e2e8f0', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  backBtnText: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  livePill: { backgroundColor: '#dcfce7', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: '#86efac' },
  livePillText: { fontSize: 11, fontWeight: '900', color: '#047857' },
  infoBanner: { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 12, padding: 12 },
  infoText: { fontSize: 12, color: '#1e3a8a', lineHeight: 17, fontWeight: '600' },
  centerBox: { paddingVertical: 60, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13.5, color: '#64748b', fontWeight: '600' },
  emptyCard: { backgroundColor: '#fff', borderRadius: 18, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 12.5, color: '#64748b', textAlign: 'center', marginTop: 6, lineHeight: 18 },
  studentChip: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  studentChipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  studentChipFlagged: { borderColor: '#ef4444' },
  studentChipText: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  studentChipTextActive: { color: '#ffffff' },
  sessionCard: { backgroundColor: '#fff', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#e2e8f0', gap: 12 },
  sessionCardFlagged: { borderColor: '#ef4444', borderWidth: 2, backgroundColor: '#fef2f2' },
  sessionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  studentName: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  studentEmail: { fontSize: 12, color: '#64748b' },
  testTitle: { fontSize: 12.5, fontWeight: '700', color: '#2563eb', marginTop: 3 },
  switchBadge: { backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  switchBadgeWarn: { backgroundColor: '#fef3c7' },
  switchBadgeText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  switchBadgeTextWarn: { color: '#92400e' },
  copiedBadge: { backgroundColor: '#dc2626', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  copiedBadgeText: { fontSize: 11, fontWeight: '800', color: '#fff' },
  videoFrameWrap: { position: 'relative', borderRadius: 14, overflow: 'hidden', backgroundColor: '#0f172a' },
  liveImage: { width: '100%', height: 340, backgroundColor: '#0f172a' },
  videoPlaceholder: { width: '100%', height: 340, alignItems: 'center', justifyContent: 'center' },
  videoLiveTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15,23,42,0.78)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  videoLiveTagText: { color: '#4ade80', fontSize: 10.5, fontWeight: '900' },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  navBtn: { backgroundColor: '#e2e8f0', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10 },
  navBtnText: { color: '#0f172a', fontSize: 12.5, fontWeight: '800' },
  flagBtn: { backgroundColor: '#dc2626', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  unflagBtn: { backgroundColor: '#475569' },
  flagBtnText: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
});

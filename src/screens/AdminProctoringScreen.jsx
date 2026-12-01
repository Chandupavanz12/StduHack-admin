import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch, clearApiCache } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function AdminProctoringScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyKey, setBusyKey] = useState('');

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
    loadLiveSessions(true);
    const interval = setInterval(() => {
      loadLiveSessions(false);
    }, 2000);
    return () => clearInterval(interval);
  }, [loadLiveSessions]);

  const handleToggleCopied = async (sess) => {
    try {
      setBusyKey(sess.sessionKey);
      const nextVal = !sess.flaggedCopied;
      await apiFetch('/api/admin/proctor/flag', {
        token,
        method: 'POST',
        body: { sessionKey: sess.sessionKey, flaggedCopied: nextVal },
      });
      await loadLiveSessions(false);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Could not update copied flag');
    } finally {
      setBusyKey('');
    }
  };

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
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>📹 Live Proctoring</Text>
          <View style={styles.livePill}>
            <Text style={styles.livePillText}>● {sessions.length} LIVE</Text>
          </View>
        </View>

        <View style={styles.infoBanner}>
          <Text style={styles.infoText}>
            Live camera feeds are streamed in memory only while students attend a test. Nothing is stored in the database, and feeds disappear immediately upon submission.
          </Text>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={styles.loadingText}>Checking active test sessions...</Text>
          </View>
        ) : sessions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 36, marginBottom: 8 }}>📹</Text>
            <Text style={styles.emptyTitle}>No Live Tests Right Now</Text>
            <Text style={styles.emptySub}>
              When a student grants camera access and starts a mock test, their live camera feed will appear here automatically.
            </Text>
          </View>
        ) : (
          sessions.map((s) => (
            <View key={s.sessionKey} style={[styles.sessionCard, s.flaggedCopied && styles.sessionCardFlagged]}>
              <View style={styles.sessionHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.studentName}>{s.studentName}</Text>
                  {!!s.studentEmail && <Text style={styles.studentEmail}>{s.studentEmail}</Text>}
                  <Text style={styles.testTitle}>{s.testTitle}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={[styles.switchBadge, s.tabSwitchCount > 0 && styles.switchBadgeWarn]}>
                    <Text style={[styles.switchBadgeText, s.tabSwitchCount > 0 && styles.switchBadgeTextWarn]}>
                      Tabs: {s.tabSwitchCount || 0}/3
                    </Text>
                  </View>
                  {s.flaggedCopied && (
                    <View style={styles.copiedBadge}>
                      <Text style={styles.copiedBadgeText}>🚩 Marked as Copied</Text>
                    </View>
                  )}
                </View>
              </View>

              {!!s.frameDataUri && (
                <Image
                  source={{ uri: s.frameDataUri }}
                  style={styles.liveImage}
                  resizeMode="contain"
                />
              )}

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  onPress={() => handleToggleCopied(s)}
                  disabled={busyKey === s.sessionKey}
                  style={[styles.flagBtn, s.flaggedCopied && styles.unflagBtn]}
                  activeOpacity={0.85}
                >
                  <Text style={styles.flagBtnText}>
                    {busyKey === s.sessionKey
                      ? 'Updating...'
                      : s.flaggedCopied
                        ? '✓ Unmark Copied'
                        : '🚩 Mark as Copied'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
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
  sessionCard: { backgroundColor: '#fff', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#e2e8f0', gap: 10 },
  sessionCardFlagged: { borderColor: '#ef4444', borderWidth: 2, backgroundColor: '#fef2f2' },
  sessionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  studentName: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  studentEmail: { fontSize: 12, color: '#64748b' },
  testTitle: { fontSize: 12.5, fontWeight: '700', color: '#2563eb', marginTop: 3 },
  switchBadge: { backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  switchBadgeWarn: { backgroundColor: '#fef3c7' },
  switchBadgeText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  switchBadgeTextWarn: { color: '#92400e' },
  copiedBadge: { backgroundColor: '#dc2626', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  copiedBadgeText: { fontSize: 11, fontWeight: '800', color: '#fff' },
  liveImage: { width: '100%', height: 220, borderRadius: 12, backgroundColor: '#0f172a' },
  actionsRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  flagBtn: { backgroundColor: '#dc2626', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  unflagBtn: { backgroundColor: '#475569' },
  flagBtnText: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
});

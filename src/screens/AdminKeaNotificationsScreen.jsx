import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function AdminKeaNotificationsScreen() {
  const { token } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const res = await apiFetch('/api/counseling/notifications', { token });
      setNotifications(Array.isArray(res?.notifications) ? res.notifications : []);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to load KEA notifications');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const checkNow = async () => {
    try {
      setChecking(true);
      if (Platform.OS !== 'web' && token) {
        try {
          const keaResp = await fetch('https://cetonline.karnataka.gov.in/kea/ugcet2027');
          if (keaResp.ok) {
            const html = await keaResp.text();
            if (html && html.length > 500) {
              await apiFetch('/api/counseling/sync-html', { token, method: 'POST', body: { html } });
            }
          }
        } catch (_) {}
      }
      await apiFetch('/api/counseling/refresh', { token, method: 'POST' });
      await load();
      Alert.alert('Checked KEA', 'Latest UGCET 2027 updates synced.');
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to check KEA');
    } finally {
      setChecking(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerCard}>
          <Text style={styles.title}>🎓 KEA UGCET 2027 Live Tracker</Text>
          <Text style={styles.sub}>
            Continuously tracking https://cetonline.karnataka.gov.in/kea/ugcet2027 and sending push notifications to students &amp; admins.
          </Text>
          <TouchableOpacity style={styles.btnCheck} onPress={checkNow} disabled={checking}>
            <Text style={styles.btnCheckText}>{checking ? 'Checking KEA...' : '🔄 Check KEA Now'}</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#059669" style={{ marginVertical: 40 }} />
        ) : notifications.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No KEA notifications captured yet.</Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {notifications.map((n) => (
              <View key={n._id || n.id} style={styles.card}>
                <Text style={styles.cardTitle}>{n.title}</Text>
                {!!n.summary && <Text style={styles.cardSummary}>{n.summary}</Text>}
                <Text style={styles.cardMeta}>
                  {n.category || 'UGCET'} • {new Date(n.uploadDate || n.created_at).toLocaleString()}
                </Text>
                {!!n.pdfUrl && (
                  <TouchableOpacity onPress={() => Linking.openURL(n.pdfUrl)} style={styles.linkBtn}>
                    <Text style={styles.linkBtnText}>Open Official Link / PDF →</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  headerCard: { backgroundColor: '#064e3b', borderRadius: 16, padding: 18, gap: 8 },
  title: { fontSize: 19, fontWeight: '900', color: '#fff' },
  sub: { fontSize: 12.5, color: '#d1fae5', lineHeight: 18 },
  btnCheck: {
    marginTop: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#10b981',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  btnCheckText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 24, alignItems: 'center' },
  emptyText: { color: '#64748b', fontSize: 14 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 5,
  },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: '#0f172a' },
  cardSummary: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  cardMeta: { fontSize: 11, color: '#64748b', fontWeight: '600' },
  linkBtn: { marginTop: 4, alignSelf: 'flex-start' },
  linkBtnText: { fontSize: 12.5, fontWeight: '800', color: '#059669' },
});

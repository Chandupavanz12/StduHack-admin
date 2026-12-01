import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';

const PLATFORMS = [
  { key: 'whatsapp', label: 'WhatsApp Group', icon: '💬', placeholder: 'https://chat.whatsapp.com/...' },
  { key: 'instagram', label: 'Instagram', icon: '📸', placeholder: 'https://instagram.com/...' },
  { key: 'youtube', label: 'YouTube Channel', icon: '📺', placeholder: 'https://youtube.com/@...' },
];

export default function AdminSocialMediaScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [selectedPlatform, setSelectedPlatform] = useState('whatsapp');
  const [links, setLinks] = useState({ whatsapp: '', instagram: '', youtube: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        setLoading(true);
        const res = await apiFetch('/api/admin/social-links', { token });
        if (res?.socialLinks) {
          setLinks({
            whatsapp: String(res.socialLinks.whatsapp || ''),
            instagram: String(res.socialLinks.instagram || ''),
            youtube: String(res.socialLinks.youtube || ''),
          });
        }
      } catch (err) {
        Alert.alert('Error', err?.message || 'Failed to load social links');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const handleSave = async (customLinks = null) => {
    try {
      setSaving(true);
      const payload = customLinks || links;
      const res = await apiFetch('/api/admin/social-links', {
        token,
        method: 'PUT',
        body: payload,
      });
      if (res?.socialLinks) {
        setLinks(res.socialLinks);
      }
      Alert.alert('Saved', 'Social media links updated successfully.');
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to save social links');
    } finally {
      setSaving(false);
    }
  };

  const activePlatform = PLATFORMS.find((p) => p.key === selectedPlatform) || PLATFORMS[0];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/admin/dashboard'))}
            style={styles.backBtn}
          >
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>🌐 Social Media</Text>
          <View style={{ width: 60 }} />
        </View>

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>
            Select a platform and add its link. Only platforms with a saved link will be displayed on the Student Profile page.
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#059669" style={{ marginVertical: 40 }} />
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.label}>1. Select Platform</Text>
              <View style={styles.platformRow}>
                {PLATFORMS.map((p) => {
                  const active = selectedPlatform === p.key;
                  return (
                    <TouchableOpacity
                      key={p.key}
                      onPress={() => setSelectedPlatform(p.key)}
                      style={[styles.platformBtn, active && styles.platformBtnActive]}
                    >
                      <Text style={{ fontSize: 16 }}>{p.icon}</Text>
                      <Text style={[styles.platformBtnText, active && styles.platformBtnTextActive]}>
                        {p.label.split(' ')[0]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, { marginTop: 14 }]}>
                2. {activePlatform.icon} {activePlatform.label} Link
              </Text>
              <TextInput
                style={styles.input}
                value={links[selectedPlatform]}
                onChangeText={(val) => setLinks((prev) => ({ ...prev, [selectedPlatform]: val }))}
                placeholder={activePlatform.placeholder}
                autoCapitalize="none"
                keyboardType="url"
              />

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <TouchableOpacity
                  onPress={() => handleSave()}
                  disabled={saving}
                  style={[styles.btnSave, { flex: 1 }, saving && { opacity: 0.6 }]}
                >
                  <Text style={styles.btnSaveText}>{saving ? 'Saving...' : 'Save Link'}</Text>
                </TouchableOpacity>
                {!!links[selectedPlatform] && (
                  <TouchableOpacity
                    onPress={() => {
                      const next = { ...links, [selectedPlatform]: '' };
                      setLinks(next);
                      handleSave(next);
                    }}
                    disabled={saving}
                    style={styles.btnClear}
                  >
                    <Text style={styles.btnClearText}>Remove</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.label}>Configured Links</Text>
              {PLATFORMS.map((p) => {
                const val = String(links[p.key] || '').trim();
                return (
                  <View key={p.key} style={styles.summaryRow}>
                    <Text style={{ fontSize: 18 }}>{p.icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.summaryTitle}>{p.label}</Text>
                      <Text style={styles.summaryUrl} numberOfLines={1}>
                        {val || 'Not added (hidden from students)'}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, val ? styles.statusActive : styles.statusEmpty]}>
                      <Text style={[styles.statusText, val ? styles.statusTextActive : styles.statusTextEmpty]}>
                        {val ? 'Visible' : 'Hidden'}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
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
  infoBox: { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 12, padding: 12 },
  infoText: { fontSize: 12.5, color: '#1e3a8a', lineHeight: 18, fontWeight: '600' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', gap: 10 },
  label: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  platformRow: { flexDirection: 'row', gap: 8 },
  platformBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  platformBtnActive: { backgroundColor: '#059669', borderColor: '#059669' },
  platformBtnText: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  platformBtnTextActive: { color: '#ffffff' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  btnSave: { backgroundColor: '#059669', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  btnSaveText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  btnClear: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  btnClearText: { color: '#dc2626', fontSize: 13.5, fontWeight: '800' },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  summaryTitle: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  summaryUrl: { fontSize: 11.5, color: '#64748b', marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusActive: { backgroundColor: '#dcfce7' },
  statusEmpty: { backgroundColor: '#f1f5f9' },
  statusText: { fontSize: 11, fontWeight: '800' },
  statusTextActive: { color: '#047857' },
  statusTextEmpty: { color: '#64748b' },
});

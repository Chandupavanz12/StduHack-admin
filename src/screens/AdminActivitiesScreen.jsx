import * as DocumentPicker from 'expo-document-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';

const EXAM_TABS = [
  { id: 'puc', label: 'PUC' },
  { id: 'kcet', label: 'KCET' },
  { id: 'neet', label: 'NEET' },
  { id: 'agri', label: 'Agri Practical' },
];

const EXAM_SUBJECTS = {
  puc: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  kcet: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  neet: ['Physics', 'Chemistry', 'Botany', 'Zoology'],
  agri: ['General'],
};

const ACCESS_MODES = [
  { id: 'free', label: 'Free' },
  { id: 'paid', label: 'Paid' },
  { id: 'partial', label: 'Partial (Free + Paid)' },
];

export default function AdminActivitiesScreen() {
  const { token } = useAuth();
  const router = useRouter();

  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedExam, setSelectedExam] = useState('puc');
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [benefitsText, setBenefitsText] = useState('');
  const [accessType, setAccessType] = useState('paid');
  const [originalPriceRupees, setOriginalPriceRupees] = useState('');
  const [priceRupees, setPriceRupees] = useState('');
  const [durationDays, setDurationDays] = useState('365');

  // Direct new content upload composer (no existing-catalog picker)
  const [itemType, setItemType] = useState('materials'); // 'materials' | 'pyqs' | 'videos' | 'tests'
  const [itemSubject, setItemSubject] = useState('Physics');
  const [itemTitle, setItemTitle] = useState('');
  const [itemUrl, setItemUrl] = useState('');
  const [itemIsFree, setItemIsFree] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [packageItems, setPackageItems] = useState([]);

  const loadAll = async () => {
    try {
      setLoading(true);
      const actRes = await apiFetch('/api/admin/activities', { token });
      setActivities(Array.isArray(actRes?.activities) ? actRes.activities : []);
    } catch (e) {
      Alert.alert('Error', e?.message || 'Failed to load activities');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [token]);

  const subjectsForExam = useMemo(() => EXAM_SUBJECTS[selectedExam] || ['General'], [selectedExam]);

  useEffect(() => {
    setItemSubject(subjectsForExam[0] || 'General');
    if (itemType === 'videos' && selectedExam !== 'puc' && selectedExam !== 'agri') {
      setItemType('materials');
    }
  }, [selectedExam]);

  const availableTypes = useMemo(() => {
    const base = [
      { id: 'materials', label: '📚 Study Material' },
      { id: 'pyqs', label: '📑 PYQ Paper' },
      { id: 'tests', label: '📝 Mock Test' },
    ];
    if (selectedExam === 'puc' || selectedExam === 'agri') {
      base.push({ id: 'videos', label: '🎥 Video Guidance' });
    }
    return base;
  }, [selectedExam]);

  const handleUploadPdf = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const file = result.assets[0];
      setUploadingFile(true);

      const formData = new FormData();
      formData.append('file', {
        uri: file.uri,
        name: file.name,
        type: file.mimeType || 'application/pdf',
      });

      const endpoint =
        itemType === 'pyqs'
          ? itemIsFree || accessType === 'free'
            ? '/api/admin/upload/pyq-public'
            : '/api/admin/upload/pyq-pdf'
          : itemIsFree || accessType === 'free'
            ? '/api/admin/upload/material-pdf'
            : '/api/admin/upload/material-private';

      const res = await apiFetch(endpoint, { token, method: 'POST', body: formData });
      const uploadedUrl = res?.url || res?.ref || '';
      setItemUrl(uploadedUrl);
      if (!itemTitle.trim() && file.name) {
        setItemTitle(file.name.replace(/\.pdf$/i, ''));
      }
      Alert.alert('Uploaded', 'File uploaded and attached.');
    } catch (err) {
      Alert.alert('Upload Failed', err?.message || 'Could not upload PDF');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleAddContentItem = () => {
    if (!itemTitle.trim()) {
      Alert.alert('Validation', 'Enter a Content Title (e.g. Physics Passing Notes).');
      return;
    }
    if ((itemType === 'materials' || itemType === 'pyqs' || itemType === 'videos') && !itemUrl.trim()) {
      Alert.alert(
        'Validation',
        itemType === 'videos' ? 'Enter a YouTube URL or Video ID.' : 'Upload a PDF file or enter its URL.'
      );
      return;
    }

    const newItem = {
      itemType,
      exam: selectedExam,
      itemId: Date.now(),
      subject: itemSubject || 'General',
      title: itemTitle.trim(),
      pdfUrl: itemType === 'videos' ? '' : itemUrl.trim(),
      youtubeUrl: itemType === 'videos' ? itemUrl.trim() : '',
      isFree: accessType === 'free' ? true : accessType === 'paid' ? false : Boolean(itemIsFree),
    };

    setPackageItems((prev) => [...prev, newItem]);
    setItemTitle('');
    setItemUrl('');
    setItemIsFree(false);
  };

  const removePackageItem = (idx) => {
    setPackageItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSubtitle('');
    setBenefitsText('');
    setAccessType('paid');
    setOriginalPriceRupees('');
    setPriceRupees('');
    setDurationDays('365');
    setPackageItems([]);
    setItemTitle('');
    setItemUrl('');
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Validation', 'Package / Activity Title is required.');
      return;
    }
    if (packageItems.length === 0) {
      Alert.alert('Validation', 'Upload and add at least 1 new content item to this package.');
      return;
    }

    const benefits = benefitsText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      exam: selectedExam,
      title: title.trim(),
      subtitle: subtitle.trim(),
      benefits,
      access_type: accessType,
      price_paise: accessType === 'free' ? 0 : Math.round(Number(priceRupees || 0) * 100),
      original_price_paise: accessType === 'free' ? 0 : Math.round(Number(originalPriceRupees || 0) * 100),
      duration_days: Number(durationDays || 365),
      items: packageItems,
      is_active: true,
    };

    try {
      setSaving(true);
      if (editingId) {
        await apiFetch(`/api/admin/activities/${editingId}`, { token, method: 'PUT', body: payload });
        Alert.alert('Updated', 'Activity package updated!');
      } else {
        await apiFetch('/api/admin/activities', { token, method: 'POST', body: payload });
        Alert.alert('Created', 'Activity package created and live in the selected exam!');
      }
      resetForm();
      await loadAll();
    } catch (e) {
      Alert.alert('Error', e?.message || 'Failed to save activity');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (act) => {
    setEditingId(act.id);
    setSelectedExam(String(act.exam || 'puc').toLowerCase());
    setTitle(act.title || '');
    setSubtitle(act.subtitle || '');
    setBenefitsText(Array.isArray(act.benefits) ? act.benefits.join('\n') : '');
    setAccessType(act.access_type || 'paid');
    setOriginalPriceRupees(act.original_price_paise ? String(Math.round(Number(act.original_price_paise) / 100)) : '');
    setPriceRupees(act.price_paise ? String(Math.round(Number(act.price_paise) / 100)) : '');
    setDurationDays(String(act.duration_days || 365));
    setPackageItems(Array.isArray(act.items) ? act.items : []);
  };

  const toggleActive = async (act) => {
    try {
      await apiFetch(`/api/admin/activities/${act.id}`, {
        token,
        method: 'PUT',
        body: { is_active: !act.is_active },
      });
      await loadAll();
    } catch (e) {
      Alert.alert('Error', e?.message || 'Failed to update activity status');
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Delete Activity', 'Delete this activity package?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiFetch(`/api/admin/activities/${id}`, { token, method: 'DELETE' });
            await loadAll();
          } catch (e) {
            Alert.alert('Error', e?.message || 'Failed to delete');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#0f172a', '#1e293b']} style={styles.heroHeader}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/admin/dashboard'))} style={styles.backBtn}>
              <Text style={styles.backBtnText}>← Back</Text>
            </TouchableOpacity>
            {editingId && (
              <TouchableOpacity onPress={resetForm} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel Edit</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.heroTitle}>🎯 Activity &amp; Package Creation</Text>
          <Text style={styles.heroSub}>
            Create Passing / Scoring Packages and upload fresh subject-wise materials, PYQs, videos &amp; tests directly.
          </Text>
        </LinearGradient>

        {/* Step 1: Exam & Package Details */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>1. Exam &amp; Package Details</Text>
          <View style={styles.pillRow}>
            {EXAM_TABS.map((ex) => (
              <TouchableOpacity
                key={ex.id}
                style={[styles.pill, selectedExam === ex.id && styles.pillActive]}
                onPress={() => {
                  setSelectedExam(ex.id);
                  setPackageItems([]);
                }}
              >
                <Text style={[styles.pillText, selectedExam === ex.id && styles.pillTextActive]}>
                  {ex.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            placeholder="Package Name (e.g. Passing Package, Scoring Package)"
            value={title}
            onChangeText={setTitle}
            placeholderTextColor="#94a3b8"
          />
          <TextInput
            style={styles.input}
            placeholder="Short Subtitle (e.g. Ensure your pass with complete prep)"
            value={subtitle}
            onChangeText={setSubtitle}
            placeholderTextColor="#94a3b8"
          />
          <TextInput
            style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
            placeholder="Package Benefits (one per line — shown clearly to students)"
            value={benefitsText}
            onChangeText={setBenefitsText}
            multiline
            placeholderTextColor="#94a3b8"
          />

          <Text style={styles.subLabel}>Access &amp; Pricing Mode</Text>
          <View style={styles.pillRow}>
            {ACCESS_MODES.map((m) => (
              <TouchableOpacity
                key={m.id}
                style={[styles.pill, accessType === m.id && styles.pillActive]}
                onPress={() => setAccessType(m.id)}
              >
                <Text style={[styles.pillText, accessType === m.id && styles.pillTextActive]}>
                  {m.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {accessType !== 'free' && (
            <View style={styles.rowTwo}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Other Price / MRP (₹)"
                value={originalPriceRupees}
                onChangeText={setOriginalPriceRupees}
                keyboardType="numeric"
                placeholderTextColor="#94a3b8"
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Our Price (₹)"
                value={priceRupees}
                onChangeText={setPriceRupees}
                keyboardType="numeric"
                placeholderTextColor="#94a3b8"
              />
              <TextInput
                style={[styles.input, { flex: 0.7 }]}
                placeholder="Days"
                value={durationDays}
                onChangeText={setDurationDays}
                keyboardType="numeric"
                placeholderTextColor="#94a3b8"
              />
            </View>
          )}
        </View>

        {/* Step 2: Upload New Content Directly */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>2. Upload New Package Content</Text>

          <Text style={styles.subLabel}>Content Type</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            {availableTypes.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[styles.pill, itemType === t.id && styles.pillActiveDark]}
                onPress={() => {
                  setItemType(t.id);
                  setItemUrl('');
                }}
              >
                <Text style={[styles.pillText, itemType === t.id && styles.pillTextActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.subLabel}>Subject</Text>
          <View style={styles.pillRow}>
            {subjectsForExam.map((sub) => (
              <TouchableOpacity
                key={sub}
                style={[styles.pill, itemSubject === sub && styles.pillActiveBlue]}
                onPress={() => setItemSubject(sub)}
              >
                <Text style={[styles.pillText, itemSubject === sub && styles.pillTextActive]}>
                  {sub}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            placeholder="Content Title (e.g. Chapter 1-5 Passing Notes)"
            value={itemTitle}
            onChangeText={setItemTitle}
            placeholderTextColor="#94a3b8"
          />

          {(itemType === 'materials' || itemType === 'pyqs') && (
            <View style={{ gap: 8 }}>
              <TouchableOpacity
                style={[styles.uploadBtn, uploadingFile && { opacity: 0.6 }]}
                onPress={handleUploadPdf}
                disabled={uploadingFile}
              >
                <Text style={styles.uploadBtnText}>
                  {uploadingFile ? 'Uploading PDF...' : itemUrl ? '✓ PDF Uploaded (Tap to Replace)' : '📄 Upload PDF File'}
                </Text>
              </TouchableOpacity>
              <TextInput
                style={styles.input}
                placeholder="Or paste PDF URL"
                value={itemUrl}
                onChangeText={setItemUrl}
                autoCapitalize="none"
                placeholderTextColor="#94a3b8"
              />
            </View>
          )}

          {itemType === 'videos' && (
            <TextInput
              style={styles.input}
              placeholder="YouTube Video URL or ID"
              value={itemUrl}
              onChangeText={setItemUrl}
              autoCapitalize="none"
              placeholderTextColor="#94a3b8"
            />
          )}

          {accessType === 'partial' && (
            <TouchableOpacity
              style={styles.partialToggleRow}
              onPress={() => setItemIsFree((v) => !v)}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a' }}>
                Mark this item as FREE inside Partial Package?
              </Text>
              <View style={[styles.freePaidChip, { backgroundColor: itemIsFree ? '#dcfce7' : '#fef3c7' }]}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: itemIsFree ? '#15803d' : '#b45309' }}>
                  {itemIsFree ? 'FREE' : 'PAID'}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.addItemBtn} onPress={handleAddContentItem}>
            <Text style={styles.addItemBtnText}>+ Add Content to Package</Text>
          </TouchableOpacity>

          {packageItems.length > 0 && (
            <View style={{ gap: 8, marginTop: 6 }}>
              <Text style={styles.subLabel}>Added Contents ({packageItems.length})</Text>
              {packageItems.map((it, idx) => (
                <View key={`${it.itemType}_${idx}`} style={styles.addedRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle} numberOfLines={1}>{it.title}</Text>
                    <Text style={styles.itemSub}>
                      {it.itemType.toUpperCase()} • {it.subject} • {it.isFree ? 'FREE' : 'PAID'}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => removePackageItem(idx)} style={styles.removeChip}>
                    <Text style={{ color: '#dc2626', fontSize: 12, fontWeight: '800' }}>Remove</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <TouchableOpacity
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={styles.saveBtnText}>
              {saving ? 'Saving...' : editingId ? 'Update Activity Package' : 'Publish Activity Package'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Existing Activities */}
        <Text style={styles.listHeader}>Published Activities ({activities.length})</Text>
        {loading ? (
          <ActivityIndicator size="small" color="#059669" />
        ) : (
          activities.map((act) => {
            const ourRs = Math.round(Number(act.price_paise || 0) / 100);
            const mrpRs = Math.round(Number(act.original_price_paise || 0) / 100);
            return (
              <View key={act.id} style={styles.existingCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.existingTitle}>{act.title}</Text>
                    <Text style={styles.existingMeta}>
                      {String(act.exam).toUpperCase()} • {act.access_type?.toUpperCase()} •{' '}
                      {act.access_type === 'free' ? 'FREE' : `${mrpRs > ourRs ? `MRP ₹${mrpRs} → ` : ''}₹${ourRs}`} •{' '}
                      {Array.isArray(act.items) ? act.items.length : 0} items
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => toggleActive(act)}
                    style={{
                      backgroundColor: act.is_active ? '#ecfdf5' : '#fef2f2',
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: act.is_active ? '#a7f3d0' : '#fecaca',
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: act.is_active ? '#059669' : '#b91c1c' }}>
                      {act.is_active ? 'Active' : 'Inactive'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                  <TouchableOpacity style={styles.editBtn} onPress={() => handleEdit(act)}>
                    <Text style={styles.editBtnText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.delBtn} onPress={() => handleDelete(act.id)}>
                    <Text style={styles.delBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  heroHeader: { borderRadius: 22, padding: 18, gap: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  backBtnText: { fontSize: 13, fontWeight: '800', color: '#ffffff' },
  cancelBtn: { backgroundColor: '#fee2e2', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  cancelBtnText: { fontSize: 12, fontWeight: '800', color: '#b91c1c' },
  heroTitle: { fontSize: 20, fontWeight: '900', color: '#ffffff' },
  heroSub: { fontSize: 12.5, color: '#cbd5e1', lineHeight: 18 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', gap: 12, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 8, elevation: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  subLabel: { fontSize: 11.5, fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.4 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0' },
  pillActive: { backgroundColor: '#059669', borderColor: '#059669' },
  pillActiveDark: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  pillActiveBlue: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  pillText: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  pillTextActive: { color: '#ffffff' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#f8fafc' },
  rowTwo: { flexDirection: 'row', gap: 8 },
  uploadBtn: { backgroundColor: '#ecfdf5', borderWidth: 1.5, borderColor: '#10b981', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  uploadBtnText: { color: '#059669', fontSize: 13.5, fontWeight: '800' },
  partialToggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  freePaidChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  addItemBtn: { backgroundColor: '#0f172a', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  addItemBtnText: { color: '#ffffff', fontSize: 13.5, fontWeight: '800' },
  addedRow: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#bbf7d0', backgroundColor: '#f0fdf4' },
  itemTitle: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  itemSub: { fontSize: 11, color: '#059669', fontWeight: '700' },
  removeChip: { backgroundColor: '#fef2f2', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  saveBtn: { backgroundColor: '#059669', paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 4 },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '900' },
  listHeader: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  existingCard: { backgroundColor: '#fff', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  existingTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  existingMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  editBtn: { backgroundColor: '#eff6ff', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  editBtnText: { color: '#2563eb', fontWeight: '800', fontSize: 12 },
  delBtn: { backgroundColor: '#fef2f2', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  delBtnText: { color: '#dc2626', fontWeight: '800', fontSize: 12 },
});

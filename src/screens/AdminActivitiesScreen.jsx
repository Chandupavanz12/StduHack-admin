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

const ACCESS_MODES = [
  { id: 'free', label: 'Free' },
  { id: 'paid', label: 'Paid' },
  { id: 'partial', label: 'Partial (Free + Paid)' },
];

export default function AdminActivitiesScreen() {
  const { token } = useAuth();
  const router = useRouter();

  const [catalog, setCatalog] = useState({ materials: [], pyqs: [], tests: [], videos: [] });
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedExam, setSelectedExam] = useState('puc');
  const [typeTab, setTypeTab] = useState('materials'); // 'materials' | 'tests' | 'pyqs' | 'videos'

  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [benefitsText, setBenefitsText] = useState('');
  const [accessType, setAccessType] = useState('paid');
  const [originalPriceRupees, setOriginalPriceRupees] = useState('');
  const [priceRupees, setPriceRupees] = useState('');
  const [durationDays, setDurationDays] = useState('365');
  const [selectedItems, setSelectedItems] = useState([]); // [{ itemType, exam, itemId, title, subject, isFree }]

  const loadAll = async () => {
    try {
      setLoading(true);
      const [catRes, actRes] = await Promise.all([
        apiFetch('/api/admin/bulk-plans/catalog', { token }),
        apiFetch('/api/admin/activities', { token }),
      ]);
      setCatalog({
        materials: Array.isArray(catRes?.materials) ? catRes.materials : [],
        pyqs: Array.isArray(catRes?.pyqs) ? catRes.pyqs : [],
        tests: Array.isArray(catRes?.tests) ? catRes.tests : [],
        videos: Array.isArray(catRes?.videos) ? catRes.videos : [],
      });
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

  const availableTypeTabs = useMemo(() => {
    const base = [
      { id: 'materials', label: '📚 Study Materials' },
      { id: 'tests', label: '📝 Mock Tests' },
      { id: 'pyqs', label: '📑 PYQs' },
    ];
    if (selectedExam === 'puc' || selectedExam === 'agri') {
      base.push({ id: 'videos', label: '🎥 Video Guidance' });
    }
    return base;
  }, [selectedExam]);

  useEffect(() => {
    if (typeTab === 'videos' && selectedExam !== 'puc' && selectedExam !== 'agri') {
      setTypeTab('materials');
    }
  }, [selectedExam, typeTab]);

  const filteredCatalogItems = useMemo(() => {
    const list = catalog[typeTab] || [];
    return list.filter((it) => String(it.exam || '').toLowerCase() === selectedExam);
  }, [catalog, typeTab, selectedExam]);

  const findSelected = (itemType, itemId) =>
    selectedItems.find((x) => x.itemType === itemType && Number(x.itemId) === Number(itemId));

  const toggleItem = (itemType, item) => {
    const itemId = Number(item.id);
    setSelectedItems((prev) => {
      const exists = prev.some((x) => x.itemType === itemType && Number(x.itemId) === itemId);
      if (exists) {
        return prev.filter((x) => !(x.itemType === itemType && Number(x.itemId) === itemId));
      }
      return [
        ...prev,
        {
          itemType,
          exam: selectedExam,
          itemId,
          title: item.title,
          subject: item.subject || 'General',
          isFree: accessType === 'free',
        },
      ];
    });
  };

  const toggleItemFree = (itemType, itemId) => {
    setSelectedItems((prev) =>
      prev.map((x) =>
        x.itemType === itemType && Number(x.itemId) === Number(itemId)
          ? { ...x, isFree: !x.isFree }
          : x
      )
    );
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
    setSelectedItems([]);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Validation', 'Package / Activity Title is required (e.g. Passing Package).');
      return;
    }
    if (selectedItems.length === 0) {
      Alert.alert('Validation', 'Select at least 1 Study Material, Mock Test, PYQ, or Video.');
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
      items: selectedItems,
      is_active: true,
    };

    try {
      setSaving(true);
      if (editingId) {
        await apiFetch(`/api/admin/activities/${editingId}`, { token, method: 'PUT', body: payload });
        Alert.alert('Updated', 'Activity package updated!');
      } else {
        await apiFetch('/api/admin/activities', { token, method: 'POST', body: payload });
        Alert.alert('Created', 'Activity package created and visible in the selected exam!');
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
    setSelectedItems(Array.isArray(act.items) ? act.items : []);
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
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Activity / Package Creation</Text>
          {editingId ? (
            <TouchableOpacity onPress={resetForm} style={styles.cancelBtn}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ width: 52 }} />
          )}
        </View>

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
                  setSelectedItems([]);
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
          />
          <TextInput
            style={styles.input}
            placeholder="Short Subtitle (e.g. Complete 30-day revision kit)"
            value={subtitle}
            onChangeText={setSubtitle}
          />
          <TextInput
            style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
            placeholder="Package Benefits (one per line — shown clearly to students)"
            value={benefitsText}
            onChangeText={setBenefitsText}
            multiline
          />

          <Text style={styles.subLabel}>Access &amp; Pricing Type</Text>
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
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Our Price (₹)"
                value={priceRupees}
                onChangeText={setPriceRupees}
                keyboardType="numeric"
              />
              <TextInput
                style={[styles.input, { flex: 0.8 }]}
                placeholder="Days"
                value={durationDays}
                onChangeText={setDurationDays}
                keyboardType="numeric"
              />
            </View>
          )}
        </View>

        {/* Step 2: Pick Content Items */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>2. Include Content ({selectedItems.length} selected)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            {availableTypeTabs.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[styles.pill, typeTab === t.id && styles.pillActiveBlue]}
                onPress={() => setTypeTab(t.id)}
              >
                <Text style={[styles.pillText, typeTab === t.id && styles.pillTextActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {loading ? (
            <ActivityIndicator size="small" color="#059669" style={{ marginVertical: 16 }} />
          ) : filteredCatalogItems.length === 0 ? (
            <Text style={styles.emptyText}>No items found for {selectedExam.toUpperCase()} in this category.</Text>
          ) : (
            <View style={{ gap: 8, maxHeight: 320 }}>
              <ScrollView nestedScrollEnabled showsVerticalScrollIndicator>
                {filteredCatalogItems.map((it) => {
                  const picked = findSelected(typeTab, it.id);
                  return (
                    <View key={`${typeTab}_${it.id}`} style={[styles.itemRow, picked && styles.itemRowSelected]}>
                      <TouchableOpacity
                        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                        onPress={() => toggleItem(typeTab, it)}
                      >
                        <View style={[styles.checkbox, picked && styles.checkboxActive]}>
                          {picked && <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>✓</Text>}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemTitle} numberOfLines={1}>{it.title}</Text>
                          <Text style={styles.itemSub}>{it.subject || 'General'}</Text>
                        </View>
                      </TouchableOpacity>

                      {picked && accessType === 'partial' && (
                        <TouchableOpacity
                          onPress={() => toggleItemFree(typeTab, it.id)}
                          style={[
                            styles.freePaidChip,
                            { backgroundColor: picked.isFree ? '#dcfce7' : '#fef3c7' },
                          ]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: picked.isFree ? '#15803d' : '#b45309' }}>
                            {picked.isFree ? 'FREE' : 'PAID'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <TouchableOpacity
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={styles.saveBtnText}>
              {saving ? 'Saving...' : editingId ? 'Update Activity Package' : 'Create Activity Package'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Step 3: Existing Activities */}
        <Text style={styles.listHeader}>Existing Activities ({activities.length})</Text>
        {activities.map((act) => {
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
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { backgroundColor: '#e2e8f0', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  backBtnText: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  headerTitle: { fontSize: 17, fontWeight: '900', color: '#0f172a' },
  cancelBtn: { backgroundColor: '#fee2e2', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  cancelBtnText: { fontSize: 12, fontWeight: '800', color: '#b91c1c' },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', gap: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  subLabel: { fontSize: 12, fontWeight: '800', color: '#475569', textTransform: 'uppercase' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0' },
  pillActive: { backgroundColor: '#059669', borderColor: '#059669' },
  pillActiveBlue: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  pillText: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  pillTextActive: { color: '#ffffff' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#f8fafc' },
  rowTwo: { flexDirection: 'row', gap: 8 },
  emptyText: { fontSize: 13, color: '#64748b', textAlign: 'center', paddingVertical: 16 },
  itemRow: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 6, backgroundColor: '#fff' },
  itemRowSelected: { borderColor: '#10b981', backgroundColor: '#f0fdf4' },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: '#94a3b8', alignItems: 'center', justifyContent: 'center' },
  checkboxActive: { backgroundColor: '#059669', borderColor: '#059669' },
  itemTitle: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  itemSub: { fontSize: 11, color: '#64748b' },
  freePaidChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  saveBtn: { backgroundColor: '#059669', paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 4 },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '900' },
  listHeader: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  existingCard: { backgroundColor: '#fff', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  existingTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  existingMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  editBtn: { backgroundColor: '#eff6ff', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  editBtnText: { color: '#2563eb', fontWeight: '800', fontSize: 12 },
  delBtn: { backgroundColor: '#fef2f2', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  delBtnText: { color: '#dc2626', fontWeight: '800', fontSize: 12 },
});


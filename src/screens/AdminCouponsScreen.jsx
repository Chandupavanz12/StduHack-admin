import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

function format12hParts(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return { text: '', ampm: 'PM' };
  const pad = (n) => String(n).padStart(2, '0');
  const h24 = dt.getHours();
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return {
    text: `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(h12)}:${pad(dt.getMinutes())}`,
    ampm,
  };
}

function format12hDisplay(d) {
  const parts = format12hParts(d);
  return parts.text ? `${parts.text} ${parts.ampm}` : '';
}

function parse12hParts(str, defaultAmPm = 'PM') {
  const clean = String(str || '').trim().replace('T', ' ');
  const m = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{1,2})(?:\s*(AM|PM))?$/i);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const h12 = Number(m[4]);
  const min = Number(m[5]);
  const ampm = (m[6] || defaultAmPm || 'PM').toUpperCase();
  if (h12 < 1 || h12 > 12 || min < 0 || min > 59) return null;
  let h24 = h12 % 12;
  if (ampm === 'PM') h24 += 12;
  const dt = new Date(year, month, day, h24, min, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export default function AdminCouponsScreen() {
  const { token } = useAuth();
  const [coupons, setCoupons] = useState([]);
  const [students, setStudents] = useState([]);
  const [plansCatalog, setPlansCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState('percentage'); // 'percentage' | 'amount'
  const [discountValue, setDiscountValue] = useState('20');
  const [maxUses, setMaxUses] = useState('10');
  const [validUntilStr, setValidUntilStr] = useState(
    () => format12hParts(new Date(Date.now() + 7 * 86400000)).text
  );
  const [validUntilAmPm, setValidUntilAmPm] = useState(
    () => format12hParts(new Date(Date.now() + 7 * 86400000)).ampm
  );
  const [studentScope, setStudentScope] = useState('global'); // 'global' | 'specific'
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');

  const [planScope, setPlanScope] = useState('global'); // 'global' | 'specific'
  const [selectedPlanKeys, setSelectedPlanKeys] = useState([]);
  const [planSearch, setPlanSearch] = useState('');

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      setError('');
      const [cRes, sRes, pRes] = await Promise.all([
        apiFetch('/api/admin/coupons', { token }),
        apiFetch('/api/admin/students', { token }),
        apiFetch('/api/admin/coupons/plans-catalog', { token }),
      ]);
      setCoupons(Array.isArray(cRes?.coupons) ? cRes.coupons : []);
      setStudents(Array.isArray(sRes?.students) ? sRes.students : []);
      setPlansCatalog(Array.isArray(pRes?.plans) ? pRes.plans : []);
    } catch (err) {
      setError(err?.message || 'Failed to load coupons data');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => {
      const n = String(s.name || '').toLowerCase();
      const e = String(s.email || '').toLowerCase();
      return n.includes(q) || e.includes(q);
    });
  }, [students, studentSearch]);

  const filteredPlans = useMemo(() => {
    const q = planSearch.trim().toLowerCase();
    if (!q) return plansCatalog;
    return plansCatalog.filter((p) => String(p.label || '').toLowerCase().includes(q));
  }, [plansCatalog, planSearch]);

  const toggleStudent = (id) => {
    const numId = Number(id);
    setSelectedStudentIds((prev) =>
      prev.includes(numId) ? prev.filter((x) => x !== numId) : [...prev, numId]
    );
  };

  const togglePlan = (key) => {
    setSelectedPlanKeys((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
    );
  };

  const handleCreate = async () => {
    setError('');
    if (!name.trim() || !code.trim()) {
      setError('Please enter both Coupon Name and Coupon Code.');
      return;
    }
    const val = Number(discountValue);
    if (!Number.isFinite(val) || val <= 0) {
      setError('Please enter a valid discount amount or percentage.');
      return;
    }
    if (discountType === 'percentage' && val > 100) {
      setError('Percentage discount cannot exceed 100%.');
      return;
    }
    const max = Math.floor(Number(maxUses));
    if (!Number.isFinite(max) || max < 1) {
      setError('Max students limit must be at least 1.');
      return;
    }
    const parsedExpiry = parse12hParts(validUntilStr, validUntilAmPm);
    if (!parsedExpiry) {
      setError('Please enter a valid expiry date/time in YYYY-MM-DD hh:mm AM/PM format.');
      return;
    }
    if (studentScope === 'specific' && selectedStudentIds.length === 0) {
      setError('Please select at least one student or switch Student Scope to Global.');
      return;
    }
    if (planScope === 'specific' && selectedPlanKeys.length === 0) {
      setError('Please select at least one plan or switch Plan Scope to Global.');
      return;
    }

    const allowedPlans = plansCatalog.filter((p) => selectedPlanKeys.includes(p.key));

    setSaving(true);
    try {
      await apiFetch('/api/admin/coupons', {
        token,
        method: 'POST',
        body: {
          name: name.trim(),
          code: code.trim().toUpperCase(),
          discountType,
          discountValue: val,
          validUntil: parsedExpiry.toISOString(),
          maxUses: max,
          studentScope,
          allowedStudentIds: studentScope === 'specific' ? selectedStudentIds : [],
          planScope,
          allowedPlans: planScope === 'specific' ? allowedPlans : [],
        },
      });
      setName('');
      setCode('');
      setSelectedStudentIds([]);
      setSelectedPlanKeys([]);
      loadAll();
      Alert.alert('Coupon Created', `Coupon ${code.trim().toUpperCase()} is now live.`);
    } catch (err) {
      setError(err?.message || 'Failed to create coupon');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c) => {
    try {
      await apiFetch(`/api/admin/coupons/${c.id}`, {
        token,
        method: 'PUT',
        body: { isActive: !c.isActive },
      });
      loadAll();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update coupon');
    }
  };

  const deleteCoupon = (c) => {
    Alert.alert('Delete Coupon', `Delete coupon "${c.code}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiFetch(`/api/admin/coupons/${c.id}`, { token, method: 'DELETE' });
            loadAll();
          } catch (err) {
            Alert.alert('Error', err?.message || 'Failed to delete coupon');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>🎟️ Create Coupon Code</Text>
          <Text style={styles.subtitle}>
            Offer flat or percentage discounts with student limits, expiry date, and student/plan targeting.
          </Text>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>Coupon Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Early Bird 25% Off"
            value={name}
            onChangeText={setName}
            placeholderTextColor="#94a3b8"
          />

          <Text style={styles.label}>Coupon Code</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. STUDY25"
            autoCapitalize="characters"
            value={code}
            onChangeText={(v) =
            placeholderTextColor="#94a3b8"
          > setCode(v.toUpperCase().replace(/\s+/g, ''))}
          />

          <Text style={styles.label}>Discount Type</Text>
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={[styles.toggleBtn, discountType === 'percentage' && styles.toggleBtnActive]}
              onPress={() => setDiscountType('percentage')}
            >
              <Text style={[styles.toggleText, discountType === 'percentage' && styles.toggleTextActive]}>
                % Percentage
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, discountType === 'amount' && styles.toggleBtnActive]}
              onPress={() => setDiscountType('amount')}
            >
              <Text style={[styles.toggleText, discountType === 'amount' && styles.toggleTextActive]}>
                ₹ Flat Amount
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>
                {discountType === 'percentage' ? 'Discount (%)' : 'Discount Amount (₹)'}
              </Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={discountValue}
                onChangeText={setDiscountValue}
                placeholder={discountType === 'percentage' ? '20' : '100'}
                placeholderTextColor="#94a3b8"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Max Students (FCFS)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={maxUses}
                onChangeText={setMaxUses}
                placeholder="e.g. 2"
                placeholderTextColor="#94a3b8"
              />
            </View>
          </View>

          <Text style={styles.label}>Valid Until (12-Hr: YYYY-MM-DD hh:mm)</Text>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              value={validUntilStr}
              onChangeText={setValidUntilStr}
              placeholder="2026-12-10 11:59"
              placeholderTextColor="#94a3b8"
            />
            {['AM', 'PM'].map((p) => (
              <TouchableOpacity
                key={p}
                onPress={() => setValidUntilAmPm(p)}
                style={[styles.ampmBtn, validUntilAmPm === p && styles.ampmBtnActive]}
              >
                <Text style={[styles.ampmText, validUntilAmPm === p && { color: '#fff' }]}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={[styles.rowGap, { marginTop: 6, flexWrap: 'wrap' }]}>
            {[
              { label: '+1 Day', days: 1 },
              { label: '+7 Days', days: 7 },
              { label: '+30 Days', days: 30 },
            ].map((preset) => (
              <TouchableOpacity
                key={preset.label}
                style={styles.presetChip}
                onPress={() => {
                  const p = format12hParts(new Date(Date.now() + preset.days * 86400000));
                  setValidUntilStr(p.text);
                  setValidUntilAmPm(p.ampm);
                }}
              >
                <Text style={styles.presetChipText}>{preset.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Student Eligibility</Text>
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={[styles.toggleBtn, studentScope === 'global' && styles.toggleBtnActive]}
              onPress={() => setStudentScope('global')}
            >
              <Text style={[styles.toggleText, studentScope === 'global' && styles.toggleTextActive]}>
                🌐 Global (All Students)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, studentScope === 'specific' && styles.toggleBtnActive]}
              onPress={() => setStudentScope('specific')}
            >
              <Text style={[styles.toggleText, studentScope === 'specific' && styles.toggleTextActive]}>
                👤 Specific Students ({selectedStudentIds.length})
              </Text>
            </TouchableOpacity>
          </View>

          {studentScope === 'specific' && (
            <View style={styles.selectorBox}>
              <TextInput
                style={styles.searchBox}
                placeholder="🔍 Search student by name or email..."
                value={studentSearch}
                onChangeText={setStudentSearch}
                placeholderTextColor="#94a3b8"
              />
              <ScrollView style={styles.scrollPicker} nestedScrollEnabled>
                {filteredStudents.length === 0 ? (
                  <Text style={styles.emptySmall}>No matching students found.</Text>
                ) : (
                  filteredStudents.map((s) => {
                    const checked = selectedStudentIds.includes(Number(s.id));
                    return (
                      <TouchableOpacity
                        key={s.id}
                        style={[styles.pickItem, checked && styles.pickItemActive]}
                        onPress={() => toggleStudent(s.id)}
                      >
                        <Text style={{ fontSize: 16 }}>{checked ? '☑️' : '⬜'}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pickName}>{s.name || 'Student'}</Text>
                          <Text style={styles.pickEmail}>{s.email}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            </View>
          )}

          <Text style={styles.label}>Applicable Plans</Text>
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={[styles.toggleBtn, planScope === 'global' && styles.toggleBtnActive]}
              onPress={() => setPlanScope('global')}
            >
              <Text style={[styles.toggleText, planScope === 'global' && styles.toggleTextActive]}>
                🌐 Global (All Plans)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, planScope === 'specific' && styles.toggleBtnActive]}
              onPress={() => setPlanScope('specific')}
            >
              <Text style={[styles.toggleText, planScope === 'specific' && styles.toggleTextActive]}>
                💳 Specific Plans ({selectedPlanKeys.length})
              </Text>
            </TouchableOpacity>
          </View>

          {planScope === 'specific' && (
            <View style={styles.selectorBox}>
              <TextInput
                style={styles.searchBox}
                placeholder="🔍 Search plan..."
                value={planSearch}
                onChangeText={setPlanSearch}
                placeholderTextColor="#94a3b8"
              />
              <ScrollView style={styles.scrollPicker} nestedScrollEnabled>
                {filteredPlans.length === 0 ? (
                  <Text style={styles.emptySmall}>No active plans found.</Text>
                ) : (
                  filteredPlans.map((p) => {
                    const checked = selectedPlanKeys.includes(p.key);
                    return (
                      <TouchableOpacity
                        key={p.key}
                        style={[styles.pickItem, checked && styles.pickItemActive]}
                        onPress={() => togglePlan(p.key)}
                      >
                        <Text style={{ fontSize: 16 }}>{checked ? '☑️' : '⬜'}</Text>
                        <Text style={styles.pickName}>{p.label}</Text>
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            </View>
          )}

          <TouchableOpacity
            style={[styles.createBtn, saving && { opacity: 0.6 }]}
            onPress={handleCreate}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.createBtnText}>+ Create Coupon</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Created Coupons ({coupons.length})</Text>
          {loading ? (
            <ActivityIndicator size="large" color="#059669" style={{ marginVertical: 20 }} />
          ) : coupons.length === 0 ? (
            <Text style={styles.emptySmall}>No coupons created yet.</Text>
          ) : (
            <View style={{ gap: 12, marginTop: 8 }}>
              {coupons.map((c) => (
                <View key={c.id} style={styles.couponCard}>
                  <View style={styles.couponTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.couponCode}>{c.code}</Text>
                      <Text style={styles.couponName}>{c.name}</Text>
                    </View>
                    <View style={styles.discountBadge}>
                      <Text style={styles.discountBadgeText}>
                        {c.discountType === 'percentage'
                          ? `${c.discountValue}% OFF`
                          : `₹${c.discountValue} OFF`}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.couponMeta}>
                    Used: {c.usedCount} / {c.maxUses} • Expires: {format12hDisplay(c.validUntil)}
                  </Text>
                  <Text style={styles.couponMeta}>
                    Students: {c.studentScope === 'global' ? 'Global' : `${c.allowedStudentIds.length} Selected`} • Plans:{' '}
                    {c.planScope === 'global' ? 'Global (All)' : `${c.allowedPlans.length} Selected`}
                  </Text>

                  {(c.isExpired || c.isExhausted) && (
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#b91c1c', marginTop: 2 }}>
                      {c.isExpired ? '⏰ Expired' : '🚫 Usage Limit Reached'}
                    </Text>
                  )}

                  <View style={[styles.rowGap, { marginTop: 8 }]}>
                    <TouchableOpacity
                      style={[
                        styles.statusPill,
                        { backgroundColor: c.isActive ? '#dcfce7' : '#fee2e2' },
                      ]}
                      onPress={() => toggleActive(c)}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: c.isActive ? '#15803d' : '#b91c1c' }}>
                        {c.isActive ? 'Active • Tap to Disable' : 'Inactive • Tap to Enable'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.deleteBtn} onPress={() => deleteCoupon(c)}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#dc2626' }}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
  },
  title: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 12.5, color: '#64748b', marginTop: 4, marginBottom: 10 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#334155', marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#fff',
  },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
  },
  toggleBtnActive: { backgroundColor: '#059669', borderColor: '#059669' },
  toggleText: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  toggleTextActive: { color: '#fff' },
  ampmBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },
  ampmBtnActive: { backgroundColor: '#0f172a' },
  ampmText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  presetChip: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  presetChipText: { fontSize: 11.5, fontWeight: '700', color: '#0369a1' },
  selectorBox: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 10,
    backgroundColor: '#f8fafc',
    gap: 8,
  },
  searchBox: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    backgroundColor: '#fff',
    color: '#0f172a',
  },
  scrollPicker: { maxHeight: 190 },
  pickItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  pickItemActive: { borderColor: '#059669', backgroundColor: '#ecfdf5' },
  pickName: { fontSize: 13, fontWeight: '700', color: '#0f172a', flex: 1 },
  pickEmail: { fontSize: 11.5, color: '#64748b' },
  emptySmall: { fontSize: 12.5, color: '#64748b', textAlign: 'center', paddingVertical: 12 },
  createBtn: {
    marginTop: 16,
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  createBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  errorBox: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  errorText: { color: '#b91c1c', fontSize: 13, fontWeight: '600' },
  couponCard: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#f8fafc',
  },
  couponTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  couponCode: { fontSize: 16, fontWeight: '900', color: '#0f172a', letterSpacing: 0.8 },
  couponName: { fontSize: 12.5, color: '#475569', fontWeight: '600' },
  discountBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  discountBadgeText: { fontSize: 12, fontWeight: '800', color: '#15803d' },
  couponMeta: { fontSize: 12, color: '#475569', marginTop: 2 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  deleteBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fee2e2',
  },
});

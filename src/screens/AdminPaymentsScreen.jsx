import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';

function formatINR(paise) {
  const n = Number(paise || 0) / 100;
  return `₹${n.toFixed(2)}`;
}

function formatRsAscii(paise) {
  const n = Number(paise || 0) / 100;
  return `Rs. ${n.toFixed(2)}`;
}

function formatDateAscii(dateVal) {
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const day = pad(d.getDate());
  const month = pad(d.getMonth() + 1);
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = pad(d.getMinutes());
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${day}/${month}/${year} ${pad(hours)}:${minutes} ${ampm}`;
}

function getPaymentMethod(p) {
  if (p.paymentMethod) return p.paymentMethod;
  const orderStr = String(p.orderId || '');
  if (orderStr.startsWith('ADMIN_') || String(p.planName || '').includes('(Admin Grant)')) {
    return 'Admin Grant';
  }
  if (orderStr.startsWith('free_') || p.status === 'free') {
    return 'Free / Promo';
  }
  if (p.paymentId || orderStr.startsWith('order_')) {
    return 'Razorpay';
  }
  return 'Online';
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function AdminPaymentsScreen() {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [timeFilter, setTimeFilter] = useState('Lifetime');
  const [examFilter, setExamFilter] = useState('All');

  const EXAM_THEMES = {
    puc: { bg: '#e0e7ff', border: '#c7d2fe', text: '#4338ca', label: 'PUC' },
    kcet: { bg: '#e0f2fe', border: '#bae6fd', text: '#0369a1', label: 'KCET' },
    neet: { bg: '#ffe4e6', border: '#fecdd3', text: '#be123c', label: 'NEET' },
    agri: { bg: '#dcfce7', border: '#bbf7d0', text: '#15803d', label: 'AGRI' },
    global: { bg: '#fef3c7', border: '#fde68a', text: '#b45309', label: 'GLOBAL' },
  };

  const filteredItems = useMemo(() => {
    let list = items;
    if (examFilter !== 'All') {
      list = list.filter((p) => String(p.exam || '').toLowerCase() === examFilter.toLowerCase());
    }
    if (timeFilter === 'Lifetime') return list;
    const now = new Date();
    return list.filter((p) => {
      const d = new Date(p.paidAt || p.createdAt);
      if (Number.isNaN(d.getTime())) return false;
      if (timeFilter === 'Today') {
        return d.getDate() === now.getDate() &&
          d.getMonth() === now.getMonth() &&
          d.getFullYear() === now.getFullYear();
      }
      if (timeFilter === 'This Month') {
        return d.getMonth() === now.getMonth() &&
          d.getFullYear() === now.getFullYear();
      }
      if (timeFilter === 'This Year') {
        return d.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [items, timeFilter, examFilter]);

  const paidExportRows = useMemo(() => {
    const base = selectedIds.length > 0
      ? filteredItems.filter((p) => selectedIds.includes(p.id))
      : filteredItems;
    return base.filter((p) => p.status === 'paid' || p.status === 'free');
  }, [filteredItems, selectedIds]);

  const totalPaid = useMemo(() => {
    return filteredItems
      .filter((p) => p.status === 'paid' || p.status === 'free')
      .reduce((sum, p) => sum + Number(p.amountPaise || 0), 0);
  }, [filteredItems]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await apiFetch('/api/admin/payments', { token });
      setItems(Array.isArray(res?.payments) ? res.payments : []);
    } catch (e) {
      setError(e?.message || 'Failed to load payments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const handleSelectOne = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredItems.length && filteredItems.length > 0) setSelectedIds([]);
    else setSelectedIds(filteredItems.map(i => i.id));
  };

  const buildExportRecords = () => {
    return paidExportRows.map((p, idx) => ({
      siNo: idx + 1,
      studentName: p.userName || 'Student',
      emailId: p.userEmail || '',
      purchasedPlan: p.planName || p.planCode || '',
      amountPaid: formatINR(p.amountPaise),
      amountPaidAscii: formatRsAscii(p.amountPaise),
      amountPaidVia: getPaymentMethod(p),
      paidDate: formatDateAscii(p.paidAt || p.createdAt),
    }));
  };

  const saveToAndroidFolder = async (fileName, mimeType, content, isBase64 = false) => {
    const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!permissions.granted) {
      return false;
    }
    const destUri = await FileSystem.StorageAccessFramework.createFileAsync(
      permissions.directoryUri,
      fileName,
      mimeType
    );
    await FileSystem.writeAsStringAsync(destUri, content, {
      encoding: isBase64 ? FileSystem.EncodingType.Base64 : FileSystem.EncodingType.UTF8,
    });
    Alert.alert('Downloaded', `"${fileName}" has been downloaded to your selected folder.`);
    return true;
  };

  const handleDownloadExcel = async () => {
    const records = buildExportRecords();
    if (records.length === 0) {
      Alert.alert('No Data', 'No paid subscriptions found for the selected filter.');
      return;
    }
    try {
      setExporting(true);
      const headers = ['SI No', 'Student Name', 'Email ID', 'Purchased Plan', 'Amount Paid', 'Amount Paid Via', 'Paid Date'];
      const csvLines = [
        headers.map(escapeCsvCell).join(','),
        ...records.map((r) => [
          r.siNo,
          r.studentName,
          r.emailId,
          r.purchasedPlan,
          r.amountPaidAscii,
          r.amountPaidVia,
          r.paidDate,
        ].map(escapeCsvCell).join(',')),
      ];
      const csvContent = csvLines.join('\r\n');
      const safePeriod = timeFilter.replace(/\s+/g, '_');
      const fileName = `StudyHack_Paid_Subscriptions_${safePeriod}_${Date.now()}.csv`;

      if (Platform.OS === 'web') {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        return;
      }

      if (Platform.OS === 'android') {
        await saveToAndroidFolder(fileName, 'text/csv', csvContent, false);
        return;
      }

      const fileUri = `${FileSystem.documentDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'Save Paid Subscriptions (Excel)',
          UTI: 'public.comma-separated-values-text',
        });
      } else {
        Alert.alert('Downloaded', `Saved to: ${fileUri}`);
      }
    } catch (err) {
      Alert.alert('Download Failed', err?.message || 'Could not download Excel file');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPdf = async () => {
    const records = buildExportRecords();
    if (records.length === 0) {
      Alert.alert('No Data', 'No paid subscriptions found for the selected filter.');
      return;
    }
    try {
      setExporting(true);
      const totalExportPaise = paidExportRows.reduce((sum, p) => sum + Number(p.amountPaise || 0), 0);
      const rowsHtml = records.map((r) => `
        <tr>
          <td>${r.siNo}</td>
          <td>${escapeHtml(r.studentName)}</td>
          <td>${escapeHtml(r.emailId)}</td>
          <td>${escapeHtml(r.purchasedPlan)}</td>
          <td style="font-weight:700;">${escapeHtml(r.amountPaid)}</td>
          <td>${escapeHtml(r.amountPaidVia)}</td>
          <td>${escapeHtml(r.paidDate)}</td>
        </tr>
      `).join('');

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>StudyHack Paid Subscriptions</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; color: #0f172a; }
              h1 { font-size: 20px; margin: 0 0 6px; color: #059669; }
              .meta { font-size: 12px; color: #475569; margin-bottom: 14px; }
              table { width: 100%; border-collapse: collapse; font-size: 11px; }
              th { background: #0f172a; color: #fff; text-align: left; padding: 8px; border: 1px solid #cbd5e1; }
              td { padding: 7px 8px; border: 1px solid #cbd5e1; }
              tr:nth-child(even) { background: #f8fafc; }
            </style>
          </head>
          <body>
            <h1>StudyHack — Paid Subscriptions Report</h1>
            <div class="meta">
              Period: <b>${escapeHtml(timeFilter)}</b> &nbsp;|&nbsp;
              Exam: <b>${escapeHtml(examFilter === 'All' ? 'All Exams' : examFilter.toUpperCase())}</b> &nbsp;|&nbsp;
              Records: <b>${records.length}</b> &nbsp;|&nbsp;
              Total Paid: <b>${escapeHtml(formatINR(totalExportPaise))}</b> &nbsp;|&nbsp;
              Generated: ${escapeHtml(formatDateAscii(new Date()))}
            </div>
            <table>
              <thead>
                <tr>
                  <th>SI No</th>
                  <th>Student Name</th>
                  <th>Email ID</th>
                  <th>Purchased Plan</th>
                  <th>Amount Paid</th>
                  <th>Amount Paid Via</th>
                  <th>Paid Date</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </body>
        </html>
      `;

      if (Platform.OS === 'web') {
        const win = window.open('', '_blank');
        if (win) {
          win.document.write(html);
          win.document.close();
          win.focus();
          win.print();
        } else {
          Alert.alert('Popup Blocked', 'Please allow popups to print or save as PDF.');
        }
        return;
      }

      const { uri } = await Print.printToFileAsync({ html });
      const safePeriod = timeFilter.replace(/\s+/g, '_');
      const fileName = `StudyHack_Paid_Subscriptions_${safePeriod}_${Date.now()}.pdf`;

      if (Platform.OS === 'android') {
        const base64Pdf = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        await saveToAndroidFolder(fileName, 'application/pdf', base64Pdf, true);
        return;
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Save Paid Subscriptions PDF',
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert('Downloaded', `PDF saved to: ${uri}`);
      }
    } catch (err) {
      Alert.alert('PDF Download Failed', err?.message || 'Could not download PDF');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteBulk = async () => {
    if (!selectedIds.length) return;
    Alert.alert('Delete', `Are you sure you want to delete ${selectedIds.length} payment record(s)?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            setBusy(true);
            await apiFetch('/api/admin/payments', {
              token,
              method: 'DELETE',
              body: { ids: selectedIds }
            });
            setSelectedIds([]);
            fetchData();
          } catch (err) {
            Alert.alert('Error', err.message || 'Deletion failed');
          } finally {
            setBusy(false);
          }
        }
      }
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>

        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>💰 Payments</Text>
              <Text style={styles.heroSubtitle}>Review transactions and track total revenue.</Text>
            </View>
            <View style={styles.revenueBox}>
              <Text style={styles.revenueLabel}>{timeFilter.toUpperCase()} REVENUE</Text>
              <Text style={styles.revenueValue}>{formatINR(totalPaid)}</Text>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }}>
            <View style={styles.filterRow}>
              {['Today', 'This Month', 'This Year', 'Lifetime'].map(tf => (
                <TouchableOpacity
                  key={tf}
                  style={[styles.filterChip, timeFilter === tf && styles.filterChipActive]}
                  onPress={() => setTimeFilter(tf)}
                >
                  <Text style={[styles.filterChipText, timeFilter === tf && styles.filterChipTextActive]}>{tf}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* Exam Filter Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
            <View style={styles.filterRow}>
              <Text style={styles.filterLabel}>EXAM:</Text>
              {['All', 'puc', 'kcet', 'neet', 'agri'].map(ex => (
                <TouchableOpacity
                  key={ex}
                  style={[styles.filterChip, examFilter === ex && styles.filterChipActive]}
                  onPress={() => setExamFilter(ex)}
                >
                  <Text style={[styles.filterChipText, examFilter === ex && styles.filterChipTextActive]}>
                    {ex === 'All' ? 'All Exams' : ex.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        {!!error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.exportCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.exportTitle}>Export Paid Subscriptions ({paidExportRows.length})</Text>
            <Text style={styles.exportSubtitle}>
              {selectedIds.length > 0 ? 'Exporting selected paid records' : `Filter: ${timeFilter} • ${examFilter === 'All' ? 'All Exams' : examFilter.toUpperCase()}`}
            </Text>
          </View>
          <View style={styles.exportBtnsRow}>
            <TouchableOpacity
              style={[styles.btnExportExcel, exporting && { opacity: 0.6 }]}
              onPress={handleDownloadExcel}
              disabled={exporting}
            >
              <Text style={styles.btnExportText}>{exporting ? '...' : '📊 Excel'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnExportPdf, exporting && { opacity: 0.6 }]}
              onPress={handleDownloadPdf}
              disabled={exporting}
            >
              <Text style={styles.btnExportText}>{exporting ? '...' : '📄 PDF'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.controlsRow}>
          <View style={styles.controlsLeft}>
            <TouchableOpacity style={styles.btnSelectAll} onPress={handleSelectAll}>
              <Text style={styles.btnSelectAllText}>{selectedIds.length === filteredItems.length && filteredItems.length > 0 ? 'Deselect All' : 'Select All'}</Text>
            </TouchableOpacity>
            {selectedIds.length > 0 && (
              <TouchableOpacity style={styles.btnDeleteBulk} onPress={handleDeleteBulk} disabled={busy}>
                <Text style={styles.btnDeleteBulkText}>{busy ? '...' : `Delete (${selectedIds.length})`}</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.countText}>Showing {filteredItems.length}</Text>
        </View>

        <View style={styles.card}>
          {loading ? (
            <ActivityIndicator size="large" color="#10b981" style={{ marginVertical: 40 }} />
          ) : filteredItems.length === 0 ? (
            <Text style={styles.emptyText}>No payments found in history.</Text>
          ) : (
            <View style={styles.list}>
              {filteredItems.map((p) => {
                const isSelected = selectedIds.includes(p.id);
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.paymentItem, isSelected && styles.paymentItemActive]}
                    onPress={() => handleSelectOne(p.id)}
                  >
                    <View style={styles.pHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pUser}>{p.userName}</Text>
                        <Text style={styles.pEmail}>{p.userEmail}</Text>

                        {/* Exam & Plan Info */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                          {(() => {
                            const ex = String(p.exam || 'agri').toLowerCase();
                            const theme = EXAM_THEMES[ex] || EXAM_THEMES.agri;
                            return (
                              <View style={[styles.examBadgePill, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                                <Text style={[styles.examBadgePillText, { color: theme.text }]}>
                                  {theme.label}
                                </Text>
                              </View>
                            );
                          })()}
                          <View style={styles.planBadge}>
                            <Text style={styles.planBadgeText}>{p.planName || p.planCode}</Text>
                          </View>
                        </View>

                        {/* Access Modules List */}
                        {Array.isArray(p.accessModules) && (
                          <Text style={styles.moduleAccessText}>
                            🔓 Access: {p.accessModules.includes('all') ? 'All Modules (Notes, Tests, PYQs)' : p.accessModules.join(', ')}
                          </Text>
                        )}
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.pAmount}>{formatINR(p.amountPaise)}</Text>
                        <View style={[
                          styles.statusBadge,
                          (p.status === 'paid' || p.status === 'free') && styles.statusBadgeSuccess,
                          p.status === 'revoked' && styles.statusBadgeRevoked,
                        ]}>
                          <Text style={[
                            styles.statusBadgeText,
                            (p.status === 'paid' || p.status === 'free') && styles.statusBadgeTextSuccess,
                            p.status === 'revoked' && styles.statusBadgeTextRevoked,
                          ]}>
                            {p.status}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.pDetails}>
                      <Text style={styles.pMeta}>PAID VIA: <Text style={styles.pMetaBold}>{getPaymentMethod(p)}</Text></Text>
                      <Text style={styles.pMeta}>ORDER: <Text style={styles.pMetaBold}>{p.orderId}</Text></Text>
                      {!!p.paymentId && <Text style={styles.pMeta}>TXNID: <Text style={styles.pMetaBold}>{p.paymentId}</Text></Text>}
                      <Text style={styles.pDate}>{new Date(p.paidAt || p.createdAt).toLocaleString()}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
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
  heroCard: { backgroundColor: '#10b981', borderRadius: 16, padding: 20 },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroTitle: { fontSize: 24, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  heroSubtitle: { fontSize: 12, color: '#ecfdf5' },
  revenueBox: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, alignItems: 'flex-end' },
  revenueLabel: { fontSize: 10, fontWeight: 'bold', color: '#ecfdf5', marginBottom: 2 },
  revenueValue: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  errorBox: { backgroundColor: '#fef2f2', borderColor: '#fecaca', borderWidth: 1, padding: 12, borderRadius: 8 },
  errorText: { color: '#b91c1c', fontSize: 14 },
  controlsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  controlsLeft: { flexDirection: 'row', gap: 8 },
  btnSelectAll: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  btnSelectAllText: { color: '#475569', fontSize: 12, fontWeight: 'bold' },
  btnDeleteBulk: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  btnDeleteBulkText: { color: '#dc2626', fontSize: 12, fontWeight: 'bold' },
  countText: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden' },
  emptyText: { textAlign: 'center', color: '#94a3b8', fontSize: 14, paddingVertical: 40 },
  list: { paddingVertical: 8 },
  paymentItem: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  paymentItemActive: { backgroundColor: '#f0fdf4' },
  pHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  pUser: { fontSize: 16, fontWeight: 'bold', color: '#1e293b' },
  pEmail: { fontSize: 12, color: '#64748b', marginTop: 2 },
  planBadge: { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginTop: 6 },
  planBadgeText: { fontSize: 10, fontWeight: 'bold', color: '#1d4ed8', textTransform: 'uppercase' },
  examBadgePill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  examBadgePillText: { fontSize: 9.5, fontWeight: '800' },
  moduleAccessText: { fontSize: 11, color: '#047857', marginTop: 4, fontWeight: '600' },
  statusBadgeRevoked: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  statusBadgeTextRevoked: { color: '#b91c1c' },
  filterLabel: { fontSize: 10, fontWeight: '800', color: '#ecfdf5', marginRight: 4, alignSelf: 'center' },
  pAmount: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  statusBadge: { backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginTop: 6, alignSelf: 'flex-end' },
  statusBadgeSuccess: { backgroundColor: '#ecfdf5', borderColor: '#d1fae5' },
  statusBadgeText: { fontSize: 10, fontWeight: 'bold', color: '#64748b', textTransform: 'uppercase' },
  statusBadgeTextSuccess: { color: '#047857' },
  pDetails: { marginTop: 12, gap: 4 },
  pMeta: { fontSize: 10, color: '#94a3b8' },
  pMetaBold: { color: '#475569', fontWeight: 'bold' },
  pDate: { fontSize: 10, color: '#64748b', fontWeight: '500', marginTop: 4 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 16 },
  filterChip: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  filterChipActive: { backgroundColor: '#fff', borderColor: '#fff' },
  filterChipText: { fontSize: 12, color: '#ecfdf5', fontWeight: '600' },
  filterChipTextActive: { color: '#10b981' },
  exportCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  exportTitle: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  exportSubtitle: { fontSize: 11, color: '#64748b', marginTop: 2 },
  exportBtnsRow: { flexDirection: 'row', gap: 8 },
  btnExportExcel: { backgroundColor: '#059669', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  btnExportPdf: { backgroundColor: '#2563eb', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  btnExportText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});

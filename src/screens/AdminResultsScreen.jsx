import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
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

const AUG_2026_CUTOFF_MS = new Date('2026-08-01T00:00:00.000Z').getTime();

function matchesRegFilter(dateVal, regFilter) {
  if (regFilter === 'all') return true;
  if (!dateVal) return false;
  const ms = new Date(dateVal).getTime();
  if (Number.isNaN(ms)) return false;
  if (regFilter === 'before_aug_2026') return ms < AUG_2026_CUTOFF_MS;
  if (regFilter === 'after_aug_2026') return ms >= AUG_2026_CUTOFF_MS;
  return true;
}

function escapeCsvCell(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function DropdownPicker({ label, value, options, onSelect }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => String(o.value) === String(value));
  return (
    <>
      <TouchableOpacity style={styles.dropBtn} onPress={() => setOpen(true)} activeOpacity={0.8}>
        <Text style={styles.dropBtnText} numberOfLines={1}>
          {selected ? selected.label : label}
        </Text>
        <Text style={styles.dropArrow}>▾</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalSheetTitle}>{label}</Text>
            <FlatList
              data={options}
              keyExtractor={(item) => String(item.value)}
              renderItem={({ item }) => {
                const isSelected = String(item.value) === String(value);
                return (
                  <TouchableOpacity
                    style={[styles.modalOption, isSelected && styles.modalOptionSelected]}
                    onPress={() => {
                      onSelect(item.value);
                      setOpen(false);
                    }}
                  >
                    <Text style={[styles.modalOptionText, isSelected && styles.modalOptionTextSelected]}>
                      {item.label}
                    </Text>
                    {isSelected && <Text style={styles.modalOptionCheck}>✓</Text>}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

export default function AdminResultsScreen() {
  const { token } = useAuth();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tests, setTests] = useState([]);
  const [testId, setTestId] = useState('');
  const [examFilter, setExamFilter] = useState('all'); // 'all' | 'puc' | 'kcet' | 'neet' | 'agri'
  const [regFilter, setRegFilter] = useState('all'); // 'all' | 'before_aug_2026' | 'after_aug_2026'
  const [attendanceFilter, setAttendanceFilter] = useState('all'); // 'all' | 'attended' | 'not_attended'
  const [searchQuery, setSearchQuery] = useState('');
  const [exportingType, setExportingType] = useState(null); // 'excel' | 'pdf' | null

  const [allStudents, setAllStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [resultsLimit, setResultsLimit] = useState(25);
  const [absentLimit, setAbsentLimit] = useState(25);

  useEffect(() => {
    setResultsLimit(25);
    setAbsentLimit(25);
  }, [testId, examFilter, regFilter, attendanceFilter, searchQuery]);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch('/api/admin/tests', { token });
        setTests(res.tests || []);
      } catch (err) {
        console.error(err);
      }
    })();
  }, [token]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const url = testId ? `/api/admin/results?testId=${encodeURIComponent(testId)}` : '/api/admin/results';
        const res = await apiFetch(url, { token });
        setResults(res.results || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, [token, testId]);

  useEffect(() => {
    if (!testId) {
      setAttendanceFilter('all');
      return;
    }
    if (allStudents.length > 0) return;
    (async () => {
      setStudentsLoading(true);
      try {
        const res = await apiFetch('/api/admin/students', { token });
        setAllStudents(res.students || []);
      } catch (err) {
        console.error(err);
      } finally {
        setStudentsLoading(false);
      }
    })();
  }, [token, testId, allStudents.length]);

  const filteredTests = useMemo(
    () =>
      examFilter === 'all'
        ? tests
        : tests.filter((t) => String(t.exam || 'agri').toLowerCase() === examFilter.toLowerCase()),
    [tests, examFilter]
  );

  const testOptions = useMemo(
    () => [
      { label: `All ${examFilter === 'all' ? 'Exams' : examFilter.toUpperCase()} Tests (Latest Results)`, value: '' },
      ...filteredTests.map((t) => {
        const ex = String(t.exam || 'agri').toUpperCase();
        const val = t.uniqueId || `${t.exam || 'agri'}_${t.id}`;
        return {
          label: t.displayTitle || `[${ex}] ${t.title}`,
          value: val,
        };
      }),
    ],
    [filteredTests, examFilter]
  );

  const selectedTestLabel = useMemo(() => {
    if (!testId) return `All ${examFilter === 'all' ? 'Exams' : examFilter.toUpperCase()} Tests`;
    const match = testOptions.find((o) => String(o.value) === String(testId));
    return match ? match.label : 'Selected Test';
  }, [testId, testOptions, examFilter]);

  const q = searchQuery.trim().toLowerCase();

  const filteredResults = useMemo(() => {
    return results.filter((r) => {
      if (!testId && examFilter !== 'all') {
        if (String(r.exam || 'agri').toLowerCase() !== examFilter.toLowerCase()) return false;
      }
      if (!matchesRegFilter(r.student_created_at || r.createdAt, regFilter)) return false;
      if (q) {
        const hay = `${r.student_name || ''} ${r.student_email || ''} ${r.test_title || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [results, testId, examFilter, regFilter, q]);

  const notAttended = useMemo(() => {
    if (!testId) return [];
    const attendedEmails = new Set(results.map((r) => String(r.student_email || '').toLowerCase()).filter(Boolean));
    return allStudents.filter((s) => {
      if (attendedEmails.has(String(s.email || '').toLowerCase())) return false;
      if (!matchesRegFilter(s.createdAt || s.created_at, regFilter)) return false;
      if (q) {
        const hay = `${s.name || ''} ${s.email || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [testId, results, allStudents, regFilter, q]);

  // Summary metrics
  const topScore = useMemo(() => {
    if (!filteredResults.length) return 0;
    return Math.max(...filteredResults.map((r) => Number(r.score || 0)));
  }, [filteredResults]);

  const avgAccuracy = useMemo(() => {
    if (!filteredResults.length) return 0;
    const sum = filteredResults.reduce((acc, r) => acc + Number(r.accuracy || 0), 0);
    return Math.round(sum / filteredResults.length);
  }, [filteredResults]);

  const regFilterLabel =
    regFilter === 'before_aug_2026'
      ? 'Registered Before Aug 2026'
      : regFilter === 'after_aug_2026'
        ? 'Registered After Aug 2026'
        : 'All Registration Dates';

  const saveFileDirectly = async ({ fileName, mimeType, content, isBase64 = false, bytes = null }) => {
    if (Platform.OS === 'web') {
      const blob = bytes
        ? new Blob([bytes], { type: mimeType })
        : new Blob([content], { type: `${mimeType};charset=utf-8;` });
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

    const FileSystem = require('expo-file-system/legacy');
    const Sharing = require('expo-sharing');
    const encoding = isBase64 ? FileSystem.EncodingType.Base64 : FileSystem.EncodingType.UTF8;
    if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
      try {
        const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (perm.granted) {
          const destUri = await FileSystem.StorageAccessFramework.createFileAsync(
            perm.directoryUri,
            fileName,
            mimeType
          );
          await FileSystem.writeAsStringAsync(destUri, content, { encoding });
          Alert.alert('Downloaded', `${fileName} saved to selected folder.`);
          return;
        }
      } catch (safErr) {
        console.warn('SAF save fallback:', safErr?.message || safErr);
      }
    }

    const fileUri = `${FileSystem.cacheDirectory}${fileName}`;
    await FileSystem.writeAsStringAsync(fileUri, content, { encoding });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fileUri, { mimeType, dialogTitle: `Save ${fileName}` });
    } else {
      Alert.alert('Saved', `File saved to: ${fileUri}`);
    }
  };

  const handleExportExcel = async () => {
    try {
      setExportingType('excel');
      const includeAttended = !testId || attendanceFilter !== 'not_attended';
      const includeNotAttended = !!testId && attendanceFilter !== 'attended';

      const headers = [
        'Attendance Status',
        'Rank',
        'Exam',
        'Test Title',
        'Student Name',
        'Email',
        'Registered Date',
        'Score',
        'Accuracy (%)',
        'Time Taken (s)',
        'Submitted Date',
      ];

      const rows = [headers.map(escapeCsvCell).join(',')];

      if (includeAttended) {
        filteredResults.forEach((r, idx) => {
          const regDate = r.student_created_at ? new Date(r.student_created_at).toLocaleDateString() : '-';
          const subDate = r.date ? new Date(r.date).toLocaleDateString() : '-';
          rows.push(
            [
              'Attended',
              testId ? `#${r.rank || idx + 1}` : '-',
              String(r.exam || 'agri').toUpperCase(),
              r.test_title || selectedTestLabel,
              r.student_name || 'Student',
              r.student_email || '',
              regDate,
              r.score ?? 0,
              r.accuracy ?? 0,
              r.time_taken_sec ?? 0,
              subDate,
            ]
              .map(escapeCsvCell)
              .join(',')
          );
        });
      }

      if (includeNotAttended) {
        notAttended.forEach((s) => {
          const regDate = s.createdAt || s.created_at ? new Date(s.createdAt || s.created_at).toLocaleDateString() : '-';
          rows.push(
            [
              'Did Not Attend',
              '-',
              examFilter === 'all' ? 'TEST' : examFilter.toUpperCase(),
              selectedTestLabel,
              s.name || 'Student',
              s.email || '',
              regDate,
              '-',
              '-',
              '-',
              '-',
            ]
              .map(escapeCsvCell)
              .join(',')
          );
        });
      }

      if (rows.length <= 1) {
        Alert.alert('No Data', 'There are no records matching the current filters to export.');
        return;
      }

      const csvContent = '\uFEFF' + rows.join('\r\n');
      const fileName = `results_${examFilter}_${regFilter}_${Date.now()}.csv`;
      await saveFileDirectly({ fileName, mimeType: 'text/csv', content: csvContent });
    } catch (err) {
      Alert.alert('Export Failed', err?.message || 'Failed to download Excel CSV file');
    } finally {
      setExportingType(null);
    }
  };

  const handleExportPdf = async () => {
    try {
      setExportingType('pdf');
      const includeAttended = !testId || attendanceFilter !== 'not_attended';
      const includeNotAttended = !!testId && attendanceFilter !== 'attended';

      if (
        (!includeAttended || filteredResults.length === 0) &&
        (!includeNotAttended || notAttended.length === 0)
      ) {
        Alert.alert('No Data', 'There are no records matching the current filters to export.');
        return;
      }

      const attendedRowsHtml = includeAttended
        ? filteredResults
            .map((r, idx) => {
              const regDate = r.student_created_at ? new Date(r.student_created_at).toLocaleDateString() : '—';
              const subDate = r.date ? new Date(r.date).toLocaleDateString() : '—';
              return `<tr>
                <td>${testId ? `#${r.rank || idx + 1}` : '—'}</td>
                <td>${escapeHtml(String(r.exam || 'agri').toUpperCase())}</td>
                <td>${escapeHtml(r.student_name || 'Student')}<br/><span class="sub">${escapeHtml(r.student_email || '')}</span></td>
                <td>${escapeHtml(regDate)}</td>
                <td class="num"><strong>${escapeHtml(r.score ?? 0)}</strong></td>
                <td class="num">${escapeHtml(r.accuracy ?? 0)}%</td>
                <td class="num">${escapeHtml(r.time_taken_sec ?? 0)}s</td>
                <td>${escapeHtml(subDate)}</td>
              </tr>`;
            })
            .join('')
        : '';

      const notAttendedRowsHtml = includeNotAttended
        ? notAttended
            .map((s, idx) => {
              const regDate = s.createdAt || s.created_at ? new Date(s.createdAt || s.created_at).toLocaleDateString() : '—';
              return `<tr>
                <td>${idx + 1}</td>
                <td>${escapeHtml(s.name || 'Student')}</td>
                <td>${escapeHtml(s.email || '')}</td>
                <td>${escapeHtml(regDate)}</td>
                <td><span class="absent">Did Not Attend</span></td>
              </tr>`;
            })
            .join('')
        : '';

      const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; padding: 24px; }
    h1 { margin: 0 0 4px; font-size: 20px; color: #0f172a; }
    .meta { font-size: 12px; color: #475569; margin-bottom: 16px; }
    .kpis { display: flex; gap: 12px; margin-bottom: 18px; }
    .kpi { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; }
    .kpi-label { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .kpi-val { font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 2px; }
    h2 { font-size: 15px; margin: 18px 0 8px; color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #0f172a; color: #ffffff; text-align: left; padding: 8px 6px; font-weight: 700; }
    td { padding: 7px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    tr:nth-child(even) td { background: #f8fafc; }
    .num { text-align: right; }
    .sub { font-size: 10px; color: #64748b; }
    .absent { color: #b91c1c; font-weight: 700; }
  </style>
</head>
<body>
  <h1>StudyHack — Test Results Report</h1>
  <div class="meta">
    <strong>Test:</strong> ${escapeHtml(selectedTestLabel)} &nbsp;|&nbsp;
    <strong>Filter:</strong> ${escapeHtml(regFilterLabel)} &nbsp;|&nbsp;
    <strong>Generated:</strong> ${escapeHtml(new Date().toLocaleString())}
  </div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Attended</div><div class="kpi-val">${includeAttended ? filteredResults.length : 0}</div></div>
    <div class="kpi"><div class="kpi-label">Did Not Attend</div><div class="kpi-val">${includeNotAttended ? notAttended.length : '—'}</div></div>
    <div class="kpi"><div class="kpi-label">Top Score</div><div class="kpi-val">${topScore}</div></div>
    <div class="kpi"><div class="kpi-label">Avg Accuracy</div><div class="kpi-val">${avgAccuracy}%</div></div>
  </div>
  ${
    includeAttended
      ? `<h2>Attended Students (${filteredResults.length})</h2>
         <table>
           <thead><tr><th>Rank</th><th>Exam</th><th>Student</th><th>Registered</th><th class="num">Score</th><th class="num">Accuracy</th><th class="num">Time</th><th>Submitted</th></tr></thead>
           <tbody>${attendedRowsHtml || '<tr><td colspan="8">No attended records match the filter.</td></tr>'}</tbody>
         </table>`
      : ''
  }
  ${
    includeNotAttended
      ? `<h2>Did Not Attend (${notAttended.length})</h2>
         <table>
           <thead><tr><th>#</th><th>Student Name</th><th>Email</th><th>Registered Date</th><th>Status</th></tr></thead>
           <tbody>${notAttendedRowsHtml || '<tr><td colspan="5">No absent students match the filter.</td></tr>'}</tbody>
         </table>`
      : ''
  }
</body>
</html>`;

      const Print = require('expo-print');
      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
      } else {
        const FileSystem = require('expo-file-system/legacy');
        const { uri } = await Print.printToFileAsync({ html });
        const base64 = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const fileName = `results_${examFilter}_${regFilter}_${Date.now()}.pdf`;
        await saveFileDirectly({
          fileName,
          mimeType: 'application/pdf',
          content: base64,
          isBase64: true,
        });
      }
    } catch (err) {
      Alert.alert('PDF Export Failed', err?.message || 'Failed to generate PDF report');
    } finally {
      setExportingType(null);
    }
  };

  const showAttendedSection = !testId || attendanceFilter !== 'not_attended';
  const showNotAttendedSection = !!testId && attendanceFilter !== 'attended';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Hero Header */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroBadge}>ANALYTICS &amp; EXPORTS</Text>
              <Text style={styles.heroTitle}>Test Results &amp; Rankings</Text>
              <Text style={styles.heroSubtitle}>
                Track performance, filter by registration date, and export Excel or PDF reports
              </Text>
            </View>
          </View>

          <View style={styles.exportRow}>
            <TouchableOpacity
              style={[styles.btnExportExcel, exportingType === 'excel' && styles.opacity60]}
              onPress={handleExportExcel}
              disabled={!!exportingType}
              activeOpacity={0.85}
            >
              <Text style={styles.btnExportExcelText}>
                {exportingType === 'excel' ? 'Preparing Excel...' : '📊 Download Excel (.csv)'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnExportPdf, exportingType === 'pdf' && styles.opacity60]}
              onPress={handleExportPdf}
              disabled={!!exportingType}
              activeOpacity={0.85}
            >
              <Text style={styles.btnExportPdfText}>
                {exportingType === 'pdf' ? 'Generating PDF...' : '📄 Download PDF Report'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Exam Filter Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }}>
            <View style={styles.filterRow}>
              {[
                { id: 'all', label: 'All Exams' },
                { id: 'puc', label: 'PUC (12th)' },
                { id: 'kcet', label: 'KCET' },
                { id: 'neet', label: 'NEET' },
                { id: 'agri', label: 'Agri Practical' },
              ].map((tab) => (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.filterChip, examFilter === tab.id && styles.filterChipActive]}
                  onPress={() => {
                    setExamFilter(tab.id);
                    setTestId('');
                  }}
                >
                  <Text style={[styles.filterChipText, examFilter === tab.id && styles.filterChipTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        {/* KPI Summary Grid */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { borderLeftColor: '#10b981' }]}>
            <Text style={styles.kpiLabel}>Attended</Text>
            <Text style={styles.kpiValue}>{filteredResults.length}</Text>
          </View>
          <View style={[styles.kpiCard, { borderLeftColor: '#ef4444' }]}>
            <Text style={styles.kpiLabel}>Did Not Attend</Text>
            <Text style={[styles.kpiValue, { color: testId ? '#dc2626' : '#94a3b8' }]}>
              {testId ? (studentsLoading ? '...' : notAttended.length) : '—'}
            </Text>
          </View>
          <View style={[styles.kpiCard, { borderLeftColor: '#4f46e5' }]}>
            <Text style={styles.kpiLabel}>Top Score</Text>
            <Text style={[styles.kpiValue, { color: '#4338ca' }]}>{topScore}</Text>
          </View>
          <View style={[styles.kpiCard, { borderLeftColor: '#0284c7' }]}>
            <Text style={styles.kpiLabel}>Avg Accuracy</Text>
            <Text style={[styles.kpiValue, { color: '#0369a1' }]}>{avgAccuracy}%</Text>
          </View>
        </View>

        {/* Filter & Search Card */}
        <View style={styles.card}>
          <View style={styles.cardBody}>
            <Text style={styles.label}>1. Select Test</Text>
            <DropdownPicker
              label="Select a test..."
              value={testId}
              options={testOptions}
              onSelect={(val) => setTestId(val)}
            />

            <Text style={[styles.label, { marginTop: 14 }]}>2. Student Registration Date Filter</Text>
            <View style={styles.pillRow}>
              {[
                { id: 'all', label: 'All Students' },
                { id: 'before_aug_2026', label: 'Before Aug 2026' },
                { id: 'after_aug_2026', label: 'After Aug 2026' },
              ].map((opt) => {
                const active = regFilter === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.regPill, active && styles.regPillActive]}
                    onPress={() => setRegFilter(opt.id)}
                  >
                    <Text style={[styles.regPillText, active && styles.regPillTextActive]}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {!!testId && (
              <>
                <Text style={[styles.label, { marginTop: 14 }]}>3. Attendance Status</Text>
                <View style={styles.pillRow}>
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'attended', label: `Attended (${filteredResults.length})` },
                    { id: 'not_attended', label: `Did Not Attend (${notAttended.length})` },
                  ].map((opt) => {
                    const active = attendanceFilter === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        style={[styles.regPill, active && styles.attPillActive]}
                        onPress={() => setAttendanceFilter(opt.id)}
                      >
                        <Text style={[styles.regPillText, active && styles.regPillTextActive]}>{opt.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={[styles.label, { marginTop: 14 }]}>Search Student or Test</Text>
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by student name, email, or test title..."
              placeholderTextColor="#94a3b8"
            />
          </View>
        </View>

        {/* Attended Results Table */}
        {showAttendedSection && (
          <View style={styles.card}>
            <View style={styles.cardBody}>
              <View style={styles.sectionHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Attended Students ({filteredResults.length})</Text>
                  <Text style={styles.hintText}>
                    {testId
                      ? `Ranked by score • ${regFilterLabel}`
                      : `Latest results across selected filters • ${regFilterLabel}`}
                  </Text>
                </View>
              </View>

              {loading ? (
                <ActivityIndicator size="large" color="#4f46e5" style={{ marginVertical: 24 }} />
              ) : filteredResults.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No attended results match the selected filters.</Text>
                </View>
              ) : (
                <ScrollView horizontal style={styles.tableScroll}>
                  <View style={styles.table}>
                    <View style={styles.tableRowHeader}>
                      {!!testId && <Text style={[styles.th, { width: 58 }]}>Rank</Text>}
                      <Text style={[styles.th, { width: 64 }]}>Exam</Text>
                      {!testId && <Text style={[styles.th, { width: 150 }]}>Test Title</Text>}
                      <Text style={[styles.th, { width: 165 }]}>Student</Text>
                      <Text style={[styles.th, { width: 92 }]}>Registered</Text>
                      <Text style={[styles.th, { width: 65 }]}>Score</Text>
                      <Text style={[styles.th, { width: 68 }]}>Acc.</Text>
                      <Text style={[styles.th, { width: 68 }]}>Time</Text>
                      <Text style={[styles.th, { width: 92 }]}>Submitted</Text>
                    </View>
                    {filteredResults.slice(0, resultsLimit).map((r, i) => {
                      const ex = String(r.exam || 'agri').toLowerCase();
                      const regDate = r.student_created_at
                        ? new Date(r.student_created_at).toLocaleDateString()
                        : '—';
                      return (
                        <View key={r.id || i} style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}>
                          {!!testId && (
                            <Text
                              style={[
                                styles.td,
                                { width: 58, fontWeight: '800', color: r.rank === 1 ? '#d97706' : '#1e293b' },
                              ]}
                            >
                              {r.rank === 1 ? '🥇 #1' : r.rank === 2 ? '🥈 #2' : r.rank === 3 ? '🥉 #3' : `#${r.rank}`}
                            </Text>
                          )}
                          <View style={{ width: 64, justifyContent: 'center' }}>
                            <View
                              style={[
                                styles.examBadgePill,
                                ex === 'puc' && { backgroundColor: '#e0e7ff', borderColor: '#c7d2fe' },
                                ex === 'kcet' && { backgroundColor: '#e0f2fe', borderColor: '#bae6fd' },
                                ex === 'neet' && { backgroundColor: '#ffe4e6', borderColor: '#fecdd3' },
                                ex === 'agri' && { backgroundColor: '#dcfce7', borderColor: '#bbf7d0' },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.examBadgePillText,
                                  ex === 'puc' && { color: '#4338ca' },
                                  ex === 'kcet' && { color: '#0369a1' },
                                  ex === 'neet' && { color: '#be123c' },
                                  ex === 'agri' && { color: '#15803d' },
                                ]}
                              >
                                {ex.toUpperCase()}
                              </Text>
                            </View>
                          </View>
                          {!testId && (
                            <Text style={[styles.td, { width: 150, fontWeight: '600' }]} numberOfLines={1}>
                              {r.test_title || 'Mock Test'}
                            </Text>
                          )}
                          <View style={{ width: 165, justifyContent: 'center' }}>
                            <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#0f172a' }} numberOfLines={1}>
                              {r.student_name}
                            </Text>
                            <Text style={{ fontSize: 10.5, color: '#64748b' }} numberOfLines={1}>
                              {r.student_email}
                            </Text>
                          </View>
                          <Text style={[styles.td, { width: 92, color: '#475569' }]}>{regDate}</Text>
                          <Text style={[styles.td, { width: 65, fontWeight: '800', color: '#059669' }]}>{r.score}</Text>
                          <Text style={[styles.td, { width: 68, fontWeight: '700' }]}>{r.accuracy}%</Text>
                          <Text style={[styles.td, { width: 68 }]}>{r.time_taken_sec}s</Text>
                          <Text style={[styles.td, { width: 92, color: '#475569' }]}>
                            {r.date ? new Date(r.date).toLocaleDateString() : '—'}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>
              )}
              {!loading && filteredResults.length > resultsLimit && (
                <TouchableOpacity
                  style={styles.loadMoreBtn}
                  onPress={() => setResultsLimit((n) => n + 25)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.loadMoreBtnText}>
                    Show 25 More ({filteredResults.length - resultsLimit} remaining)
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Did Not Attend Section */}
        {showNotAttendedSection && (
          <View style={styles.card}>
            <View style={styles.cardBody}>
              <View style={styles.missingHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.missingTitle}>Did Not Attend</Text>
                  <Text style={styles.missingSubtitle}>
                    {studentsLoading
                      ? 'Loading...'
                      : `${notAttended.length} students (${regFilterLabel}) have not attempted this test.`}
                  </Text>
                </View>
                <View style={styles.badgeMissing}>
                  <Text style={styles.badgeMissingText}>{notAttended.length} Absent</Text>
                </View>
              </View>

              {notAttended.length === 0 && !studentsLoading ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No absent students match the current filter.</Text>
                </View>
              ) : (
                <View style={styles.missingList}>
                  {notAttended.slice(0, absentLimit).map((s) => {
                    const regDate = s.createdAt || s.created_at
                      ? new Date(s.createdAt || s.created_at).toLocaleDateString()
                      : '—';
                    return (
                      <View key={s.id || s.email} style={styles.missingRow}>
                        <View style={styles.absentAvatar}>
                          <Text style={styles.absentAvatarText}>
                            {String(s.name || 'S').slice(0, 1).toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.missingName}>{s.name || 'Unnamed Student'}</Text>
                          <Text style={styles.missingEmail}>{s.email}</Text>
                        </View>
                        <View style={styles.regDateBadge}>
                          <Text style={styles.regDateBadgeText}>Reg: {regDate}</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
              {!studentsLoading && notAttended.length > absentLimit && (
                <TouchableOpacity
                  style={styles.loadMoreBtn}
                  onPress={() => setAbsentLimit((n) => n + 25)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.loadMoreBtnText}>
                    Show 25 More ({notAttended.length - absentLimit} remaining)
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f1f5f9' },
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  heroCard: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#0f172a',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 4,
  },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  heroBadge: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#38bdf8',
    letterSpacing: 1,
    marginBottom: 4,
  },
  heroTitle: { fontSize: 21, fontWeight: '900', color: '#ffffff' },
  heroSubtitle: { fontSize: 12.5, color: '#cbd5e1', marginTop: 3, lineHeight: 18 },
  exportRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  btnExportExcel: {
    flex: 1,
    backgroundColor: '#059669',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnExportExcelText: { color: '#ffffff', fontWeight: '800', fontSize: 12.5 },
  btnExportPdf: {
    flex: 1,
    backgroundColor: '#2563eb',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnExportPdfText: { color: '#ffffff', fontWeight: '800', fontSize: 12.5 },
  opacity60: { opacity: 0.6 },

  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  filterChipActive: { backgroundColor: '#ffffff', borderColor: '#ffffff' },
  filterChipText: { fontSize: 12, fontWeight: '800', color: '#e2e8f0' },
  filterChipTextActive: { color: '#0f172a' },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 13,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 },
  kpiValue: { fontSize: 22, fontWeight: '900', color: '#0f172a', marginTop: 4 },

  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardBody: { padding: 16 },
  label: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#334155',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  regPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  regPillActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  attPillActive: { backgroundColor: '#4f46e5', borderColor: '#4f46e5' },
  regPillText: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  regPillTextActive: { color: '#ffffff' },
  searchInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },

  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  hintText: { fontSize: 12, color: '#64748b', marginTop: 2 },
  emptyBox: {
    paddingVertical: 20,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    alignItems: 'center',
  },
  emptyText: { color: '#64748b', fontWeight: '600', textAlign: 'center' },

  tableScroll: { marginTop: 4 },
  table: { borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0' },
  tableRowHeader: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  th: { fontSize: 11.5, fontWeight: '800', color: '#ffffff', textTransform: 'uppercase' },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  tableRowAlt: { backgroundColor: '#f8fafc' },
  td: { fontSize: 12.5, color: '#1e293b' },
  examBadgePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  examBadgePillText: { fontSize: 10, fontWeight: '900' },

  missingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  missingTitle: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  missingSubtitle: { fontSize: 12, color: '#64748b', marginTop: 2 },
  badgeMissing: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  badgeMissingText: { fontSize: 12, fontWeight: '800', color: '#dc2626' },
  missingList: { gap: 8 },
  missingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  absentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  absentAvatarText: { fontSize: 14, fontWeight: '900', color: '#b91c1c' },
  missingName: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  missingEmail: { fontSize: 11.5, color: '#64748b', marginTop: 1 },
  regDateBadge: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  regDateBadgeText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  loadMoreBtn: {
    marginTop: 12,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#c7d2fe',
    alignItems: 'center',
  },
  loadMoreBtnText: { fontSize: 13, fontWeight: '800', color: '#4338ca' },

  dropBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 14,
    height: 46,
  },
  dropBtnText: { fontSize: 13.5, color: '#0f172a', fontWeight: '600', flex: 1 },
  dropArrow: { fontSize: 14, color: '#64748b', marginLeft: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '65%',
    paddingBottom: 24,
  },
  modalSheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  modalOptionSelected: { backgroundColor: '#eff6ff' },
  modalOptionText: { fontSize: 14.5, color: '#334155' },
  modalOptionTextSelected: { color: '#1d4ed8', fontWeight: '700' },
  modalOptionCheck: { fontSize: 16, color: '#2563eb', fontWeight: 'bold' },
});

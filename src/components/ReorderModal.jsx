import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

export default function ReorderModal({
  visible,
  title = 'Reorder Items',
  items = [],
  saving = false,
  onClose,
  onSave,
}) {
  const [ordered, setOrdered] = useState([]);
  const [inputs, setInputs] = useState({});

  useEffect(() => {
    if (visible) {
      const list = Array.isArray(items) ? [...items] : [];
      setOrdered(list);
      const map = {};
      list.forEach((it, idx) => {
        map[String(it.id)] = String(idx + 1);
      });
      setInputs(map);
    }
  }, [visible, items]);

  const syncInputs = (list) => {
    const map = {};
    list.forEach((it, idx) => {
      map[String(it.id)] = String(idx + 1);
    });
    setInputs(map);
  };

  const moveBy = (idx, delta) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= ordered.length) return;
    const copy = [...ordered];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setOrdered(copy);
    syncInputs(copy);
  };

  const moveToPosition = (idx, rawPos) => {
    const parsed = parseInt(String(rawPos || ''), 10);
    if (!Number.isFinite(parsed)) {
      syncInputs(ordered);
      return;
    }
    const targetIdx = Math.max(0, Math.min(ordered.length - 1, parsed - 1));
    if (targetIdx === idx) {
      syncInputs(ordered);
      return;
    }
    const copy = [...ordered];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    setOrdered(copy);
    syncInputs(copy);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.sub}>Type an order number (e.g. 1) or use ↑ / ↓ arrows, then Save Order.</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.list} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
            {ordered.length === 0 ? (
              <Text style={styles.empty}>No items to reorder.</Text>
            ) : (
              ordered.map((it, idx) => (
                <View key={String(it.id)} style={styles.row}>
                  <View style={styles.posBox}>
                    <TextInput
                      style={styles.posInput}
                      keyboardType="numeric"
                      value={inputs[String(it.id)] ?? String(idx + 1)}
                      onChangeText={(val) => setInputs((prev) => ({ ...prev, [String(it.id)]: val }))}
                      onSubmitEditing={() => moveToPosition(idx, inputs[String(it.id)])}
                      onBlur={() => moveToPosition(idx, inputs[String(it.id)])}
                      selectTextOnFocus
                    />
                  </View>

                  <View style={styles.info}>
                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {it.title || it.name || `Item #${it.id}`}
                    </Text>
                    {!!it.subject && <Text style={styles.itemSub}>{it.subject}</Text>}
                  </View>

                  <View style={styles.arrows}>
                    <TouchableOpacity
                      style={[styles.arrowBtn, idx === 0 && styles.arrowDisabled]}
                      disabled={idx === 0}
                      onPress={() => moveBy(idx, -1)}
                    >
                      <Text style={styles.arrowText}>↑</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.arrowBtn, idx === ordered.length - 1 && styles.arrowDisabled]}
                      disabled={idx === ordered.length - 1}
                      onPress={() => moveBy(idx, 1)}
                    >
                      <Text style={styles.arrowText}>↓</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={saving}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, (saving || ordered.length === 0) && { opacity: 0.6 }]}
              disabled={saving || ordered.length === 0}
              onPress={() => onSave?.(ordered)}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveText}>💾 Save Order</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    backgroundColor: '#fff',
    borderRadius: 20,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10,
  },
  title: { fontSize: 17, fontWeight: '900', color: '#0f172a' },
  sub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 14, fontWeight: '800', color: '#475569' },
  list: { padding: 14 },
  empty: { textAlign: 'center', color: '#64748b', paddingVertical: 24, fontSize: 13 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 10,
  },
  posBox: { width: 46 },
  posInput: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#4f46e5',
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 13.5,
    fontWeight: '800',
    color: '#4f46e5',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  info: { flex: 1 },
  itemTitle: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  itemSub: { fontSize: 11.5, color: '#64748b', marginTop: 2 },
  arrows: { flexDirection: 'row', gap: 6 },
  arrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#eef2ff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#c7d2fe',
  },
  arrowDisabled: { opacity: 0.35 },
  arrowText: { fontSize: 15, fontWeight: '900', color: '#4338ca' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
  },
  cancelText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#4f46e5',
  },
  saveText: { fontSize: 13, fontWeight: '800', color: '#fff' },
});

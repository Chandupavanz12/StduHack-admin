import React, { useEffect, useState } from 'react';
import { Alert, Image, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function AdminCRUDPage({
  title,
  apiEndpoint,
  endpointPath = null,
  responseKey = null,
  updateEndpointPath = null,
  deleteEndpointPath = null,
  fields,
  initialForm = {},
  disableCreate = false,
  fileUploadField = null,
  listTransform = (r) => r,
  formTransform = (data) => data,
  customCreateHandler = null,
  customUpdateHandler = null,
  onEdit = null,
  onEditModal = null,
  renderItemActions = null,
  onFormChange = null,
  onAfterSubmit = null,
  onCancelEdit = null,
}) {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const epPath = endpointPath || apiEndpoint;
  const resKey = responseKey || apiEndpoint;
  const updPath = updateEndpointPath || epPath;
  const delPath = deleteEndpointPath || epPath;

  const buildUrlWithId = (basePath, id) => {
    if (!basePath) return '';
    if (basePath.includes('?')) {
      const [path, query] = basePath.split('?');
      return `/api/admin/${path}/${id}?${query}`;
    }
    return `/api/admin/${basePath}/${id}`;
  };

  const fetchItems = async () => {
    if (!token) return;
    try {
      const res = await apiFetch(`/api/admin/${epPath}`, { token });
      const raw = Array.isArray(res?.[resKey]) ? res[resKey] : (Array.isArray(res) ? res : []);
      setItems(raw.map(listTransform));
    } catch (err) {
      setMessage(err?.message || 'Failed to load');
    }
  };

  useEffect(() => {
    fetchItems();
  }, [epPath, token]);

  const handleSubmit = async () => {
    setLoading(true);
    setMessage('');
    try {
      const payload = formTransform(form);
      if (editing) {
        if (customUpdateHandler) {
          await customUpdateHandler(editing.id, payload);
        } else {
          await apiFetch(buildUrlWithId(updPath, editing.id), {
            token,
            method: 'PUT',
            body: payload,
          });
        }
        setMessage('Updated');
      } else {
        if (customCreateHandler) {
          await customCreateHandler(payload);
        } else {
          await apiFetch(`/api/admin/${epPath}`, {
            token,
            method: 'POST',
            body: payload,
          });
        }
        setMessage('Created');
      }
      setForm(initialForm);
      setEditing(null);
      fetchItems();
      onAfterSubmit?.();
    } catch (err) {
      setMessage(err?.message || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (item) => {
    if (onEditModal) {
      onEditModal(item);
      return;
    }
    setEditing(item);
    setForm(item);
    onEdit?.(item);
    if (onFormChange) {
      setTimeout(() => onFormChange(item), 0);
    }
  };

  const handleDelete = (id) => {
    const performDelete = async () => {
      try {
        setLoading(true);
        await apiFetch(buildUrlWithId(delPath, id), {
          token,
          method: 'DELETE',
        });
        if (editing && editing.id === id) {
          setEditing(null);
          setForm(initialForm);
        }
        setMessage('Deleted');
        await fetchItems();
        onAfterSubmit?.();
      } catch (err) {
        setMessage(err?.message || 'Failed to delete');
      } finally {
        setLoading(false);
      }
    };

    if (Platform.OS === 'web') {
      const confirmed = typeof window !== 'undefined' && typeof window.confirm === 'function'
        ? window.confirm('Delete this item?')
        : true;
      if (confirmed) {
        performDelete();
      }
      return;
    }

    Alert.alert('Delete', 'Delete this item?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: performDelete,
      },
    ]);
  };

  const updateForm = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field.name]: value };
      if (onFormChange) {
        setTimeout(() => onFormChange(next, prev), 0);
      }
      return next;
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.headerCard}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>Create, update and manage items safely.</Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>⚙️ Admin</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{editing ? 'Edit item' : disableCreate ? 'Edit item' : 'Create new'}</Text>
        </View>
        <View style={styles.cardBody}>
          {!!message && (
            <View style={styles.messageBox}>
              <Text style={styles.messageText}>{message}</Text>
            </View>
          )}

          {disableCreate && !editing ? (
            <Text style={styles.infoText}>Select an item below and click Edit.</Text>
          ) : (
            <View style={styles.formContainer}>
              {fields.map((field) => (
                <View key={field.name} style={styles.formGroup}>
                  <Text style={styles.label}>{field.label}</Text>
                  {field.type === 'textarea' ? (
                    <TextInput
                      style={[styles.input, styles.textarea]}
                      placeholder={field.placeholder}
                      placeholderTextColor="#94a3b8"
                      value={String(form[field.name] || '')}
                      onChangeText={(val) => updateForm(field, val)}
                      editable={!field.disabled}
                      multiline
                      numberOfLines={3}
                    />
                  ) : field.type === 'chips' && Array.isArray(field.options) ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {field.options.map((opt) => {
                        const val = String(form[field.name] || opt.value || '');
                        const selected = String(form[field.name] || '') === String(opt.value);
                        return (
                          <TouchableOpacity
                            key={opt.value}
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              borderRadius: 10,
                              borderWidth: 1.5,
                              borderColor: selected ? '#4f46e5' : '#cbd5e1',
                              backgroundColor: selected ? '#eef2ff' : '#f8fafc',
                            }}
                            onPress={() => updateForm(field, opt.value)}
                            activeOpacity={0.75}
                          >
                            <Text style={{ fontSize: 12.5, fontWeight: '700', color: selected ? '#4f46e5' : '#475569' }}>
                              {opt.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : field.type === 'select' ? (
                    <View style={styles.selectFallback}>
                      <TextInput
                        style={styles.input}
                        placeholder={field.placeholder || 'Enter value...'}
                        placeholderTextColor="#94a3b8"
                        value={String(form[field.name] || '')}
                        onChangeText={(val) => updateForm(field, val)}
                        editable={!field.disabled}
                      />
                      <Text style={styles.helperText}>Expected: {field.options.map(o => o.value).join(', ')}</Text>
                    </View>
                  ) : field.type === 'file' ? (
                    <View style={styles.fileFallback}>
                      <Text style={styles.helperText}>File upload via app not fully supported yet in this fallback UI. Use web or provide Base64/URL.</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="File data (Base64/URL)"
                        placeholderTextColor="#94a3b8"
                        value={String(form[field.name] || '')}
                        onChangeText={(val) => updateForm(field, val)}
                        editable={!field.disabled}
                      />
                    </View>
                  ) : (
                    <TextInput
                      style={styles.input}
                      placeholder={field.placeholder}
                      placeholderTextColor="#94a3b8"
                      value={String(form[field.name] || '')}
                      onChangeText={(val) => updateForm(field, val)}
                      editable={!field.disabled}
                      secureTextEntry={field.type === 'password'}
                      keyboardType={field.type === 'number' ? 'numeric' : 'default'}
                    />
                  )}
                </View>
              ))}

              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.btnPrimary} onPress={handleSubmit} disabled={loading}>
                  <Text style={styles.btnPrimaryText}>{loading ? 'Saving...' : editing ? 'Update' : 'Create'}</Text>
                </TouchableOpacity>

                {editing && (
                  <TouchableOpacity
                    style={styles.btnGhost}
                    onPress={() => {
                      setEditing(null);
                      setForm(initialForm);
                      onCancelEdit?.();
                      if (onFormChange) {
                        setTimeout(() => onFormChange(initialForm), 0);
                      }
                    }}
                  >
                    <Text style={styles.btnGhostText}>Cancel</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Items</Text>
        </View>
        <View style={styles.cardBody}>
          {items.length === 0 ? (
            <Text style={styles.infoText}>No items yet.</Text>
          ) : (
            <View style={styles.itemsList}>
              {items.map((item) => (
                <View key={item.id} style={styles.itemCard}>
                  <View style={styles.itemHeaderLine} />
                  <View style={styles.itemCardBody}>
                    <View style={styles.itemRow}>
                      <View style={styles.itemInfo}>
                        <Text style={styles.itemTitle}>{item.title || item.name || item.id}</Text>
                        {!!item.message && (
                          <Text style={{ fontSize: 12.5, color: '#475569', marginTop: 4 }}>{item.message}</Text>
                        )}
                        {!!item.image_url && (
                          <Image
                            source={{ uri: item.image_url }}
                            style={{ width: '100%', height: 180, borderRadius: 10, marginTop: 8, backgroundColor: '#f1f5f9' }}
                            resizeMode="contain"
                          />
                        )}
                        {item.subject && <Text style={styles.itemSubject}>{item.subject}</Text>}
                        {item.status && (
                          <View style={styles.statusBadge}>
                            <Text style={styles.statusBadgeText}>{item.status}</Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.itemActions}>
                        {renderItemActions ? renderItemActions(item) : null}
                        <TouchableOpacity style={styles.actionBtn} onPress={() => handleEdit(item)}>
                          <Text style={styles.actionBtnText}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.actionBtn} onPress={() => handleDelete(item.id)}>
                          <Text style={styles.actionBtnTextRed}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 24,
  },
  headerCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    padding: 24,
    backgroundColor: '#f8fafc',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 14,
    color: '#475569',
    marginTop: 4,
  },
  badge: {
    backgroundColor: '#e2e8f0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  cardHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
  },
  cardBody: {
    padding: 16,
  },
  messageBox: {
    backgroundColor: '#f0fdfa',
    borderColor: '#ccfbf1',
    borderWidth: 1,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  messageText: {
    color: '#0f766e',
    fontSize: 14,
  },
  infoText: {
    fontSize: 14,
    color: '#475569',
    padding: 16,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
  },
  formContainer: {
    gap: 16,
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#fff',
  },
  textarea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  selectFallback: {},
  fileFallback: {},
  helperText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  btnPrimary: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  btnPrimaryText: {
    color: '#fff',
    fontWeight: '500',
    fontSize: 14,
  },
  btnGhost: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  btnGhostText: {
    color: '#334155',
    fontWeight: '500',
    fontSize: 14,
  },
  itemsList: {
    gap: 12,
  },
  itemCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  itemHeaderLine: {
    height: 4,
    backgroundColor: '#3b82f6',
  },
  itemCardBody: {
    padding: 16,
  },
  itemRow: {
    flexDirection: 'column',
    gap: 12,
  },
  itemInfo: {
    width: '100%',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  itemSubject: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
  },
  statusBadge: {
    marginTop: 8,
    backgroundColor: '#dcfce7',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#166534',
    textTransform: 'uppercase',
  },
  itemActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  actionBtn: {
    padding: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#334155',
  },
  actionBtnTextRed: {
    fontSize: 12,
    fontWeight: '500',
    color: '#dc2626',
  },
});

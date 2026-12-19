import Courier from '@trycourier/courier-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { useNavigation } from '@react-navigation/native';
import { ExampleServer } from '../Utils';
import { useExampleColors } from '../ExampleColors';
import {
  CourierEnvironment,
  environmentNames,
  getUrlsForEnvironment,
  toApiUrls,
} from '../CourierEnvironment';
import {
  AuthPreferencesData,
  loadAuthPreferences,
  saveAuthPreferences,
} from '../AuthPreferences';

const MONO_FONT = Platform.select({
  ios: 'Courier',
  android: 'monospace',
  default: 'monospace',
});

interface OptionRow {
  key: string;
  value: string;
}

const Auth = () => {
  const navigation = useNavigation();
  const colors = useExampleColors();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [options, setOptions] = useState<OptionRow[]>([]);
  const [selectedEnvironment, setSelectedEnvironment] =
    useState<CourierEnvironment>(CourierEnvironment.Production);
  const [envPickerVisible, setEnvPickerVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editIndex, setEditIndex] = useState(-1);
  const [editValue, setEditValue] = useState('');

  const buildOptions = useCallback(
    (prefs: AuthPreferencesData): OptionRow[] => {
      return [
        { key: 'Environment', value: prefs.environment },
        { key: 'User ID', value: prefs.userId },
        { key: 'Tenant ID (Optional)', value: prefs.tenantId },
        { key: 'Dev Server URL', value: prefs.devServerUrl },
        { key: 'REST URL', value: prefs.restUrl },
        { key: 'GraphQL URL', value: prefs.graphqlUrl },
        { key: 'Inbox GraphQL URL', value: prefs.inboxGraphqlUrl },
        { key: 'Inbox WebSocket', value: prefs.inboxWebSocketUrl },
      ];
    },
    []
  );

  useEffect(() => {
    let authListener: any;

    const init = async () => {
      const prefs = await loadAuthPreferences();
      setSelectedEnvironment(prefs.environment);
      setOptions(buildOptions(prefs));
      setIsLoading(false);

      try {
        authListener = await Courier.shared.addAuthenticationListener({
          onUserChanged: async (_userId) => {},
        });
      } catch (e) {
        console.warn('Failed to add auth listener:', e);
      }
    };

    init();

    return () => {
      authListener?.remove();
    };
  }, [buildOptions]);

  const saveEnabled = options.length > 1 && options[1]!.value.length > 0;

  const performSignIn = useCallback(async () => {
    const userId = options[1]!.value;
    const tenantId = options[2]!.value || undefined;
    const devServerUrl = options[3]!.value;

    if (!userId) {
      await Courier.shared.signOut();
      return;
    }

    const jwt = await ExampleServer.generateJwt({
      userId: userId,
      serverUrl: devServerUrl,
      restUrl: options[4]!.value,
    });

    await Courier.shared.signIn({
      userId: userId,
      tenantId: tenantId,
      accessToken: jwt,
      apiUrls: toApiUrls({
        rest: options[4]!.value,
        graphql: options[5]!.value,
        inboxGraphql: options[6]!.value,
        inboxWebSocket: options[7]!.value,
      }),
    });
  }, [options]);

  const performSave = useCallback(async () => {
    setIsSaving(true);
    try {
      if (await Courier.shared.getUserId()) {
        await Courier.shared.signOut();
      }
      await performSignIn();
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? String(e));
    }
    setIsSaving(false);
  }, [performSignIn]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        isSaving ? (
          <ActivityIndicator size="small" style={{ marginRight: 16 }} />
        ) : (
          <TouchableOpacity
            onPress={performSave}
            disabled={!saveEnabled}
            style={{ marginRight: 16 }}
          >
            <Text
              style={{
                fontSize: 16,
                color: saveEnabled ? '#007AFF' : colors.border,
              }}
            >
              Save
            </Text>
          </TouchableOpacity>
        ),
    });
  }, [navigation, isSaving, saveEnabled, performSave]);

  const onRowTapped = (index: number) => {
    if (index === 0) {
      setEnvPickerVisible(true);
    } else if (
      index >= 4 &&
      selectedEnvironment !== CourierEnvironment.Custom
    ) {
      const val = options[index]!.value;
      if (val) {
        Clipboard.setString(val);
        Alert.alert('Copied', val);
      }
    } else {
      setEditIndex(index);
      setEditValue(options[index]!.value);
      setEditModalVisible(true);
    }
  };

  const applyEnvironment = async (env: CourierEnvironment) => {
    setSelectedEnvironment(env);
    const urls = getUrlsForEnvironment(env) ?? {
      rest: options[4]!.value,
      graphql: options[5]!.value,
      inboxGraphql: options[6]!.value,
      inboxWebSocket: options[7]!.value,
    };

    const updated = [...options];
    updated[0] = { key: 'Environment', value: env };
    updated[4] = { key: 'REST URL', value: urls.rest };
    updated[5] = { key: 'GraphQL URL', value: urls.graphql };
    updated[6] = { key: 'Inbox GraphQL URL', value: urls.inboxGraphql };
    updated[7] = { key: 'Inbox WebSocket', value: urls.inboxWebSocket };
    setOptions(updated);

    await saveAuthPreferences({
      environment: env,
      restUrl: urls.rest,
      graphqlUrl: urls.graphql,
      inboxGraphqlUrl: urls.inboxGraphql,
      inboxWebSocketUrl: urls.inboxWebSocket,
    });
  };

  const handleEditSave = async () => {
    const updated = [...options];
    if (!updated[editIndex]) {
      setEditModalVisible(false);
      return;
    }
    updated[editIndex] = { ...updated[editIndex]!, value: editValue };

    if (editIndex >= 4 && selectedEnvironment !== CourierEnvironment.Custom) {
      setSelectedEnvironment(CourierEnvironment.Custom);
      updated[0] = { key: 'Environment', value: CourierEnvironment.Custom };
      await saveAuthPreferences({ environment: CourierEnvironment.Custom });
    }

    setOptions(updated);
    setEditModalVisible(false);

    const prefKeyMap: Record<number, keyof AuthPreferencesData> = {
      1: 'userId',
      2: 'tenantId',
      3: 'devServerUrl',
      4: 'restUrl',
      5: 'graphqlUrl',
      6: 'inboxGraphqlUrl',
      7: 'inboxWebSocketUrl',
    };
    const prefKey = prefKeyMap[editIndex];
    if (prefKey) {
      await saveAuthPreferences({ [prefKey]: editValue });
    }
  };

  const getAccessoryIcon = (index: number): string | null => {
    if (index === 0) return '\u25BC';
    if (index >= 4 && selectedEnvironment !== CourierEnvironment.Custom)
      return '\u2398';
    return '\u203A';
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={options}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item, index }) => {
          const displayValue = item.value || 'NOT SET';
          const icon = getAccessoryIcon(index);
          return (
            <Pressable
              style={[styles.row, { backgroundColor: colors.card }]}
              onPress={() => onRowTapped(index)}
            >
              <Text style={[styles.rowLabel, { color: colors.label }]}>
                {item.key}
              </Text>
              <View style={styles.rowRight}>
                <Text
                  style={[styles.rowValue, { color: colors.secondaryText }]}
                  numberOfLines={1}
                  ellipsizeMode="middle"
                >
                  {displayValue}
                </Text>
                {icon && (
                  <Text style={[styles.rowIcon, { color: colors.tertiaryText }]}>
                    {icon}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        }}
        ItemSeparatorComponent={() => (
          <View
            style={[styles.separator, { backgroundColor: colors.separator }]}
          />
        )}
      />

      <Modal visible={envPickerVisible} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setEnvPickerVisible(false)}
        >
          <View style={[styles.pickerContent, { backgroundColor: colors.card }]}>
            <Text style={[styles.pickerTitle, { color: colors.text }]}>
              Select Environment
            </Text>
            {environmentNames().map((env) => (
              <TouchableOpacity
                key={env}
                style={styles.pickerOption}
                onPress={() => {
                  setEnvPickerVisible(false);
                  applyEnvironment(env);
                }}
              >
                <Text style={styles.radioIcon}>
                  {env === selectedEnvironment ? '\u25C9' : '\u25CB'}
                </Text>
                <Text style={[styles.pickerOptionText, { color: colors.text }]}>
                  {env}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

      <Modal visible={editModalVisible} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setEditModalVisible(false)}
        >
          <Pressable
            style={[styles.editContent, { backgroundColor: colors.card }]}
            onPress={() => {}}
          >
            <Text style={[styles.editTitle, { color: colors.text }]}>
              {options[editIndex]?.key ?? ''}
            </Text>
            <TextInput
              style={[
                styles.editInput,
                { borderColor: colors.separator, color: colors.text },
              ]}
              value={editValue}
              onChangeText={setEditValue}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              selectTextOnFocus
            />
            <View style={styles.editButtons}>
              <TouchableOpacity
                style={[styles.editButton, { backgroundColor: colors.fill }]}
                onPress={() => {
                  if (editValue) {
                    Clipboard.setString(editValue);
                    Alert.alert('Copied');
                  }
                }}
              >
                <Text style={[styles.editButtonText, { color: colors.text }]}>
                  Copy
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editButton, { backgroundColor: colors.fill }]}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={[styles.editButtonText, { color: colors.text }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editButton, styles.editButtonPrimary]}
                onPress={handleEditSave}
              >
                <Text
                  style={[styles.editButtonText, styles.editButtonPrimaryText]}
                >
                  Update
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowLabel: {
    fontSize: 13,
    fontFamily: MONO_FONT,
    fontWeight: '700',
    flexShrink: 0,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-end',
    marginLeft: 12,
  },
  rowValue: {
    fontSize: 13,
    fontFamily: MONO_FONT,
    flex: 1,
    textAlign: 'right',
  },
  rowIcon: {
    fontSize: 16,
    marginLeft: 8,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  pickerContent: {
    borderRadius: 12,
    padding: 20,
    minWidth: 280,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  radioIcon: {
    fontSize: 18,
    marginRight: 12,
    color: '#2196F3',
  },
  pickerOptionText: {
    fontSize: 15,
  },
  editContent: {
    borderRadius: 12,
    padding: 20,
    minWidth: 300,
    maxWidth: '90%',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  editTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  editInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    fontFamily: MONO_FONT,
    marginBottom: 16,
  },
  editButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  editButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  editButtonPrimary: {
    backgroundColor: '#2196F3',
  },
  editButtonPrimaryText: {
    color: '#fff',
  },
});

export default Auth;

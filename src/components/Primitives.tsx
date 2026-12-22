import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../context/AppContext';
import { DATA_COLORS } from '../theme/palettes';
import { AdvisorySeverity } from '../types/weather';
import { IconClose } from './Icons';

export const SurfaceCard = React.memo(function SurfaceCard({
  children,
  style,
  elevated = false,
  onPress,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  elevated?: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const baseStyle: ViewStyle = {
    backgroundColor: elevated ? theme.surfaceElevated : theme.surface,
    borderColor: theme.border,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: 16,
    padding: 14,
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [baseStyle, style, pressed ? { opacity: 0.86 } : null]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[baseStyle, style]}>{children}</View>;
});

export const SectionHeader = React.memo(function SectionHeader({
  title,
  rightText,
  onRightPress,
}: {
  title: string;
  rightText?: string;
  onRightPress?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
      {rightText ? (
        onRightPress ? (
          <Pressable onPress={onRightPress} hitSlop={8}>
            <Text style={[styles.sectionAction, { color: theme.accent }]}>{rightText}</Text>
          </Pressable>
        ) : (
          <Text style={[styles.sectionMeta, { color: theme.textMuted }]}>{rightText}</Text>
        )
      ) : null}
    </View>
  );
});

export const SegmentedTabs = React.memo(function SegmentedTabs<T extends string>({
  items,
  selected,
  onSelect,
  compact = false,
}: {
  items: Array<{ key: T; label: string }>;
  selected: T;
  onSelect: (key: T) => void;
  compact?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.segTrack,
        { backgroundColor: 'rgba(0,0,0,0.2)', borderColor: theme.border },
      ]}
    >
      {items.map((item) => {
        const active = item.key === selected;
        return (
          <Pressable
            key={item.key}
            onPress={() => onSelect(item.key)}
            style={[
              styles.segBtn,
              compact ? styles.segBtnCompact : null,
              active
                ? { backgroundColor: theme.surfaceElevated, borderColor: theme.border }
                : null,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.segLabel,
                compact ? styles.segLabelCompact : null,
                { color: active ? theme.text : theme.textSecondary, fontWeight: active ? '600' : '500' },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}) as <T extends string>(props: {
  items: Array<{ key: T; label: string }>;
  selected: T;
  onSelect: (key: T) => void;
  compact?: boolean;
}) => React.ReactElement;

export function getSeverityColor(severity: AdvisorySeverity): string {
  switch (severity) {
    case 'danger': return DATA_COLORS.danger;
    case 'warning': return DATA_COLORS.warning;
    case 'caution': return DATA_COLORS.caution;
    default: return DATA_COLORS.info;
  }
}

export const BottomSheetModal = React.memo(function BottomSheetModal({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: theme.bg, borderColor: theme.border },
          ]}
          onPress={() => {}}
        >
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>{title}</Text>
              {subtitle ? (
                <Text style={[styles.sheetSubtitle, { color: theme.textSecondary }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[styles.closeBtn, { backgroundColor: theme.surfaceElevated }]}
            >
              <IconClose size={17} color={theme.text} />
            </Pressable>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.sheetBody}
          >
            {children}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
});

export const DataRow = React.memo(function DataRow({
  label,
  value,
  subvalue,
  color,
  last = false,
}: {
  label: string;
  value: string;
  subvalue?: string;
  color?: string;
  last?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.dataRow,
        !last ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border } : null,
      ]}
    >
      <Text style={[styles.dataLabel, { color: theme.textSecondary }]}>{label}</Text>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.dataValue, { color: color ?? theme.text }]}>{value}</Text>
        {subvalue ? (
          <Text style={[styles.dataSub, { color: theme.textMuted }]}>{subvalue}</Text>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 4,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionMeta: {
    fontSize: 12,
  },
  segTrack: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    borderWidth: StyleSheet.hairlineWidth,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  segBtnCompact: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  segLabel: {
    fontSize: 12.5,
  },
  segLabelCompact: {
    fontSize: 11.5,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 10, 18, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '84%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 24,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  sheetSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    paddingBottom: 16,
    gap: 12,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  dataLabel: {
    fontSize: 13.5,
  },
  dataValue: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dataSub: {
    fontSize: 11,
    marginTop: 1,
  },
});
